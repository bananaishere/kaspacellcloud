import test from 'node:test';
import assert from 'node:assert/strict';
import {Maintenance} from '../lab/lib/maintenance.mjs';

test('foreground reservation waits for the current repair and prevents the next repair from starting',async()=>{
 let foreground=false,releaseRepair,startedRepair;
 const started=new Promise(resolve=>{startedRepair=resolve;}),held=new Promise(resolve=>{releaseRepair=resolve;}),repaired=[];
 const maintenance=new Maintenance({cluster:{status:async()=>Array.from({length:6},()=>({online:true}))},storage:{repair:async id=>{repaired.push(id);startedRepair();await held;return {repaired:0};}},deployments:()=>[{id:'first'},{id:'second'}],isBusy:()=>foreground});
 const audit=maintenance.run();await started;foreground=true;
 let ready=false;const idle=maintenance.waitForIdle().then(()=>{ready=true;});await Promise.resolve();assert.equal(ready,false);
 assert.deepEqual(await maintenance.run(),{state:'busy'});releaseRepair();await idle;await audit;
 assert.equal(maintenance.running,false);assert.deepEqual(repaired,['first']);assert.equal(maintenance.last.state,'yielded');
 foreground=false;await maintenance.run();assert.deepEqual(repaired,['first','first','second']);assert.equal(maintenance.last.state,'ok');
});

test('failed maintenance releases the foreground waiter too',async()=>{
 let fail;const held=new Promise((resolve,reject)=>{fail=reject;});
 const maintenance=new Maintenance({cluster:{status:()=>held},storage:{},deployments:()=>[],isBusy:()=>false});
 const audit=maintenance.run(),idle=maintenance.waitForIdle();fail(Error('NODE_UNAVAILABLE'));await idle;await audit;
 assert.equal(maintenance.running,false);assert.equal(maintenance.last.state,'error');
});
