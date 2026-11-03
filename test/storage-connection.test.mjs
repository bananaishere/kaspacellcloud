import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.window={CELLCLOUD_CONFIG:{apiBase:''}};
const {request}=await import('../src/service.js');
test('a transient read recovers, but an uncertain payment write is never retried',async()=>{
 const original=globalThis.fetch;let calls=0;
 try{
  globalThis.fetch=async()=>{if(++calls===1)throw TypeError('Failed to fetch');return Response.json({connected:true});};assert.deepEqual(await request('status'),{connected:true});assert.equal(calls,2);
  calls=0;globalThis.fetch=async()=>{calls++;throw TypeError('Failed to fetch');};await assert.rejects(()=>request('kaspa/broadcast',{draftId:'fixture'}),error=>error.source==='storage'&&error.code==='STORAGE_CONNECTION_UNAVAILABLE'&&!error.message.includes('Failed to fetch'));assert.equal(calls,1);
 }finally{globalThis.fetch=original;}
});

test('a storage conflict keeps its machine code while displaying a readable message without retrying payment',async()=>{
 const original=globalThis.fetch;let calls=0;
 try{
  for(const code of ['STORAGE_OPERATION_IN_PROGRESS','OPERATION_IN_PROGRESS']){
   calls=0;globalThis.fetch=async()=>{calls++;return Response.json({error:code},{status:409});};
   await assert.rejects(()=>request('kaspa/broadcast',{draftId:'fixture'}),error=>error.status===409&&error.source==='storage'&&error.code==='STORAGE_OPERATION_IN_PROGRESS'&&error.message.includes('Aguarda um momento')&&!error.message.includes('OPERATION_IN_PROGRESS'));assert.equal(calls,1);
  }
 }finally{globalThis.fetch=original;}
});
