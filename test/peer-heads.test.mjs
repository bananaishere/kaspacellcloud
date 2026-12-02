import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import WebSocket from 'ws';
import {sdk as k} from '../lab/kaspa/payment.mjs';
import {PeerStore} from '../peer/store.mjs';
import {startPeerServer} from '../peer/server.mjs';
import {DirectKaspaClient} from '../protocol/kaspa-client.js';
import {analyseFiles,encodeFileStripe} from '../protocol/manifest.js';
import {headMessage,verifyHeadChain,proofHash,expectedHead} from '../protocol/heads.js';
import {verifyResolvedHead,chooseResolvedHead} from '../viewer/heads.js';
import {viewerLink,parseViewerLink,verifyViewerOrigin,readOnlyViewerOrigin,navigationPath} from '../viewer/policy.js';
import {verifyRecoveredReceipt} from '../src/peer-recovery.js';
import {WalletConnection} from '../src/wallets.js';
import {latestRecords} from '../src/peer-journal.js';
import {PeerClient} from '../src/peer-client.js';
import {showcaseConsentMessage} from '../protocol/showcase-consent.js';
import {reviewShowcase} from '../scripts/showcase-review.mjs';

// Public unfunded fixture keys; deterministic RPC responses, never a real send.
const key=new k.PrivateKey('01'.repeat(32)),other=new k.PrivateKey('02'.repeat(32)),author=key.toPublicKey().toString().slice(-64),address=key.toPublicKey().toAddress('testnet').toString();
const wallet={address,network:'testnet-10',publicKey:author};
function rpcFixture(){
 const accepted=new Set(),state={submissions:0,offline:false},blocks=Array.from({length:12},(_,i)=>(i+30).toString(16).padStart(64,'0'));
 const raw={connect:async()=>{},disconnect:async()=>{},getServerInfo:async()=>{if(state.offline)throw Error('SIMULATED_RPC_OFFLINE');return {networkId:'testnet-10',isSynced:true,hasUtxoIndex:true,virtualDaaScore:100n};},getUtxosByAddresses:async()=>({entries:[{outpoint:{transactionId:'11'.repeat(32),index:0},amount:'100000000000',scriptPublicKey:k.payToAddressScript(address).toJSON(),blockDaaScore:'10',isCoinbase:false}]}),getFeeEstimate:async()=>({estimate:{normalBuckets:[{feerate:2}]}}),getSink:async()=>({sink:'aa'.repeat(32)}),getVirtualChainFromBlock:async()=>({addedChainBlockHashes:blocks,removedChainBlockHashes:[],acceptedTransactionIds:[{acceptingBlockHash:blocks[0],acceptedTransactionIds:[...accepted]}]}),submitTransaction:async()=>{state.submissions++;throw Error('FIXTURE_MUST_NOT_BROADCAST');}};
 return {state,accepted,rpc:new DirectKaspaClient({sdk:k,url:'ws://127.0.0.1:12345',factory:()=>raw})};
}
async function fixture(t){
 const directory=await fs.mkdtemp(path.join(os.tmpdir(),'cellcloud-heads-')),rpc=rpcFixture(),store=await new PeerStore({directory,rpc:rpc.rpc,quotaBytes:64*1024**2}).init();
 t.after(async()=>{store.close();await rpc.rpc.close();await fs.rm(directory,{recursive:true,force:true});});return {directory,store,...rpc};
}
async function upload(store,text,update){
 const file=new File([text],'index.html'),publication=await analyseFiles([file],{author});
 await store.open({id:publication.id,manifestText:JSON.stringify(publication.manifest),address,name:'Stable P2P fixture',update});
 for(const cell of await encodeFileStripe(file,publication.manifest.files[0],0))await store.put({id:publication.id,file:0,stripe:0,shard:cell.shard,proof:cell.proof},cell.bytes);
 return publication;
}
async function pay(f,publication,update){
 const review=await f.rpc.prepare({address,manifestId:publication.id,sizeBytes:publication.sizeBytes,update});
 const tx=k.Transaction.deserializeFromSafeJSON(review.plan.unsignedJson),signed=k.signTransaction(tx,[key],true),signedJson=signed.serializeToSafeJSON();tx.free();signed.free();
 await f.store.authorize({id:publication.id,...review,signedJson});f.accepted.add(review.plan.transactionId);await f.store.confirm(publication.id);return review;
}
function signedHead(challenge,signer=key){return {body:challenge.body,signature:k.signMessage({message:challenge.message,privateKey:signer})};}
const context=head=>({operation:'UPDATE',appId:head.appId,rootManifestId:head.rootManifestId,previousManifestId:head.manifestId,revision:head.revision+1,author_pubkey:head.author_pubkey});

test('Showcase requires the author opt-in and checks the public deployment and cells',async t=>{
 const f=await fixture(t),publication=await upload(f.store,'<h1>Showcase</h1>');
 await pay(f,publication);
 const resolved=await f.store.heads.authorize(signedHead(f.store.heads.challenge({manifestId:publication.id})));
 const application={rootManifestId:publication.id,author};
 const url=viewerLink({base:'https://{site}.kaspacell.cloud',appOrigin:'https://kaspacell.cloud',network:'testnet-10',application,
  peers:[{url:'wss://example.org/peer',nodeId:f.store.nodeId}]});
 const entry={kind:'app',network:'testnet-10',rootManifestId:publication.id,manifestId:publication.id,url};
 const issuedAt=Date.now(),issue={title:'[Vitrine] Showcase',number:12,user:{login:'operator'},created_at:new Date(issuedAt).toISOString()};
 const submit=data=>({...issue,body:'```json\n'+JSON.stringify(data)+'\n```'});
 await assert.rejects(()=>reviewShowcase(submit(entry),{fetcher:()=>assert.fail('Unsigned requests may not check nodes')}),/SHOWCASE_CONSENT_REQUIRED/);
 entry.consent={issuedAt,signature:k.signMessage({message:showcaseConsentMessage(entry,issuedAt),privateKey:key})};
 await assert.rejects(()=>reviewShowcase(submit({...entry,manifestId:'ef'.repeat(32)}),{fetcher:()=>assert.fail('Invalid requests may not check nodes')}),/INVALID_SHOWCASE_CONSENT/);
 const deps={fetcher:async()=>new Response(null,{headers:{'Content-Type':'text/html'}}),
  connect:async()=>({request:(operation,args)=>operation==='resolve'?resolved:f.store.get(args),close(){}})};
 const review=await reviewShowcase(submit(entry),deps);
 assert.equal(review.status,'accepted');
 assert.equal(review.entry.rootManifestId,publication.id);
 assert.equal(review.entry.name,'Stable P2P fixture');
 await assert.rejects(()=>reviewShowcase(submit(entry),{...deps,connect:async()=>({
  request:operation=>operation==='resolve'?resolved:new Uint8Array([0]),close(){},
 })}),/PUBLIC_CONTENT_UNAVAILABLE/);
});

test('signed P2P head activates only confirmed author-bound payments, preserves UPDATE bands and survives a process restart without another transaction',async t=>{
 const f=await fixture(t),v1=await upload(f.store,'<h1>Version one</h1>');
 assert.throws(()=>f.store.heads.challenge({manifestId:v1.id}),/CONFIRMED_PAYMENT/);
 const original=await pay(f,v1);assert.equal(original.plan.totalSompi,'5000000000');
 const challenge=f.store.heads.challenge({manifestId:v1.id}),expected=expectedHead(challenge,{id:v1.id,merkleRoot:v1.merkleRoot,author,name:'Stable P2P fixture',transactionId:original.plan.transactionId});
 assert.equal(k.verifyMessage({message:headMessage(expected),signature:signedHead(challenge).signature,publicKey:author}),true);
 await assert.rejects(()=>f.store.heads.authorize(signedHead(challenge,other)),/SIGNATURE_INVALID/);
 const proof=signedHead(challenge),resolved=await f.store.heads.authorize(proof),head=verifyResolvedHead(resolved,{rootManifestId:v1.id,author});
 assert.equal(head.revision,1);assert.equal((await f.store.heads.authorize(proof)).records.length,1);
 const update=context(head),v2=await upload(f.store,'<h1>Version two</h1>',update);
 assert.throws(()=>f.store.heads.challenge({manifestId:v2.id,rootManifestId:v1.id}),/CONFIRMED_PAYMENT/);
 await assert.rejects(()=>upload(f.store,'<h1>A conflicting version</h1>',update),/ALREADY_STAGED/);
 const payment=await pay(f,v2,update);assert.equal(payment.plan.tier,'UPDATE');assert.equal(payment.plan.totalSompi,'1000000000');assert.equal(payment.plan.treasurySompi,'100000000');assert.equal(payment.plan.poolSompi,'900000000');
 assert.equal(f.store.heads.current(v1.id).manifestId,v1.id,'payment alone must not change the active version');
 const next=f.store.heads.challenge({manifestId:v2.id,rootManifestId:v1.id});
 const changed={body:{...next.body,previousProof:'ab'.repeat(32)},signature:next.signature};changed.signature=k.signMessage({message:headMessage(changed.body),privateKey:key});await assert.rejects(()=>f.store.heads.authorize(changed),/SEQUENCE_CONFLICT/);
 await f.store.heads.authorize(signedHead(next));assert.equal(f.store.heads.current(v1.id).manifestId,v2.id);
 const restored=await f.store.resume(v2.id),record={address,network:'testnet-10',id:v2.id,update};restored.plan.expiresAt=1;
 const recovery=verifyRecoveredReceipt(restored,record,wallet);assert.equal(recovery.application.revision,2);assert.equal(recovery.expected.tier,'UPDATE');assert.equal(restored.plan.expiresAt,1);
 f.store.close();const restarted=await new PeerStore({directory:f.directory,rpc:f.rpc,quotaBytes:64*1024**2}).init();t.after(()=>restarted.close());
 assert.equal(restarted.nodeId,f.store.nodeId);assert.equal(restarted.heads.current(v1.id).manifestId,v2.id);assert.equal(restarted.heads.current(v1.id).author_pubkey,author);
 f.state.offline=true;await assert.rejects(()=>restarted.confirm(v2.id),/OFFLINE/);assert.equal(restarted.heads.current(v1.id).revision,2);assert.equal((await restarted.resume(v2.id)).transactionId,payment.plan.transactionId);assert.equal(f.state.submissions,0);
 f.state.offline=false;await restarted.confirm(v2.id);assert.equal(restarted.jobs.size,2);assert.equal(f.state.submissions,0);
 const onDisk=path.join(f.directory,'testnet-10','heads',v1.id+'.json'),corrupt=JSON.parse(await fs.readFile(onDisk,'utf8'));corrupt[1].body.name='Tampered name';await fs.writeFile(onDisk,JSON.stringify(corrupt));
 await assert.rejects(()=>new PeerStore({directory:f.directory,rpc:f.rpc,quotaBytes:64*1024**2}).init(),/SIGNATURE_INVALID/);
});

test('stable viewer pins genesis and signed ancestry, chooses highest matching head, rejects forks/stale heads and keeps one origin/link across UPDATEs',async t=>{
 const f=await fixture(t),v1=await upload(f.store,'<h1>First</h1>');await pay(f,v1);const first=await f.store.heads.authorize(signedHead(f.store.heads.challenge({manifestId:v1.id}))),h1=verifyHeadChain(first.records),update=context(h1),v2=await upload(f.store,'<h1>Second</h1>',update);await pay(f,v2,update);const second=await f.store.heads.authorize(signedHead(f.store.heads.challenge({manifestId:v2.id,rootManifestId:v1.id}))),h2=verifyHeadChain(second.records);
 const application={rootManifestId:v1.id,author},minimum={...application,revision:2,proof:h2.proof};
 assert.equal(chooseResolvedHead([first,second],application).head.manifestId,v2.id);
 assert.equal(chooseResolvedHead([first,second],application,{minimum}).head.manifestId,v2.id);
 assert.throws(()=>chooseResolvedHead([first],application,{minimum}),/CONSISTENCY/);
 const fork={...second,records:structuredClone(second.records)};fork.records[1].body.nonce='dd'.repeat(32);fork.records[1].signature=k.signMessage({message:headMessage(fork.records[1].body),privateKey:key});assert.throws(()=>chooseResolvedHead([second,fork],application),/CONFLICT/);
 assert.throws(()=>verifyResolvedHead({...second,publication:first.publication},application),/MANIFEST_HASH|BINDING/);
 assert.throws(()=>verifyResolvedHead(second,{...application,author:other.toPublicKey().toString().slice(-64)}),/ORIGINAL_AUTHOR/);
 const args={appOrigin:'http://127.0.0.1:5191',network:'testnet-10',application,name:'Stable P2P fixture',peers:[{url:'ws://127.0.0.1:6091/peer',nodeId:f.store.nodeId}]};
 const before=viewerLink({...args,id:v1.id}),after=viewerLink({...args,id:v2.id});assert.equal(before,after);const url=new URL(after),parsed=parseViewerLink(url);assert.deepEqual(parsed.application,application);assert.equal(parsed.id,null);assert.equal(url.hostname,'tn10-a-'+v1.id.slice(0,32)+'.viewer.localhost');assert.equal(readOnlyViewerOrigin(url.origin,['http://{site}.viewer.localhost:5192']),true);
 verifyViewerOrigin(url.hostname,'testnet-10',v1.id,true);assert.throws(()=>verifyViewerOrigin(url.hostname,'testnet-10',v2.id,true),/ORIGIN/);
 assert.equal(navigationPath('/dashboard?view=one'),'/dashboard?view=one');assert.equal(navigationPath('/a%20b?q=1'),'/a%20b?q=1');for(const unsafe of ['//evil.example','/../secret','/%2e%2e/secret','/_viewer/','/viewer-sw.js','/hello#fragment','/a\\b'])assert.throws(()=>navigationPath(unsafe));
 const r1={id:v1.id,application:{...application,revision:1,proof:h1.proof}},r2={id:v2.id,application:minimum},pending={id:'bb'.repeat(32),update:context(h2)};assert.deepEqual(latestRecords([r1,pending,r2]),[pending,r2]);
});

test('both wallet message APIs require explicit reviewed author approval; cancellation never calls a transaction API',async t=>{
 const f=await fixture(t),v1=await upload(f.store,'<h1>Wallet test</h1>');await pay(f,v1);const challenge=f.store.heads.challenge({manifestId:v1.id});
 for(const kind of ['kasware','kastle']){
  let calls=0,reject=false;const provider={requestAccounts:async()=>[address],getAccounts:async()=>[address],connect:async()=>true,getAccount:async()=>({address,publicKey:author}),getPublicKey:async()=>author,getNetwork:async()=>'testnet-10',signMessage:async message=>{calls++;if(reject)throw Object.assign(Error('Declined'),{code:4001});return k.signMessage({message,privateKey:key});}};
  for(const method of ['signTx','signPskt','sendKaspa'])provider[method]=()=>{throw Error('PAYMENT_API_MUST_NOT_BE_CALLED');};
  const connection=new WalletConnection({[kind]:provider});await connection.connect(kind);
  await assert.rejects(()=>connection.signPeerHead(challenge,challenge.body),/APPROVAL/);assert.equal(calls,0);
  await assert.rejects(()=>connection.signPeerHead(challenge,{...challenge.body,transactionId:'ff'.repeat(32)},{approved:true}),/REVIEW_CHANGED/);assert.equal(calls,0);
  reject=true;await assert.rejects(()=>connection.signPeerHead(challenge,challenge.body,{approved:true}),{code:4001});assert.equal(calls,1);
  reject=false;const record=await connection.signPeerHead(challenge,challenge.body,{approved:true});assert.equal(verifyHeadChain([record]).manifestId,v1.id);assert.equal(calls,2);connection.dispose();
 }
});

test('read-only viewer origins can resolve author chains but cannot authorize heads even with an operator token',async t=>{
 const f=await fixture(t),v1=await upload(f.store,'<h1>Public head</h1>');await pay(f,v1);await f.store.heads.authorize(signedHead(f.store.heads.challenge({manifestId:v1.id})));
 const server=await startPeerServer({store:f.store,origins:['http://127.0.0.1:5191'],viewerOrigins:['http://{site}.viewer.localhost:5192']});t.after(()=>server.close());
 const peer=new PeerClient({url:'ws://127.0.0.1:'+server.port+'/peer',pin:f.store.nodeId,socketFactory:url=>new WebSocket(url,{headers:{Origin:'http://tn10-a-'+v1.id.slice(0,32)+'.viewer.localhost:5192'}})});t.after(()=>peer.close());await peer.connect();
 assert.equal(verifyResolvedHead(await peer.request('resolve',{rootManifestId:v1.id}),{rootManifestId:v1.id,author}).revision,1);
 const token=JSON.parse(await fs.readFile(f.store.grantPath,'utf8')).token;await assert.rejects(()=>peer.request('auth',{token}),/AUTHORIZATION/);await assert.rejects(()=>peer.request('headChallenge',{manifestId:v1.id}),/AUTHORIZATION/);
});

test('both wallets can decline and retry a reviewed rollback using only message signing, without another payment',async t=>{
 const f=await fixture(t),v1=await upload(f.store,'<h1>Restore original</h1>');await pay(f,v1);await f.store.heads.authorize(signedHead(f.store.heads.challenge({manifestId:v1.id})));
 const update=context(f.store.heads.current(v1.id)),v2=await upload(f.store,'<h1>Restore newer</h1>',update);await pay(f,v2,update);await f.store.heads.authorize(signedHead(f.store.heads.challenge({manifestId:v2.id,rootManifestId:v1.id})));
 for(const kind of ['kasware','kastle']){
  let calls=0,decline=true;const challenge=f.store.heads.challenge({manifestId:v1.id,rootManifestId:v1.id,operation:'ROLLBACK'});
  const provider={requestAccounts:async()=>[address],getAccounts:async()=>[address],connect:async()=>true,getAccount:async()=>({address,publicKey:author}),getPublicKey:async()=>author,getNetwork:async()=>'testnet-10',signMessage:async message=>{calls++;if(decline)throw Object.assign(Error('Declined'),{code:4001});return k.signMessage({message,privateKey:key});}};
  for(const method of ['signTx','signPskt','sendKaspa'])provider[method]=()=>{throw Error('ROLLBACK_MUST_NOT_PAY');};
  const connection=new WalletConnection({[kind]:provider});await connection.connect(kind);await assert.rejects(()=>connection.signPeerHead(challenge,challenge.body,{approved:true}),{code:4001});assert.equal(f.store.heads.current(v1.id).revision,2);
  decline=false;const signed=await connection.signPeerHead(challenge,challenge.body,{approved:true});assert.equal(k.verifyMessage({message:headMessage(signed.body),signature:signed.signature,publicKey:author}),true);assert.equal(calls,2);connection.dispose();
 }
 assert.equal(f.state.submissions,0);assert.equal(f.store.heads.current(v1.id).revision,2,'wallet approval alone must not submit the authorization');
});
