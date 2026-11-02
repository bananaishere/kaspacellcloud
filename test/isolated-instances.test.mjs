import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {verifyIsolatedInstances} from '../scripts/verify-isolated-instances.mjs';
test('two OS instances retain six logical node roles, recover cells and gateway data, and preserve signed ownership across restart',async()=>{
  const parent=path.resolve('lab/.local');await fs.mkdir(parent,{recursive:true});const root=await fs.mkdtemp(path.join(parent,'two-instances-'));
  const result=await verifyIsolatedInstances({root});assert.equal(result.passed,true);assert.equal(result.instanceProcesses,2);assert.equal(result.logicalNodes,6);assert.equal(result.proofsAfterRestart,3);assert.equal(result.transactionSubmissions,0);
});
