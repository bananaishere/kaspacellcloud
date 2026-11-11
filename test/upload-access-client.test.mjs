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
import {authorizeWalletUpload} from '../src/upload-access-client.js';
import {analyseFiles} from '../protocol/manifest.js';
const origin='http://127.0.0.1:5191',key=new k.PrivateKey('01'.repeat(32)),address=key.toPublicKey().toAddress('testnet').toString(),publicKey=key.toPublicKey().toString().slice(-64);
async function fixture(t,kind){
 const directory=await fs.mkdtemp(path.join(os.tmpdir(),'cellcloud-access-client-')),store=await new PeerStore({directory,rpc:{},publicUploads:{enabled:true}}).init();
 const server=await startPeerServer({store,origins:[origin]}),peer=new PeerClient({url:'ws://127.0.0.1:'+server.port+'/peer',pin:store.nodeId,socketFactory:url=>new WebSocket(url,{headers:{Origin:origin}})});
 let calls=0;const provider={requestAccounts:async()=>[address],getAccounts:async()=>[address],connect:async()=>true,getAccount:async()=>({address,publicKey}),getPublicKey:async()=>publicKey,getNetwork:async()=>'testnet-10',signMessage:async message=>{calls++;return k.signMessage({message,privateKey:key});}};
 for(const name of ['signTx','signPskt','sendKaspa'])provider[name]=()=>assert.fail('ADMISSION_MUST_NOT_REQUEST_PAYMENT');
 const connection=new WalletConnection({[kind]:provider}),connectionRef={current:connection};await connection.connect(kind);await peer.connect();
 t.after(async()=>{connection.dispose();peer.close();await server.close();if(!directory.startsWith(path.join(os.tmpdir(),'cellcloud-access-client-')))throw Error('UNSAFE_CLEANUP');await fs.rm(directory,{recursive:true,force:true});});
 return {store,peer,provider,connectionRef,get calls(){return calls;}};
}
for(const kind of ['kasware','kastle'])test(kind+': React shared connection ref authorizes upload over the node socket without a token or payment',async t=>{
 const f=await fixture(t,kind),account=await authorizeWalletUpload({connectionRef:f.connectionRef,peer:f.peer,origin});assert.equal(account.address,address);assert.equal(f.calls,1);
 const file=new File(['Access regression fixture'],'note.txt'),p=await analyseFiles([file],{author:publicKey});
 assert.equal((await f.peer.request('open',{id:p.id,manifestText:JSON.stringify(p.manifest),address,name:'Ref integration'})).state,'STAGED');assert.equal(f.store.jobs.size,1);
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
