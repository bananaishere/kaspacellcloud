import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {fork} from 'node:child_process';
import {once} from 'node:events';
import WebSocket from 'ws';
import {PeerClient} from '../src/peer-client.js';
import {reconstructStripe} from '../protocol/manifest.js';
import {verifyResolvedHead} from '../viewer/heads.js';
import {author} from './helpers/replica-fixtures.mjs';

async function launch(directory,ledger,port=0,peers=[]){
 const child=fork(new URL('./helpers/replica-process-fixture.mjs',import.meta.url),[JSON.stringify({directory,ledger,port,peers})],{windowsHide:true,stdio:['ignore','pipe','pipe','ipc']}),pending=new Map();let seq=0;
 const log=path.join(directory,'process.log');await fs.mkdir(directory,{recursive:true});const output=chunk=>fs.appendFile(log,chunk).catch(()=>{});child.stdout.on('data',output);child.stderr.on('data',output);
 const ready=await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('FIXTURE_PROCESS_START_TIMEOUT')),12000);child.once('exit',code=>{clearTimeout(timer);reject(Error('FIXTURE_PROCESS_EXIT_'+code));});child.on('message',message=>{if(message.ready){clearTimeout(timer);resolve(message);}else if(pending.has(message.id)){const p=pending.get(message.id);pending.delete(message.id);clearTimeout(p.timer);message.error?p.reject(Error(message.error)):p.resolve(message.result);}});});
 const call=(operation,args={})=>new Promise((resolve,reject)=>{const id=++seq,timer=setTimeout(()=>{pending.delete(id);reject(Error('FIXTURE_COMMAND_TIMEOUT'));},12000);pending.set(id,{resolve,reject,timer});child.send({id,operation,args});});
 return {child,call,...ready,url:'ws://127.0.0.1:'+ready.port+'/peer',stop:async()=>{if(child.exitCode!==null||child.signalCode)return;const ended=once(child,'exit');child.kill('SIGKILL');await ended;for(const p of pending.values()){clearTimeout(p.timer);p.reject(Error('FIXTURE_STOPPED'));}pending.clear();}};
}
async function waitFor(check,timeout=15000){const end=Date.now()+timeout;let value;do{value=await check();if(value)return value;await new Promise(resolve=>setTimeout(resolve,100));}while(Date.now()<end);throw Error('REPLICATION_DID_NOT_CONVERGE');}
async function readSite(node,root){
 const reader=new PeerClient({url:node.url,pin:node.nodeId,timeoutMs:2000,socketFactory:url=>new WebSocket(url,{headers:{Origin:'http://tn10-a-'+root.slice(0,32)+'.viewer.localhost:5192'}})});await reader.connect();
 try{const resolved=await reader.request('resolve',{rootManifestId:root}),head=verifyResolvedHead(resolved,{rootManifestId:root,author}),available=[];
  for(let shard=20;shard<30;shard++)available.push({index:shard,data:await reader.request('get',{id:head.manifestId,file:0,stripe:0,shard})});
  const bytes=reconstructStripe(resolved.publication.manifest.files[0].stripes[0],available);return {head,text:new TextDecoder().decode(bytes)};
 }finally{reader.close();}
}

test('two isolated OS processes synchronize automatically, survive either process loss and reconcile the newest signed version after restart',async t=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'cellcloud-replica-process-')),ledger=path.join(root,'fixture-ledger.json');await fs.writeFile(ledger,'[]');let a,b;
 t.after(async()=>{await a?.stop();await b?.stop();await fs.rm(root,{recursive:true,force:true});});
 a=await launch(path.join(root,'a'),ledger);b=await launch(path.join(root,'b'),ledger);
 const descriptorA={url:a.url,nodeId:a.nodeId},descriptorB={url:b.url,nodeId:b.nodeId};assert.notEqual(a.nodeId,b.nodeId);
 await a.call('configure',{peers:[descriptorB]});await b.call('configure',{peers:[descriptorA]});
 const v1=await a.call('publish',{text:'Process version one'});await waitFor(async()=>{const state=await b.call('state');return state.heads.find(h=>h.root===v1.id&&h.revision===1);});
 const v2=await a.call('publish',{root:v1.id,text:'Process version two'});await waitFor(async()=>{const state=await b.call('state');return state.heads.find(h=>h.root===v1.id&&h.manifestId===v2.id);});
 await a.stop();assert.match((await readSite(b,v1.id)).text,/Process version two/);
 const aPort=a.port;a=await launch(path.join(root,'a'),ledger,aPort,[descriptorB]);assert.equal(a.nodeId,descriptorA.nodeId);
 const bPort=b.port;await b.stop();const v3=await a.call('publish',{root:v1.id,text:'Process version three while B is stopped'});assert.match((await readSite(a,v1.id)).text,/Process version three/);
 // Force-killed atomic writes may leave only uncommitted temporary files.
 const orphan=path.join(root,'b','testnet-10','jobs','aa'.repeat(32)+'.json.12345678-1234-1234-1234-123456789abc.tmp');await fs.writeFile(orphan,'unacknowledged temp');
 b=await launch(path.join(root,'b'),ledger,bPort,[descriptorA]);assert.equal(b.nodeId,descriptorB.nodeId);
 await waitFor(async()=>{const state=await b.call('state');return state.heads.find(h=>h.root===v1.id&&h.manifestId===v3.id);});await assert.rejects(()=>fs.access(orphan));
 const stateA=await a.call('state'),stateB=await b.call('state');assert.equal(stateA.submissions+stateB.submissions,0);assert.equal(stateB.jobs,3);
 await a.stop();const recovered=await readSite(b,v1.id);assert.equal(recovered.head.revision,3);assert.match(recovered.text,/while B is stopped/);
 const rollback=await b.call('rollback',{rootManifestId:v1.id,manifestId:v1.id});assert.equal(rollback.records.length,4);assert.match((await readSite(b,v1.id)).text,/Process version one/);
 a=await launch(path.join(root,'a'),ledger,aPort,[descriptorB]);await waitFor(async()=>{const state=await a.call('state');return state.heads.find(h=>h.root===v1.id&&h.revision===4&&h.manifestId===v1.id);});assert.equal(a.nodeId,descriptorA.nodeId);assert.match((await readSite(a,v1.id)).text,/Process version one/);
 assert.equal((await a.call('state')).submissions+(await b.call('state')).submissions,0);
 const logs=await fs.readFile(path.join(root,'b','process.log'),'utf8');assert.match(logs,/replica-head-applied/);assert.match(logs,/replication-complete/);assert.doesNotMatch(logs,/signedJson|upload-token|secret/);
});
