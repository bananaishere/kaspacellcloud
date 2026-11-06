import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {fileURLToPath} from 'node:url';
import {build} from 'esbuild';

test('active viewer worker claims only its own bootstrap client, never uploaded pages or another origin',async()=>{
 const {outputFiles}=await build({entryPoints:[fileURLToPath(new URL('../viewer/service-worker.js',import.meta.url))],bundle:true,write:false,format:'iife',platform:'browser'});
 const origin='http://tn10-a-'+ 'ab'.repeat(16)+'.viewer.localhost:5193',listeners=new Map();let sourceUrl,claims=0;
 const self={location:new URL(origin+'/viewer-sw.js'),addEventListener:(name,handler)=>listeners.set(name,handler),clients:{get:async()=>sourceUrl?{url:sourceUrl}:null,claim:async()=>{claims++;}}};
 vm.runInNewContext(outputFiles[0].text,{self,URL,TextEncoder,TextDecoder,Headers,Response,Blob,console});
 async function send(url,operation='claimViewerClient'){
  sourceUrl=url;let task,reply;listeners.get('message')({source:{id:'test-client'},data:{operation},ports:[{postMessage:value=>reply=value}],waitUntil:promise=>task=promise});await task;return reply;
 }
 assert.equal((await send(origin+'/_viewer/#saved')).ok,true);assert.equal(claims,1);
 for(const url of [origin+'/',origin+'/dashboard',origin+'/_viewer-evil/','https://wallet.example/_viewer/',null]){assert.equal((await send(url)).ok,false);assert.equal(claims,1);}
 assert.equal(await send(origin+'/_viewer/','unknown-operation'),undefined);assert.equal(claims,1);
});
