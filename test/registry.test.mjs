import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {createPrivateKey} from 'node:crypto';
import {randomUUID} from 'node:crypto';
import {Versions} from '../lab/lib/versions.mjs';
import {Cluster} from '../lab/lib/cluster.mjs';
import {Storage} from '../lab/lib/storage.mjs';
import {verifyRegistry,extendsRegistry,appendRevision} from '../lab/lib/registry-format.mjs';
const manifest='ab'.repeat(32),second='cd'.repeat(32);
async function root(){const base=path.join(import.meta.dirname,'../lab/.local');await fs.mkdir(base,{recursive:true});return fs.mkdtemp(path.join(base,'registry-'));}
class Replicas {
  constructor(){this.saved=new Map();this.offline=new Set();}
  isOnline(i){return !this.offline.has(i);}
  async status(){return Array.from({length:6},(_,id)=>({id,online:this.isOnline(id),registryCount:this.saved.has(id)?1:0}));}
  async getRegistry(i){if(!this.isOnline(i))throw Error('OFFLINE');return this.saved.has(i)?structuredClone(this.saved.get(i)):null;}
  async putRegistry(i,id,chain){if(!this.isOnline(i))throw Error('OFFLINE');const state=verifyRegistry(chain,chain[0].publicKey);assert.equal(state.operatorId,id);const old=this.saved.get(i);if(old&&!extendsRegistry(chain,old,chain[0].publicKey))throw Error('STALE');this.saved.set(i,structuredClone(chain));}
}
function storage(cluster){return {cluster,async manifest(id){if(![manifest,second].includes(id))throw Error('NO_MANIFEST');return {};}};}
test('existing unsigned versions migrate without changing stable app ID, history or rollback target',async()=>{
  const dir=await root(),cluster=new Replicas(),file=path.join(dir,'versions.json'),app={id:randomUUID(),name:'Existing Banana',current:manifest,history:[{deploymentId:manifest,at:'2026-11-01T10:00:00.000Z'},{deploymentId:second,at:'2026-11-01T10:01:00.000Z'},{deploymentId:manifest,at:'2026-11-01T10:02:00.000Z'}]};
  await fs.writeFile(file,JSON.stringify([app]));const store=new Versions(file,storage(cluster));await store.load();assert.deepEqual(store.apps,[app]);assert.equal(store.status().revision,3);assert.equal(store.status().replicas,6);assert.deepEqual(JSON.parse(await fs.readFile(file+'.journal.json.legacy-backup','utf8')),[app]);
  await assert.rejects(()=>store.change({name:123,deploymentId:manifest}),/INVALID_APP_NAME/);
});
test('signed registry survives loss of coordinator caches; tampered replica and stale heads are rejected',async()=>{
  const dir=await root(),cluster=new Replicas(),identityFile=path.join(dir,'operator.private.json'),file=path.join(dir,'versions.json');
  const versions=new Versions(file,storage(cluster),{identityFile});await versions.load();const app=await versions.change({name:'Banana',deploymentId:manifest});await versions.change({appId:app.id,deploymentId:second});await versions.change({appId:app.id,deploymentId:manifest});
  assert.equal(versions.status().revision,3);assert.equal(versions.status().replicas,6);
  const chain=versions.journal.chain;const corrupted=structuredClone(chain);corrupted[2].body.deploymentId=second;assert.throws(()=>verifyRegistry(corrupted,chain[0].publicKey),/SIGNATURE/);
  cluster.saved.set(0,corrupted);
  await fs.unlink(file);await fs.unlink(file+'.journal.json');
  const restored=new Versions(file,storage(cluster),{identityFile});await restored.load();assert.equal(restored.apps[0].id,app.id);assert.equal(restored.apps[0].current,manifest);assert.equal(restored.apps[0].history.length,3);assert.equal(restored.status().source,'node-quorum');
  await assert.rejects(()=>cluster.putRegistry(1,restored.status().operatorId,chain.slice(0,1)),/STALE/);
  cluster.saved.set(0,structuredClone(chain));
  const stored=JSON.parse(await fs.readFile(identityFile,'utf8')),identity={publicKey:stored.publicKey,privateKey:createPrivateKey(stored.privateKey)};
  const fork=appendRevision(chain.slice(0,1),identity,{appId:app.id,name:'Banana',deploymentId:manifest});assert.equal(extendsRegistry(fork,chain,stored.publicKey),false);
  await assert.rejects(()=>cluster.putRegistry(1,restored.status().operatorId,fork),/STALE/);
});
test('unconfirmed update stays pending; retry commits the same application once and recovery needs four matching nodes',async()=>{
  const dir=await root(),cluster=new Replicas(),file=path.join(dir,'versions.json'),identityFile=path.join(dir,'operator.private.json'),versions=new Versions(file,storage(cluster),{identityFile});await versions.load();
  cluster.offline=new Set([3,4,5]);await assert.rejects(()=>versions.change({name:'Banana',deploymentId:manifest}),/QUORUM/);assert.equal(versions.apps.length,0);assert.equal(versions.status().pending,true);
  cluster.offline.clear();const app=await versions.change({name:'Banana',deploymentId:manifest});assert.equal(versions.apps.length,1);assert.equal(app.history.length,1);assert.equal(versions.status().revision,1);
  cluster.offline=new Set([3,4,5]);const recovery=new Versions(path.join(dir,'empty/versions.json'),storage(cluster),{identityFile});await assert.rejects(()=>recovery.load(),/FOUR_MATCHING/);
  cluster.offline.clear();await recovery.load();assert.equal(recovery.apps[0].id,app.id);
  await fs.unlink(identityFile);await assert.rejects(()=>new Versions(file,storage(cluster),{identityFile}).load(),/IDENTITY_BACKUP/);
  const publicKey=versions.journal.identity.publicKey,readonly=new Versions(path.join(dir,'readonly/versions.json'),storage(cluster),{identityFile,publicKey});await readonly.load();assert.equal(readonly.status().readOnly,true);await assert.rejects(()=>readonly.change({appId:app.id,deploymentId:second}),/READ_ONLY/);
});
test('HTTP nodes enforce signed history, quota accounting and recover both stable versions and manifests',async()=>{
  const dir=await root(),cluster=new Cluster(path.join(dir,'nodes'),5611),store=new Storage(cluster,path.join(dir,'cache/manifests')),identityFile=path.join(dir,'operator.private.json'),file=path.join(dir,'cache/versions.json');await cluster.startAll();
  try{
    const first=await store.publish({'index.html':Buffer.from('<title>ONE</title>')}),second=await store.publish({'index.html':Buffer.from('<title>TWO</title>')});
    const versions=new Versions(file,store,{identityFile});await versions.load();const app=await versions.change({name:'Banana',deploymentId:first.id});const old=structuredClone(versions.journal.chain);await versions.change({appId:app.id,deploymentId:second.id});
    await assert.rejects(()=>cluster.putRegistry(0,versions.status().operatorId,old),/NODE_HTTP_400/);
    const tampered=structuredClone(versions.journal.chain);tampered[1].signature=Buffer.alloc(64).toString('base64');await assert.rejects(()=>cluster.putRegistry(0,versions.status().operatorId,tampered),/NODE_HTTP_400/);
    await fs.unlink(file);await fs.unlink(file+'.journal.json');await fs.unlink(path.join(store.root,first.id+'.json'));await fs.unlink(path.join(store.root,second.id+'.json'));
    const restored=new Versions(file,store,{identityFile});await restored.load();assert.equal(restored.apps[0].id,app.id);assert.equal(restored.apps[0].current,second.id);assert.match((await store.read(restored.apps[0].current,'index.html')).toString(),/TWO/);
    await cluster.stop(5);await fs.unlink(path.join(cluster.directory(5),'registry',versions.status().operatorId));await cluster.start(5);assert.equal((await restored.repair()).registryReplicasRepaired,1);
    await cluster.stop(4);await cluster.stop(5);await restored.change({appId:app.id,deploymentId:first.id});assert.equal(restored.status().replicas,4);
    const recoveredAgain=new Versions(path.join(dir,'second-cache/versions.json'),store,{identityFile});await recoveredAgain.load();assert.equal(recoveredAgain.apps[0].current,first.id);
    await cluster.start(4);await cluster.start(5);assert.equal((await restored.repair()).registryReplicasRepaired,2);
  }finally{await cluster.close();}
});
