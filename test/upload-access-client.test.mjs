import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import WebSocket from 'ws';
import {sdk as k} from '../lab/kaspa/payment.mjs';
import {PeerStore} from '../peer/store.mjs';
import {startPeerServer} from '../peer/server.mjs';
import {PeerClient} from '../src/peer-client.js';
import {WalletConnection} from '../src/wallets.js';
import {authorizeWalletUpload,createUploadAccess} from '../src/upload-access-client.js';
import {connectDeployNode} from '../src/deploy-node.js';
import {analyseFiles} from '../protocol/manifest.js';
const origin='http://127.0.0.1:5191',key=new k.PrivateKey('01'.repeat(32)),address=key.toPublicKey().toAddress('testnet').toString(),publicKey=key.toPublicKey().toString().slice(-64);
async function fixture(t,kind){
 const directory=await fs.mkdtemp(path.join(os.tmpdir(),'cellcloud-access-client-')),store=await new PeerStore({directory,rpc:{},publicUploads:{enabled:true}}).init();
 const server=await startPeerServer({store,origins:[origin]}),peer=new PeerClient({url:'ws://127.0.0.1:'+server.port+'/peer',pin:store.nodeId,socketFactory:url=>new WebSocket(url,{headers:{Origin:origin}})});
 let calls=0;const provider={requestAccounts:async()=>[address],getAccounts:async()=>[address],connect:async()=>true,getAccount:async()=>({address,publicKey}),getPublicKey:async()=>publicKey,getNetwork:async()=>'testnet-10',signMessage:async message=>{calls++;return k.signMessage({message,privateKey:key});}};
 for(const name of ['signTx','signPskt','sendKaspa'])provider[name]=()=>assert.fail('ADMISSION_MUST_NOT_REQUEST_PAYMENT');
 const connection=new WalletConnection({[kind]:provider}),connectionRef={current:connection};await connection.connect(kind);await peer.connect();
 t.after(async()=>{connection.dispose();peer.close();await server.close();if(!directory.startsWith(path.join(os.tmpdir(),'cellcloud-access-client-')))throw Error('UNSAFE_CLEANUP');await fs.rm(directory,{recursive:true,force:true});});
 return {store,peer,provider,connectionRef,server,get calls(){return calls;}};
}
for(const kind of ['kasware','kastle'])test(kind+': React shared connection ref authorizes upload over the node socket without a token or payment',async t=>{
 const f=await fixture(t,kind),account=await authorizeWalletUpload({connectionRef:f.connectionRef,peer:f.peer,origin});assert.equal(account.address,address);assert.equal(f.calls,1);
 const file=new File(['Access regression fixture'],'note.txt'),p=await analyseFiles([file],{author:publicKey});
 assert.equal((await f.peer.request('open',{id:p.id,manifestText:JSON.stringify(p.manifest),address,name:'Ref integration'})).state,'STAGED');assert.equal(f.store.jobs.size,1);
});

for(const kind of ['kasware','kastle'])test(kind+': Deploy reuses a live grant, renews expiry on a click and never signs a payment',async t=>{
 const f=await fixture(t,kind);let now=Date.now();
 const access=createUploadAccess({connectionRef:f.connectionRef,origin,now:()=>now});
 await Promise.all([access.ensure(f.peer),access.ensure(f.peer)]);assert.equal(f.calls,1,'simultaneous actions share one message');
 await access.ensure(f.peer);assert.equal(f.calls,1);
 now+=60*60*1000;await access.ensure(f.peer);assert.equal(f.calls,2);
 const file=new File(['Retain the same publication on reauthorization'],'resume.txt'),p=await analyseFiles([file],{author:publicKey}),args={id:p.id,manifestText:JSON.stringify(p.manifest),address,name:'Resume without another upload'};
 await access.request(f.peer,'open',args);const jobs=f.store.jobs.size;
 // Server-side expiry, while the browser still believes its grant is fresh.
 now=Date.now();let expiredCheck=true;f.store.now=()=>{if(expiredCheck){expiredCheck=false;return Date.now()+60*60*1000+1;}return Date.now();};
 await access.request(f.peer,'open',args);assert.equal(f.store.jobs.size,jobs);
 assert.equal(f.calls,3,'only the rejected session is renewed');
 assert.equal(f.store.job(p.id).state,'STAGED');
});

test('a refusal leaves storage untouched; another socket or provider cannot reuse an upload grant',async t=>{
 const f=await fixture(t,'kasware'),access=createUploadAccess({connectionRef:f.connectionRef,origin}),sign=f.provider.signMessage;
 f.provider.signMessage=async()=>{throw Object.assign(Error('Declined'),{code:4001});};
 await assert.rejects(()=>access.ensure(f.peer),{code:4001});assert.equal(f.store.jobs.size,0);
 f.provider.signMessage=sign;await access.ensure(f.peer);assert.equal(f.calls,1);
 const other=new PeerClient({url:f.peer.url,pin:f.store.nodeId,socketFactory:url=>new WebSocket(url,{headers:{Origin:origin}})});t.after(()=>other.close());await other.connect();
 await access.ensure(other);assert.equal(f.calls,2,'new socket needs a fresh challenge');
 const prior=f.connectionRef.current;f.connectionRef.current={current:()=>prior.current(),signPeerUpload:(...args)=>prior.signPeerUpload(...args)};
 await access.ensure(other);assert.equal(f.calls,3,'provider replacement invalidates the grant');
 let requests=0;const broken={request:async()=>{requests++;throw Error('PEER_REQUEST_TIMEOUT');}};
 await assert.rejects(()=>access.request(broken,'beginSend',{}),/TIMEOUT/);assert.equal(requests,1,'ambiguous operations must not be retried');
});

test('a private grant is valid only for the wallet that paired the node',()=>{
 const connectionRef={current:{}},access=createUploadAccess({connectionRef,origin});
 const peer={trusted:true,socket:{}},account={address,publicKey,network:'testnet-10'};
 access.privateGrant(peer,account);
 assert.equal(access.valid(peer,account),true);
 assert.equal(access.valid(peer,{...account,address:'different account'}),false);
 assert.equal(access.valid(peer,{...account,network:'mainnet'}),false);
 assert.equal(access.valid(peer,null),false);
});

test('Deploy chooses an available upload node before signing, checks pins and limits, and does not try another node after admission',async()=>{
 const candidates=[{url:'wss://a.example/peer',nodeId:'aa'.repeat(32)},{url:'wss://b.example/peer',nodeId:'bb'.repeat(32)}];let tries=0,closed=0;
 const connect=async candidate=>{tries++;return {trusted:true,network:'testnet-10',hello:{nodeId:candidate.nodeId,writesEnabled:true,publicUploads:{enabled:true,maxFileBytes:tries===1?1:100}},close:()=>closed++};};
 const peer=await connectDeployNode({candidates,connect,sizeBytes:20});assert.equal(peer.hello.nodeId,candidates[1].nodeId);assert.equal(tries,2);assert.equal(closed,1);
 await assert.rejects(()=>connectDeployNode({candidates:[],connect}),/NO_PUBLIC_UPLOAD_NODE/);
 const explicitlyTried=[];
 await assert.rejects(()=>connectDeployNode({candidates,preferred:candidates[0],connect:async record=>{
  explicitlyTried.push(record.nodeId);throw Error('PEER_DISCONNECTED');
 }}),/PEER_DISCONNECTED/);
 assert.deepEqual(explicitlyTried,[candidates[0].nodeId]);
 await assert.rejects(()=>connectDeployNode({candidates:[candidates[0]],connect:async()=>({trusted:false,close(){}})}),/IDENTITY/);
});
test('a missing shared connection produces a useful error before any peer or wallet request',async()=>{
 let calls=0;await assert.rejects(()=>authorizeWalletUpload({connectionRef:{current:null},peer:{request:()=>calls++},origin}),/COMPATIBLE_TESTNET_WALLET_REQUIRED/);assert.equal(calls,0);
});
test('a rejected signature can retry through the same ref; replacing the connection while signing cannot authorize the node',async t=>{
 const f=await fixture(t,'kasware'),sign=f.provider.signMessage;
 f.provider.signMessage=async()=>{throw Object.assign(Error('Declined'),{code:4001});};
 await assert.rejects(()=>authorizeWalletUpload({connectionRef:f.connectionRef,peer:f.peer,origin}),{code:4001});assert.equal(f.store.jobs.size,0);
 f.provider.signMessage=sign;await authorizeWalletUpload({connectionRef:f.connectionRef,peer:f.peer,origin});assert.equal(f.calls,1);
 f.provider.signMessage=async message=>{const value=await sign(message);f.connectionRef.current=null;return value;};
 await assert.rejects(()=>authorizeWalletUpload({connectionRef:f.connectionRef,peer:f.peer,origin}),/UPLOAD_WALLET_CHANGED/);assert.equal(f.store.jobs.size,0);
});
