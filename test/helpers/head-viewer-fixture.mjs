// Loopback-only browser fixture. Public unfunded key; no Kaspa connection,
// wallet, real payment, transaction submission or user publication is touched.
import fs from 'node:fs/promises';
import path from 'node:path';
import readline from 'node:readline';
import {sdk as k} from '../../lab/kaspa/payment.mjs';
import {DirectKaspaClient} from '../../protocol/kaspa-client.js';
import {PeerStore} from '../../peer/store.mjs';
import {startPeerServer} from '../../peer/server.mjs';
import {analyseFiles,encodeFileStripe} from '../../protocol/manifest.js';
import {verifyHeadChain} from '../../protocol/heads.js';
import {viewerLink} from '../../viewer/policy.js';
const key=new k.PrivateKey('01'.repeat(32)),author=key.toPublicKey().toString().slice(-64),address=key.toPublicKey().toAddress('testnet').toString(),accepted=new Set(),blocks=Array.from({length:12},(_,i)=>(i+1).toString(16).padStart(64,'0'));
const raw={connect:async()=>{},disconnect:async()=>{},getServerInfo:async()=>({networkId:'testnet-10',isSynced:true,hasUtxoIndex:true,virtualDaaScore:100n}),getUtxosByAddresses:async()=>({entries:[{outpoint:{transactionId:'11'.repeat(32),index:0},amount:'100000000000',scriptPublicKey:k.payToAddressScript(address).toJSON(),blockDaaScore:'10',isCoinbase:false}]}),getFeeEstimate:async()=>({estimate:{normalBuckets:[{feerate:1}]}}),getSink:async()=>({sink:'aa'.repeat(32)}),getVirtualChainFromBlock:async()=>({addedChainBlockHashes:blocks,removedChainBlockHashes:[],acceptedTransactionIds:[{acceptingBlockHash:blocks[0],acceptedTransactionIds:[...accepted]}]}),submitTransaction:()=>{throw Error('FIXTURE_MUST_NEVER_SUBMIT');}};
const rpc=new DirectKaspaClient({sdk:k,url:'ws://127.0.0.1:1',factory:()=>raw}),directory=await fs.mkdtemp(path.resolve('.local/head-viewer-fixture-')),store=await new PeerStore({directory,rpc,quotaBytes:128*1024**2}).init(),server=await startPeerServer({store,origins:['http://127.0.0.1:5191'],viewerOrigins:['http://{site}.viewer.localhost:5192']});
const runId=Date.now();
async function publish(version,update){
 const file=new File([`<!doctype html><html><meta charset="utf-8"><title>Signed head fixture v${version}</title><style>body{font:18px/1.8 system-ui;background:#142a26;color:#d8f8ee;padding:40px}h1{color:#6fc7ba}</style><h1>Signed P2P version ${version}</h1><p>Isolated browser fixture — no real wallet or payment.</p><p>The stable address resolved signed revision ${version}.</p><a href="/dashboard">Open dashboard</a><!-- isolated fixture ${runId} --></html>`],'index.html'),p=await analyseFiles([file],{author});
 await store.open({id:p.id,manifestText:JSON.stringify(p.manifest),address,name:'Signed head browser fixture',update});for(const c of await encodeFileStripe(file,p.manifest.files[0],0))await store.put({id:p.id,file:0,stripe:0,shard:c.shard,proof:c.proof},c.bytes);
 const review=await rpc.prepare({address,manifestId:p.id,sizeBytes:file.size,update}),tx=k.Transaction.deserializeFromSafeJSON(review.plan.unsignedJson),signed=k.signTransaction(tx,[key],true);await store.authorize({id:p.id,...review,signedJson:signed.serializeToSafeJSON()});tx.free();signed.free();accepted.add(review.plan.transactionId);await store.confirm(p.id);return p;
}
async function activate(p,root){const c=store.heads.challenge({manifestId:p.id,...(root?{rootManifestId:root}:{})});return store.heads.authorize({body:c.body,signature:k.signMessage({message:c.message,privateKey:key})});}
const v1=await publish(1),first=await activate(v1),head=verifyHeadChain(first.records),update={operation:'UPDATE',appId:head.appId,rootManifestId:v1.id,previousManifestId:v1.id,author_pubkey:author,revision:2},v2=await publish(2,update),url=viewerLink({appOrigin:'http://127.0.0.1:5191',network:'testnet-10',application:{rootManifestId:v1.id,author},name:head.name,peers:[{url:'ws://127.0.0.1:'+server.port+'/peer',nodeId:store.nodeId}]});
console.log(JSON.stringify({fixture:true,realPayment:false,url,v1:v1.id,v2:v2.id,commands:['update','stale','restore']}));
const resolve=store.heads.resolve.bind(store.heads);let commandQueue=Promise.resolve();
readline.createInterface({input:process.stdin}).on('line',line=>{commandQueue=commandQueue.then(async()=>{if(line==='update'){await activate(v2,v1.id);console.log('Fixture revision 2 activated');}else if(line==='stale'){store.heads.resolve=()=>first;console.log('Fixture returning old signed revision 1');}else if(line==='restore'){store.heads.resolve=resolve;console.log('Fixture normal resolution restored');}}).catch(error=>console.log('Fixture command rejected: '+error.message));});
for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>server.close().then(()=>process.exit()));
