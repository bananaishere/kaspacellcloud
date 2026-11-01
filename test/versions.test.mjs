import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { Versions } from '../lab/lib/versions.mjs';
test('stable app: create, update, rollback, persisted reload and invalid version rejection',async()=>{
  await fs.mkdir(path.join(import.meta.dirname,'../lab/.local'),{recursive:true});
  const dir=await fs.mkdtemp(path.join(import.meta.dirname,'../lab/.local/versions-'));
  const ids=['a'.repeat(64),'b'.repeat(64)];
  const storage={async manifest(id){if(!ids.includes(id))throw Error('INVALID_DEPLOYMENT');return {};}};
  const store=new Versions(path.join(dir,'versions.json'),storage);await store.load();
  const app=await store.change({name:'Banana',deploymentId:ids[0]});
  await store.change({appId:app.id,deploymentId:ids[1]});assert.equal(app.current,ids[1]);
  await store.change({appId:app.id,deploymentId:ids[0]});assert.equal(app.current,ids[0]);assert.equal(app.history.length,3);
  const reloaded=new Versions(store.file,storage);await reloaded.load();assert.deepEqual(reloaded.apps,store.apps);
  await assert.rejects(()=>store.change({appId:app.id,deploymentId:'bad'}),/INVALID_DEPLOYMENT/);
  await assert.rejects(()=>store.change({appId:'unknown',deploymentId:ids[0]}),/APP_NOT_FOUND/);
  assert.equal(store.apps.length,1);assert.equal(app.history.length,3);
});
