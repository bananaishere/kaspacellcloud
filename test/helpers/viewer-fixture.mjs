// Browser integration fixture. Public unfunded key, simulated RPC acceptance,
// local-only peer. Never contacts Kaspa or a wallet, and never submits a payment.
import fs from 'node:fs/promises';
import path from 'node:path';
import AdmZip from 'adm-zip';
import {sdk as k} from '../../lab/kaspa/payment.mjs';
import {DirectKaspaClient} from '../../protocol/kaspa-client.js';
import {PeerStore} from '../../peer/store.mjs';
import {startPeerServer} from '../../peer/server.mjs';
import {analyseFiles,encodeFileStripe} from '../../protocol/manifest.js';
import {viewerLink} from '../../viewer/policy.js';

const key=new k.PrivateKey('01'.repeat(32)),address=key.toPublicKey().toAddress('testnet').toString(),author=key.toPublicKey().toString().slice(-64);
const chain=Array.from({length:12},(_,i)=>(i+1).toString(16).padStart(64,'0')),accepted=new Set();
const raw={connect:async()=>{},disconnect:async()=>{},getServerInfo:async()=>({networkId:'testnet-10',isSynced:true,hasUtxoIndex:true,virtualDaaScore:100n}),getUtxosByAddresses:async()=>({entries:[{outpoint:{transactionId:'11'.repeat(32),index:0},amount:'100000000000',scriptPublicKey:k.payToAddressScript(address).toJSON(),blockDaaScore:'10',isCoinbase:false}]}),getFeeEstimate:async()=>({estimate:{normalBuckets:[{feerate:1}]}}),getSink:async()=>({sink:'aa'.repeat(32)}),getVirtualChainFromBlock:async()=>({addedChainBlockHashes:chain,removedChainBlockHashes:[],acceptedTransactionIds:[{acceptingBlockHash:chain[0],acceptedTransactionIds:[...accepted]}]}),submitTransaction:()=>{throw Error('FIXTURE_MUST_NEVER_SUBMIT');}};
const rpc=new DirectKaspaClient({sdk:k,url:'ws://127.0.0.1:1',factory:()=>raw});
const directory=await fs.mkdtemp(path.resolve(import.meta.dirname,'../../.local/viewer-browser-fixture-'));
const store=await new PeerStore({directory,rpc,quotaBytes:512*1024**2}).init();
const server=await startPeerServer({store,origins:['http://127.0.0.1:5191'],viewerOrigins:['http://{site}.viewer.localhost:5192']});
async function publish(bytes,name){
 const file=new File([bytes],name+'.zip'),p=await analyseFiles([file],{author});await store.open({id:p.id,manifestText:JSON.stringify(p.manifest),address,name});
 for(let index=0;index<p.manifest.files[0].stripes.length;index++)for(const cell of await encodeFileStripe(file,p.manifest.files[0],index))await store.put({id:p.id,file:0,stripe:index,shard:cell.shard,proof:cell.proof},cell.bytes);
 const review=await rpc.prepare({address,manifestId:p.id,sizeBytes:file.size}),unsigned=k.Transaction.deserializeFromSafeJSON(review.plan.unsignedJson),signed=k.signTransaction(unsigned,[key],true),signedJson=signed.serializeToSafeJSON();signed.free();unsigned.free();
 const receipt=await store.authorize({id:p.id,...review,signedJson});accepted.add(receipt.transactionId);await store.confirm(p.id);
 const url=viewerLink({appOrigin:'http://127.0.0.1:5191',network:'testnet-10',id:p.id,name,language:'pt',peers:[{url:'ws://127.0.0.1:'+server.port+'/peer',nodeId:store.nodeId}]});
 return {name,id:p.id,url};
}
const zip=new AdmZip();
zip.addFile('index.html',Buffer.from('<!doctype html><html><head><link rel="stylesheet" href="/assets/site.css"><script type="module" src="/assets/app.js"></script></head><body><h1>CellCloud P2P website</h1><p>Browser integration fixture — no real payment.</p><p id="module">Loading module…</p><p id="json"></p><p id="route"></p><p id="isolation"></p><img src="/assets/pixel.svg" width="64" height="64" alt="Verified teal asset"><button id="navigate">Open internal route</button></body></html>'));
zip.addFile('assets/site.css',Buffer.from('body{font:18px/1.8 system-ui;background:#142a26;color:#d8f8ee;padding:40px}h1{color:#6fc7ba}button{padding:14px;background:#6fc7ba;border:0}'));
zip.addFile('assets/message.js',Buffer.from('export const message="Relative ES module verified";'));
zip.addFile('assets/lazy.js',Buffer.from('export const message="Dynamic import verified";'));
zip.addFile('assets/app.js',Buffer.from('import {message} from "./message.js";const lazy=await import("./lazy.js");document.getElementById("module").textContent=message+" · "+lazy.message;const json=await(await fetch("/data.json")).json();document.getElementById("json").textContent=json.message;document.getElementById("route").textContent="Route: "+location.pathname;document.getElementById("navigate").onclick=()=>{history.pushState({},"","/dashboard");document.getElementById("route").textContent="Route: "+location.pathname;};try{await fetch("http://127.0.0.1:5191/api/status");document.getElementById("isolation").textContent="Unexpected app-origin access";}catch{document.getElementById("isolation").textContent="Wallet application origin blocked";}'));
zip.addFile('assets/pixel.svg',Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><rect width="64" height="64" fill="#6fc7ba"/></svg>'));
zip.addFile('data.json',Buffer.from(JSON.stringify({message:'Root JSON resource verified'})));
const website=await publish(zip.toBuffer(),'P2P-browser-fixture');
const driveZip=new AdmZip();driveZip.addFile('notes.txt',Buffer.from('Generic ZIP original bytes.'));const drive=await publish(driveZip.toBuffer(),'P2P-drive-fixture');
const application=process.argv[2]?await publish(await fs.readFile(path.resolve(process.argv[2])),'Compiled-application-fixture'):null;
await fs.mkdir(path.resolve(import.meta.dirname,'../../.local/review'),{recursive:true});await fs.writeFile(path.resolve(import.meta.dirname,'../../.local/review/p2p-website-test.zip'),zip.toBuffer());
console.log(JSON.stringify({fixture:true,realPayment:false,port:server.port,website,drive,application}));
process.on('SIGINT',()=>server.close().then(()=>process.exit()));process.on('SIGTERM',()=>server.close().then(()=>process.exit()));
