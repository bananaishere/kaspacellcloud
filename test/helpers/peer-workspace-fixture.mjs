// Isolated UI fixture: unfunded fixture key, simulated RPC, no native wallet,
// no real Kaspa connection and no transaction submission. Never serve on 5191.
import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import {sdk as k} from '../../lab/kaspa/payment.mjs';
import {DirectKaspaClient} from '../../protocol/kaspa-client.js';
import {PeerStore} from '../../peer/store.mjs';
import {startPeerServer} from '../../peer/server.mjs';
import {analyseFiles,encodeFileStripe} from '../../protocol/manifest.js';
import {verifyHeadChain} from '../../protocol/heads.js';

const root=path.resolve(import.meta.dirname,'../..'),key=new k.PrivateKey('01'.repeat(32));
const address=key.toPublicKey().toAddress('testnet').toString(),author=key.toPublicKey().toString().slice(-64),accepted=new Set();
const otherKey=new k.PrivateKey('02'.repeat(32)),otherAddress=otherKey.toPublicKey().toAddress('testnet').toString();
const chain=Array.from({length:12},(_,i)=>(i+1).toString(16).padStart(64,'0'));
const raw={connect:async()=>{},disconnect:async()=>{},getServerInfo:async()=>({networkId:'testnet-10',isSynced:true,hasUtxoIndex:true,virtualDaaScore:100n}),getUtxosByAddresses:async()=>({entries:[{outpoint:{transactionId:'11'.repeat(32),index:0},amount:'100000000000',scriptPublicKey:k.payToAddressScript(address).toJSON(),blockDaaScore:'10',isCoinbase:false}]}),getFeeEstimate:async()=>({estimate:{normalBuckets:[{feerate:1}]}}),getSink:async()=>({sink:'aa'.repeat(32)}),getVirtualChainFromBlock:async()=>({addedChainBlockHashes:chain,removedChainBlockHashes:[],acceptedTransactionIds:[{acceptingBlockHash:chain[0],acceptedTransactionIds:[...accepted]}]}),submitTransaction:()=>{throw Error('FIXTURE_MUST_NEVER_SUBMIT');}};
const rpc=new DirectKaspaClient({sdk:k,url:'ws://127.0.0.1:1',factory:()=>raw});
const directory=await fs.mkdtemp(path.join(root,'.local/peer-workspace-fixture-'));
const store=await new PeerStore({directory,rpc,quotaBytes:128*1024**2}).init();
let bootstrap='';
const types={'.html':'text/html','.css':'text/css','.js':'text/javascript','.wasm':'application/wasm','.png':'image/png'};
const frontend=http.createServer(async(req,res)=>{
 try{
  if(req.url.startsWith('/api/')){res.writeHead(503,{'Content-Type':'application/json'}).end(JSON.stringify({error:'FIXTURE_LAB_UNAVAILABLE'}));return;}
  const pathname=new URL(req.url,'http://fixture.local').pathname,file=path.resolve(root,'dist','.'+(pathname==='/'?'/index.html':pathname));
  if(!file.startsWith(path.join(root,'dist')+path.sep))throw Error('PATH');
  let body=await fs.readFile(file);if(pathname==='/')body=body.toString().replace('<script type="module" src="/main.js"></script>',bootstrap+'<script type="module" src="/main.js"></script>');
  res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store'}).end(body);
 }catch{res.writeHead(404).end();}
});
await new Promise(resolve=>frontend.listen(0,'127.0.0.1',resolve));
const origin='http://127.0.0.1:'+frontend.address().port,server=await startPeerServer({store,origins:[origin],viewerOrigins:['http://{site}.viewer.localhost:5192']});
const url='ws://127.0.0.1:'+server.port+'/peer',records=[];
for(const state of ['CONFIRMED','SIGNED','STAGED']){
 const file=state==='CONFIRMED'?new File(['<!doctype html><h1>Public UI fixture app</h1>'],'fixture-confirmed.html'):new File(['Public UI fixture '+state],'fixture-'+state.toLowerCase()+'.txt'),p=await analyseFiles([file],{author}),name='UI fixture '+state;
 await store.open({id:p.id,manifestText:JSON.stringify(p.manifest),name,address});
 for(const cell of await encodeFileStripe(file,p.manifest.files[0],0))await store.put({id:p.id,file:0,stripe:0,shard:cell.shard,proof:cell.proof},cell.bytes);
 let transactionId,application;
 if(state!=='STAGED'){
  const review=await rpc.prepare({address,manifestId:p.id,sizeBytes:file.size});
  const signed=k.signTransaction(k.Transaction.deserializeFromSafeJSON(review.plan.unsignedJson),[key],true);
  const receipt=await store.authorize({id:p.id,...review,signedJson:signed.serializeToSafeJSON()});signed.free();transactionId=receipt.transactionId;
  if(state==='CONFIRMED'){await store.beginSend(p.id);accepted.add(transactionId);await store.confirm(p.id);const challenge=store.heads.challenge({manifestId:p.id}),result=await store.heads.authorize({body:challenge.body,signature:k.signMessage({message:challenge.message,privateKey:key})}),head=verifyHeadChain(result.records);application={rootManifestId:p.id,author,revision:head.revision,proof:head.proof};const job=store.job(p.id);await store.save({...job,plan:{...job.plan,expiresAt:1}});}
 }
 records.push({network:'testnet-10',id:p.id,nodeId:store.nodeId,url,address,author,name,state,kind:state==='CONFIRMED'?'app':'files',fileName:file.name,sizeBytes:file.size,transactionId,submitted:state==='CONFIRMED',createdAt:Date.now(),...(application?{application}:{})});
}
bootstrap=`<div style="padding:10px;background:#ffe293;color:#111;position:relative;z-index:2000">UI FIXTURE — simulated receipts; no real wallet or payment. <button id="fixture-account">Switch fixture account</button></div><script>
const fixtureRecords=${JSON.stringify(records)},fixtureKey='cellcloud-peer-receipts-v1:testnet-10';
if(!sessionStorage.getItem('fixture-seeded')){localStorage.setItem(fixtureKey,JSON.stringify([...fixtureRecords,{...fixtureRecords[0],id:'ff'.repeat(32),address:${JSON.stringify(otherAddress)},name:'Other account hidden'}]));sessionStorage.setItem('fixture-seeded','yes');}
let fixtureAddress=${JSON.stringify(address)},fixturePublicKey=${JSON.stringify(author)};const fixtureListeners=new Map();
window.kasware={getNetwork:async()=> 'kaspa_testnet_10',getAccounts:async()=>[fixtureAddress],requestAccounts:async()=>[fixtureAddress],getPublicKey:async()=>fixturePublicKey,signPskt:()=>{throw Error('FIXTURE_MUST_NOT_SIGN');},on:(e,f)=>fixtureListeners.set(e,f),removeListener:e=>fixtureListeners.delete(e)};
document.getElementById('fixture-account').onclick=()=>{fixtureAddress=${JSON.stringify(otherAddress)};fixturePublicKey=${JSON.stringify(otherKey.toPublicKey().toString().slice(-64))};fixtureListeners.get('accountsChanged')?.();};
</script>`;
console.log(JSON.stringify({fixture:true,realPayment:false,url:origin+'/#apps',peer:url,directory}));
// The private fixture grant stays in its own ignored data directory. Browser
// tests can enter it locally; it is not printed or added to public viewer links.
for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>Promise.all([server.close(),new Promise(resolve=>frontend.close(resolve))]).then(()=>process.exit()));
