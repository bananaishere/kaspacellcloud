import test from 'node:test';
import assert from 'node:assert/strict';
import {currentViewerController} from '../viewer/worker-controller.js';

class Worker extends EventTarget{constructor(state){super();this.state=state;}change(state){this.state=state;this.dispatchEvent(new Event('statechange'));}}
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
