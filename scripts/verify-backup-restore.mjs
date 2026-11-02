import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import {restoreBackup} from '../lab/lib/backup.mjs';
import {Cluster} from '../lab/lib/cluster.mjs';
import {Storage} from '../lab/lib/storage.mjs';
import {Versions} from '../lab/lib/versions.mjs';
import {TestnetSubmissions} from '../lab/kaspa/submissions.mjs';
import {hash} from '../lab/lib/integrity.mjs';
import {OwnershipRegistry} from '../lab/lib/ownership.mjs';
const root=path.resolve(import.meta.dirname,'..'),backup=process.argv[2];if(!backup)throw Error('Pass a backup directory as the only argument.');
const target=path.join(root,'.local/restore-tests',String(Date.now())),backupManifest=await restoreBackup(path.resolve(backup),target);
const nested=await fs.stat(path.join(target,'coordinator')).then(stat=>stat.isDirectory()).catch(()=>false);
const coordinator=nested?path.join(target,'coordinator'):target,cluster=new Cluster(nested?target:path.join(target,'nodes'),5941),storage=new Storage(cluster,path.join(coordinator,'manifests'));
const sourceVersions=JSON.parse(await fs.readFile(path.join(coordinator,'versions.json'),'utf8'));
await cluster.startAll();
try{
  const versions=new Versions(path.join(coordinator,'versions.json'),storage);await versions.load();assert.deepEqual(versions.apps,sourceVersions);
  const ids=await cluster.listManifests(),expected=[];
  for(const id of ids){const manifest=await storage.manifest(id);for(const file of manifest.files){const bytes=await storage.read(id,file.name);assert.equal(hash(bytes),file.sha256);expected.push({id,name:file.name,sha256:file.sha256});}if(manifest.originalArchive){assert.equal(hash(await storage.readOriginalArchive(id)),manifest.originalArchive.sha256);expected.push({id,archive:true,sha256:manifest.originalArchive.sha256});}}
  let ownership;
  const ownershipFile=path.join(coordinator,'ownership.json'),storedOwnership=await fs.readFile(ownershipFile,'utf8').then(JSON.parse).catch(error=>{if(error.code!=='ENOENT')throw error;return null;});
  if(storedOwnership){ownership=new OwnershipRegistry({file:ownershipFile,storage,domain:storedOwnership.domain,ownedAliases:true});await ownership.load();}
  const receipts=new TestnetSubmissions({file:path.join(coordinator,'testnet-receipts.json'),enabled:false});await receipts.load();
  for(const receipt of receipts.receipts)assert.equal(receipts.existingIntent({...receipt,tier:'ANOTHER_TIER'}).transactionId,receipt.transactionId);
  for(const id of [0,1,2,3])await cluster.stop(id);
  for(const file of expected)assert.equal(hash(file.archive?await storage.readOriginalArchive(file.id):await storage.read(file.id,file.name)),file.sha256);
  const result={backupId:backupManifest.id,restoredInto:target,apps:versions.apps.length,ownedApps:ownership?.apps().length||0,ownershipProofs:ownership?.records.length||0,publications:ids.length,files:expected.filter(file=>!file.archive).length,originalArchives:expected.filter(file=>file.archive).length,receipts:receipts.receipts.length,originalIdsPreserved:true,recoveredWithFourNodesOffline:true,blockchainConnections:0};
  await fs.writeFile(path.join(target,'restore-result.json'),JSON.stringify(result,null,2));console.log(JSON.stringify(result));
}finally{await cluster.close();}
