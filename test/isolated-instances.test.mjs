import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {verifyIsolatedInstances} from '../scripts/verify-isolated-instances.mjs';
test('two OS instances retain six logical node roles, recover cells and gateway data, and preserve signed ownership across restart',async()=>{
  const parent=path.resolve('lab/.local');await fs.mkdir(parent,{recursive:true});const root=await fs.mkdtemp(path.join(parent,'two-instances-'));
  const result=await verifyIsolatedInstances({root});assert.equal(result.passed,true);assert.equal(result.instanceProcesses,2);assert.equal(result.logicalNodes,6);assert.equal(result.proofsAfterRestart,4);assert.equal(result.transactionSubmissions,0);assert.equal(result.partitionReconciledAutomatically,true);assert.ok(result.missingCellsRecovered>0);assert.equal(result.v12ActivatedWhilePartitioned,true);
  assert.equal(result.processBStoppedDuringReconstruction,true);assert.equal(result.authorPublicKeyPreservedAfterBRestart,true);
  assert.equal(result.automaticGatewayFailover,true);assert.equal(result.replicaReconstructedWithoutACache,true);assert.equal(result.statePropagatedBeforeFailover,true);assert.equal(result.independentNodeSignatureChecks,6);assert.equal(result.freshRouterRecoveredLatestState,true);assert.equal(result.rollbackPropagatedAutomatically,true);
  assert.deepEqual(result.gatewayPorts,{A:8001,B:8002,router:8000});
  for(const [index,instance] of result.instanceMapping.entries()){
    assert.equal(path.basename(instance.directory),index===0?'data_node_a':'data_node_b');
    const log=await fs.readFile(instance.log,'utf8');assert.match(log,/START pid=/);assert.match(log,/EXIT pid=/);assert.match(log,/PASS/);
    const config=JSON.parse(await fs.readFile(path.join(instance.directory,'instance.private.json'),'utf8'));
    for(const node of config.nodes)assert.equal(log.includes(node.token),false);
  }
});
