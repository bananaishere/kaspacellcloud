import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fork} from 'node:child_process';
import {once} from 'node:events';

test('receipt survives forced process termination and prolonged outage without a payment API call',async()=>{
  const parent=path.resolve('lab/.local');await fs.mkdir(parent,{recursive:true});
  const root=await fs.mkdtemp(path.join(parent,'receipt-process-')),file=path.join(root,'receipts.json');
  const past=Date.now()-7*86400000,transactionId='01'.repeat(32),manifestId='02'.repeat(32);
  await fs.writeFile(file,JSON.stringify([{transactionId,manifestId,anchor:'03'.repeat(32),inputs:['reserved:0'],address:'fixture',networkId:'testnet-10',createdAt:past,checkedAt:past,state:'TRACKING_EXPIRED',accepted:true,confirmations:20,acceptingBlockHash:'04'.repeat(32),paymentConfirmed:false}]));
  let child,forbidden=0;
  async function start(mode){child=fork(new URL('./fixtures/receipt-recovery-process.mjs',import.meta.url),[file,mode],{stdio:['ignore','ignore','pipe','ipc']});child.on('message',m=>{if(m.forbidden)forbidden++;});await once(child,'message',{signal:AbortSignal.timeout(5000)});}
  async function snapshot(){const response=once(child,'message',{signal:AbortSignal.timeout(5000)});child.send('snapshot');return (await response)[0];}
  async function until(state){for(let i=0;i<100;i++){const result=await snapshot();if(result.receipts?.[0]?.state===state)return result;await new Promise(resolve=>setTimeout(resolve,10));}assert.fail('Recovery did not reach '+state);}
  async function kill(){const exited=once(child,'exit');child.kill('SIGKILL');await exited;child=null;}
  try{
    await start('offline');const offline=await until('CHECK_UNAVAILABLE');assert.equal(offline.receipts[0].lastConfirmed.confirmations,20);assert.equal(offline.receipts[0].paymentConfirmed,false);await kill();
    await start('online');const saved=JSON.parse(await fs.readFile(file,'utf8'));assert.equal(saved[0].inputs[0],'reserved:0');
    // Manual read-only retry bypasses the persisted backoff; no new draft or send.
    const retry=once(child,'message',{signal:AbortSignal.timeout(5000)});child.send('retry');await retry;
    const online=await until('CONFIRMED'),r=online.receipts[0];assert.equal(r.transactionId,transactionId);assert.equal(r.manifestId,manifestId);assert.equal(r.lastConfirmed.confirmations,200);assert.equal(online.receipts.length,1);assert.equal(forbidden,0);assert.deepEqual(r.history.map(e=>e.state),['RECHECK_REQUIRED','CHECK_UNAVAILABLE','CONFIRMED']);
    await kill();const durable=JSON.parse(await fs.readFile(file,'utf8'));assert.equal(durable.length,1);assert.equal(durable[0].paymentConfirmed,true);assert.equal(durable[0].inputs[0],'reserved:0');
  }finally{if(child)await kill();}
});
