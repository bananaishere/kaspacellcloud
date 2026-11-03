import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.window={CELLCLOUD_CONFIG:{apiBase:''}};
const {inspectUpload,publish}=await import('../src/service.js');

test('ZIP inspection retries only an explicit pre-operation busy response with identical bytes',async()=>{
  const original=globalThis.fetch,file={name:'fixture.zip'};let calls=0;
  try{globalThis.fetch=async(url,options)=>{assert.match(url,/^\/api\/inspect/);assert.equal(options.body,file);return ++calls===1?new Response(JSON.stringify({error:'STORAGE_OPERATION_IN_PROGRESS'}),{status:409}):new Response(JSON.stringify({sizeBytes:100}));};assert.equal((await inspectUpload(file)).sizeBytes,100);assert.equal(calls,2);
    calls=0;globalThis.fetch=async()=>{calls++;throw Error('NETWORK_RESULT_UNKNOWN');};await assert.rejects(()=>inspectUpload(file),error=>error.source==='storage'&&error.cause?.message==='NETWORK_RESULT_UNKNOWN');assert.equal(calls,1);
  }finally{globalThis.fetch=original;}
});
test('upload retries pre-operation 409 but never a timeout or uncertain network error',async()=>{
  const original=globalThis.XMLHttpRequest,file={name:'fixture.zip'};let calls=0,mode='busy';
  class FakeXHR{constructor(){this.upload={};}open(method,url){assert.equal(method,'POST');assert.match(url,/^\/api\/publish/);}setRequestHeader(){}send(body){assert.equal(body,file);calls++;queueMicrotask(()=>{if(mode==='timeout'){this.ontimeout();return;}if(mode==='network'){this.onerror();return;}this.status=calls===1?409:200;this.responseText=JSON.stringify(calls===1?{error:'STORAGE_OPERATION_IN_PROGRESS'}:{id:'stored'});this.onload();});}}
  try{globalThis.XMLHttpRequest=FakeXHR;assert.equal((await publish(file,'MICRO',()=>{})).id,'stored');assert.equal(calls,2);
    for(const next of ['timeout','network']){mode=next;calls=0;await assert.rejects(()=>publish(file,'MICRO',()=>{}));assert.equal(calls,1);}
  }finally{globalThis.XMLHttpRequest=original;}
});
