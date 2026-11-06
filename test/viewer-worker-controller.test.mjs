import test from 'node:test';
import assert from 'node:assert/strict';
import {currentViewerController} from '../viewer/worker-controller.js';

class Worker extends EventTarget{constructor(state){super();this.state=state;this.messages=[];}change(state){this.state=state;this.dispatchEvent(new Event('statechange'));}postMessage(message){this.messages.push(message);this.onMessage?.(message);}}
class Container extends EventTarget{
 constructor(registration,controller){super();this.registration=registration;this.controller=controller;this.ready=Promise.resolve(registration);this.updates=0;}
 async register(url,options){assert.equal(url,'/viewer-sw.js');assert.equal(options.updateViaCache,'none');return this.registration;}
 claim(worker){this.controller=worker;this.dispatchEvent(new Event('controllerchange'));}
}
test('viewer waits for the installing update and its claim instead of using ready or an old controller that rejects ROLLBACK',async()=>{
 const old=new Worker('activated'),next=new Worker('installing'),registration={active:old,installing:next,waiting:null,update:async()=>{}},sw=new Container(registration,old);let complete=false;
 const result=currentViewerController(sw,{timeoutMs:1000}).then(worker=>{complete=true;return worker;});
 await new Promise(resolve=>setImmediate(resolve));assert.equal(complete,false);next.change('installed');await new Promise(resolve=>setImmediate(resolve));assert.equal(complete,false);
 registration.active=next;registration.installing=null;next.change('activated');await new Promise(resolve=>setImmediate(resolve));assert.equal(complete,false,'activation without controller claim is not sufficient');
 sw.claim(next);assert.equal(await result,next);assert.equal(complete,true);
});
test('viewer supports already current and first-install controllers while checking the actual update result',async()=>{
 const current=new Worker('activated'),registration={active:current,update:async()=>{}},sw=new Container(registration,current);assert.equal(await currentViewerController(sw),current);
 const initial=new Worker('installing'),first={active:null,installing:initial,update:async()=>{}},container=new Container(first,null),result=currentViewerController(container,{timeoutMs:1000});
 await new Promise(resolve=>setImmediate(resolve));first.active=initial;first.installing=null;initial.change('activated');container.claim(initial);assert.equal(await result,initial);
});
test('viewer fails closed when an update becomes redundant, never claims the page, or cannot be fetched',async()=>{
 const worker=new Worker('redundant'),sw=new Container({installing:worker,update:async()=>{}},null);await assert.rejects(()=>currentViewerController(sw),/UPDATE_FAILED/);
 const next=new Worker('activated'),old=new Worker('activated'),stale=new Container({active:next,update:async()=>{}},old);await assert.rejects(()=>currentViewerController(stale,{timeoutMs:15}),/TIMEOUT/);
 const failed=new Container({active:old,update:async()=>{throw Error('UPDATE_FETCH_FAILED');}},old);await assert.rejects(()=>currentViewerController(failed),/UPDATE_FETCH_FAILED/);
});

test('Ctrl+F5 reclaims an unchanged activated worker without waiting for another activation',async()=>{
 const worker=new Worker('activated'),registration={active:worker,installing:null,waiting:null,update:async()=>{}},sw=new Container(registration,null);
 worker.onMessage=message=>{assert.equal(message.operation,'claimViewerClient');sw.claim(worker);};
 for(let reload=0;reload<3;reload++){sw.controller=null;assert.equal(await currentViewerController(sw,{timeoutMs:100}),worker);}
 assert.equal(worker.messages.length,3);assert.equal(worker.state,'activated');
});

test('a claim response cannot substitute a different active controller or hide a redundant update',async()=>{
 const wanted=new Worker('activated'),other=new Worker('activated'),registration={active:wanted,update:async()=>{}},sw=new Container(registration,null);
 wanted.onMessage=()=>sw.claim(other);
 await assert.rejects(()=>currentViewerController(sw,{timeoutMs:15}),/TIMEOUT/);
 assert.deepEqual(wanted.messages,[{operation:'claimViewerClient'}]);
 const redundant=new Worker('redundant'),failed=new Container({active:other,installing:redundant,update:async()=>{}},null);
 await assert.rejects(()=>currentViewerController(failed,{timeoutMs:15}),/UPDATE_FAILED/);assert.equal(redundant.messages.length,0);
});
