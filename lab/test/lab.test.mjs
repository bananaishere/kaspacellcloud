import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes,randomInt } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { encode,decode,CELL } from '../lib/codec.mjs';
import { hash,merkle } from '../lib/integrity.mjs';
import { Cluster } from '../lib/cluster.mjs';
import { Storage } from '../lib/storage.mjs';
const root=path.dirname(fileURLToPath(new URL('../package.json',import.meta.url)));
test('RS: exact bytes for empty, boundary and full stripes; systematic and parity-only recovery',()=>{
  for(const size of [0,1,CELL-1,CELL,CELL+1,CELL*10]){
    const data=randomBytes(size),shards=encode(data);
    for(const indexes of [Array.from({length:10},(_,i)=>i),Array.from({length:10},(_,i)=>i+20),[0,3,7,11,14,17,20,23,26,29]])assert.deepEqual(decode(indexes.map(index=>({index,data:shards[index]})),size),data);
    assert.throws(()=>decode(shards.slice(0,9).map((data,index)=>({index,data})),size),/INSUFFICIENT/);
  }
});
test('RS: 20 independently sampled mixed subsets of ten shards',()=>{
  const data=randomBytes(CELL*2+37),shards=encode(data);
  for(let trial=0;trial<20;trial++){const indexes=Array.from({length:30},(_,i)=>i);for(let i=29;i>0;i--){const j=randomInt(i+1);[indexes[i],indexes[j]]=[indexes[j],indexes[i]];}assert.deepEqual(decode(indexes.slice(0,10).map(index=>({index,data:shards[index]})),data.length),data);}
});
test('disk nodes: Banana Arcade survives 4 failures; 5 fail; corruption rejected; restart and repair; manifest tampering detected',async()=>{
  const runRoot=path.join(root,'.local/test-runs',String(Date.now())),cluster=new Cluster(path.join(runRoot,'nodes'),5311),storage=new Storage(cluster,path.join(runRoot,'manifests'));
  await cluster.startAll();
  try{
    let original=await fs.readFile(path.join(root,'fixtures/banana_arcade_pwa.html'));const expected=hash(original),size=original.length;
    const {id,manifest}=await storage.publish({'index.html':original});original=null;
    assert.equal(manifest.files[0].stripes[0].root.length,64);assert.equal(manifest.files[0].sha256,expected);
    assert.equal(hash(await storage.read(id,'index.html')),expected);
    for(let i=0;i<4;i++)await cluster.stop(i);
    assert.equal(hash(await storage.read(id,'index.html')),expected);
    await cluster.stop(4);await assert.rejects(()=>storage.read(id,'index.html'),/INSUFFICIENT_SHARDS/);
    await cluster.start(4);assert.equal(hash(await storage.read(id,'index.html')),expected);
    const digest=manifest.files[0].stripes[0].digests[4],file=path.join(cluster.directory(4),digest);
    const corrupted=Buffer.alloc(CELL,123);await fs.writeFile(file,corrupted);
    await assert.rejects(()=>cluster.get(4,digest),/CORRUPT_SHARD/);
    await assert.rejects(()=>storage.read(id,'index.html'),/INSUFFICIENT_SHARDS/);
    await cluster.start(0);assert.equal(hash(await storage.read(id,'index.html')),expected);
    const repair=await storage.repair(id);assert.ok(repair.repaired>=1);
    await cluster.stop(0);assert.equal(hash(await storage.read(id,'index.html')),expected);
    for(let i=0;i<4;i++)await cluster.start(i);
    assert.equal(hash(await storage.read(id,'index.html')),expected);
    const second=await storage.publish({'index.html':Buffer.from('<!doctype html><title>v2</title>versão dois')});
    assert.notEqual(second.id,id);assert.equal(hash(await storage.read(id,'index.html')),expected);
    const large=randomBytes(5*1024*1024+17),largeHash=hash(large),t=performance.now();
    const multiple=await storage.publish({'index.html':Buffer.from('<title>Multi-file</title>'),'assets/data.bin':large});
    for(let i=0;i<4;i++)await cluster.stop(i);
    assert.equal(hash(await storage.read(multiple.id,'assets/data.bin')),largeHash);
    for(let i=0;i<4;i++)await cluster.start(i);
    const largeTest={bytes:large.length,sha256:largeHash,milliseconds:Math.round(performance.now()-t),fourNodesOffline:true};
    const manifestPath=path.join(storage.root,id+'.json'),saved=await fs.readFile(manifestPath,'utf8');
    await fs.writeFile(manifestPath,saved.replace(expected,'0'.repeat(64)));
    await assert.rejects(()=>storage.read(id,'index.html'),/MANIFEST_TAMPERED/);await fs.writeFile(manifestPath,saved);
    assert.notEqual(merkle(['00'.repeat(32)]),merkle(['01'.repeat(32)]));
    await assert.rejects(()=>storage.publish({'../escape':Buffer.from('x')}),/INVALID_PATH/);
    await fs.writeFile(path.join(runRoot,'result.json'),JSON.stringify({passed:true,id,sourceSha256:expected,bytes:size,repair,failuresTolerated:4,totalNodes:6,manifestRoot:manifest.files[0].stripes[0].root,largeTest},null,2));
    console.log('Evidence:',path.join(runRoot,'result.json'));
  }finally{await cluster.close();}
});
