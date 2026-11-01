import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {createBackup,verifyBackup,restoreBackup} from '../lab/lib/backup.mjs';
test('persistent backup verifies bytes, restores only into an absent directory and rejects corruption',async()=>{
  const parent=path.join(import.meta.dirname,'../lab/.local');await fs.mkdir(parent,{recursive:true});const root=await fs.mkdtemp(path.join(parent,'backup-')),source=path.join(root,'source'),backup=path.join(root,'backup'),restored=path.join(root,'restored');
  await fs.mkdir(path.join(source,'coordinator'),{recursive:true});await fs.writeFile(path.join(source,'coordinator/versions.json'),'[{"id":"preserve-me"}]');await fs.writeFile(path.join(source,'coordinator/transient.tmp'),'not a committed file');
  const manifest=await createBackup(source,backup);assert.equal(manifest.files.length,1);assert.equal((await verifyBackup(backup)).id,manifest.id);
  await restoreBackup(backup,restored);assert.equal(await fs.readFile(path.join(restored,'coordinator/versions.json'),'utf8'),'[{"id":"preserve-me"}]');
  await assert.rejects(()=>restoreBackup(backup,restored),/EEXIST/);await assert.rejects(()=>createBackup(source,path.join(source,'bad')),/INSIDE_SOURCE/);
  await fs.writeFile(path.join(backup,'data/coordinator/versions.json'),'changed');await assert.rejects(()=>verifyBackup(backup),/CONTENT_MISMATCH/);
});
