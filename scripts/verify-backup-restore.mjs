import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import {restoreBackup} from '../lab/lib/backup.mjs';
import {Cluster} from '../lab/lib/cluster.mjs';
import {Storage} from '../lab/lib/storage.mjs';
import {Versions} from '../lab/lib/versions.mjs';
import {TestnetSubmissions} from '../lab/kaspa/submissions.mjs';
import {hash} from '../lab/lib/integrity.mjs';
const root=path.resolve(import.meta.dirname,'..'),backup=process.argv[2];if(!backup)throw Error('Pass a backup directory as the only argument.');
const target=path.join(root,'.local/restore-tests',String(Date.now())),backupManifest=await restoreBackup(path.resolve(backup),target);
const coordinator=path.join(target,'coordinator'),cluster=new Cluster(target,5941),storage=new Storage(cluster,path.join(coordinator,'manifests'));
const sourceVersions=JSON.parse(await fs.readFile(path.join(coordinator,'versions.json'),'utf8'));
await cluster.startAll();
try{
  const versions=new Versions(path.join(coordinator,'versions.json'),storage);await versions.load();assert.deepEqual(versions.apps,sourceVersions);
  const ids=await cluster.listManifests(),expected=[];
  for(const id of ids){const manifest=await storage.manifest(id);for(const file of manifest.files){const bytes=await storage.read(id,file.name);assert.equal(hash(bytes),file.sha256);expected.push({id,name:file.name,sha256:file.sha256});}}
  const receipts=new TestnetSubmissions({file:path.join(coordinator,'testnet-receipts.json'),enabled:false});await receipts.load();
  for(const receipt of receipts.receipts)assert.equal(receipts.existingIntent({...receipt,tier:'ANOTHER_TIER'}).transactionId,receipt.transactionId);
  for(const id of [0,1,2,3])await cluster.stop(id);
  for(const file of expected)assert.equal(hash(await storage.read(file.id,file.name)),file.sha256);
  const result={backupId:backupManifest.id,restoredInto:target,apps:versions.apps.length,publications:ids.length,files:expected.length,receipts:receipts.receipts.length,originalIdsPreserved:true,recoveredWithFourNodesOffline:true,blockchainConnections:0};
  await fs.writeFile(path.join(target,'restore-result.json'),JSON.stringify(result,null,2));console.log(JSON.stringify(result));
}finally{await cluster.close();}
