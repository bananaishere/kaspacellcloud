import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {randomBytes} from 'node:crypto';
import {Storage} from '../lab/lib/storage.mjs';
import {CELL,K} from '../lab/lib/codec.mjs';
async function fixture(online=[0,1]){
  const parent=path.resolve('lab/.local');await fs.mkdir(parent,{recursive:true});const root=await fs.mkdtemp(path.join(parent,'degraded-storage-')),cells=new Map(),manifests=new Map(),available=new Set(online);
  const cluster={available,cells,manifests,isOnline:id=>available.has(id),async status(){return Array.from({length:6},(_,id)=>({id,online:available.has(id)}));},async put(id,digest,bytes){if(!available.has(id))throw Error('OFFLINE');cells.set(id+':'+digest,Buffer.from(bytes));},async get(id,digest){const bytes=cells.get(id+':'+digest);if(!available.has(id)||!bytes)throw Error('MISSING');return bytes;},async putManifest(id,digest,bytes){if(!available.has(id))throw Error('OFFLINE');manifests.set(id+':'+digest,Buffer.from(bytes));},async getManifest(id,digest){const bytes=manifests.get(id+':'+digest);if(!available.has(id)||!bytes)throw Error('MISSING');return bytes;}};
  return {cluster,root,storage:new Storage(cluster,path.join(root,'manifests'),{allowDegraded:true})};
}
test('exactly ten verified cell positions and two manifests permit degraded ACK; restart retains and completes repair',async()=>{
  const f=await fixture(),bytes=randomBytes(CELL*K+17),result=await f.storage.publish({'index.html':bytes});assert.equal(result.writeStatus.degraded,true);assert.equal(result.writeStatus.manifestReplicas,2);assert.equal(result.writeStatus.missingCells,40);assert.equal(Buffer.compare(await f.storage.read(result.id,'index.html'),bytes),0);
  const restarted=new Storage(f.cluster,path.join(f.root,'manifests'),{allowDegraded:true});await restarted.loadRepairs();assert.equal(restarted.repairStatus().length,1);
  for(let id=0;id<6;id++)f.cluster.available.add(id);const repaired=await restarted.repair(result.id);assert.ok(repaired.repaired>0);assert.equal(repaired.missingCells,0);assert.equal(repaired.manifestReplicasRepaired,4);assert.equal(restarted.repairStatus().length,0);assert.deepEqual(JSON.parse(await fs.readFile(restarted.repairFile,'utf8')),[]);
});
test('one surviving node, false storage acknowledgements and fewer than two manifest replicas never acknowledge an upload',async()=>{
  const bytes=randomBytes(400);
  let f=await fixture([0]);await assert.rejects(()=>f.storage.publish({'index.html':bytes}),/WRITE_QUORUM_NOT_REACHED/);assert.equal(f.cluster.manifests.size,0);
  f=await fixture([0,1]);const get=f.cluster.get;f.cluster.get=async(id,digest)=>id===1?Buffer.alloc(CELL):get(id,digest);await assert.rejects(()=>f.storage.publish({'index.html':bytes}),/WRITE_QUORUM_NOT_REACHED/);
  f=await fixture([0,1]);const put=f.cluster.putManifest;f.cluster.putManifest=async(id,...args)=>{if(id===1)throw Error('MANIFEST_DISK_FULL');return put(id,...args);};await assert.rejects(()=>f.storage.publish({'index.html':bytes}),/MANIFEST_WRITE_QUORUM_NOT_REACHED/);assert.equal(f.storage.repairStatus().length,1);
});
test('quorum is per stripe and a failed durable repair reservation prevents acknowledgement',async()=>{
  let f=await fixture([0,1,2,3,4,5]),writes=0;const put=f.cluster.put;
  f.cluster.put=async(...args)=>{const position=writes++;if(position>=30&&position%30>=9)throw Error('FAILED_SECOND_STRIPE');return put(...args);};
  await assert.rejects(()=>f.storage.publish({'index.html':randomBytes(CELL*K+20)}),/WRITE_QUORUM_NOT_REACHED/);assert.equal(f.cluster.manifests.size,0);
  f=await fixture();f.storage.recordRepair=async()=>{throw Error('JOURNAL_DISK_FULL');};await assert.rejects(()=>f.storage.publish({'index.html':randomBytes(20)}),/JOURNAL_DISK_FULL/);assert.equal(f.cluster.manifests.size,0);
});
test('strict mode stays strict and degraded mode does not change manifest IDs',async()=>{
  const bytes=randomBytes(200),a=await fixture([0,1,2,3,4,5]),b=await fixture();
  const strict=new Storage(a.cluster,path.join(a.root,'strict-manifests')),complete=await strict.publish({'index.html':bytes}),partial=await b.storage.publish({'index.html':bytes});assert.equal(complete.id,partial.id);
  const refusing=new Storage(b.cluster,path.join(b.root,'strict-manifests'));await assert.rejects(()=>refusing.publish({'index.html':bytes}),/OFFLINE/);
});
