import test from 'node:test';
import assert from 'node:assert/strict';
import {verifyDegradedWrites} from '../scripts/verify-degraded-writes.mjs';
test('new ZIP CREATE and UPDATE survive an offline instance, restart and automatic deferred repair over HTTP',async()=>{const result=await verifyDegradedWrites();assert.equal(result.passed,true);assert.equal(result.bServedWithoutA,true);assert.equal(result.pendingSurvivedRestart,true);assert.equal(result.transactionSubmissions,0);assert.ok(result.repairedCells>0);});
