function waitFor(target,event,check,timeoutMs,timeoutCode='VIEWER_SERVICE_WORKER_TIMEOUT'){
 return new Promise((resolve,reject)=>{
  const clean=()=>{clearTimeout(timer);target.removeEventListener(event,changed);};
  const changed=()=>{try{const result=check();if(result){clean();resolve(result);}}catch(error){clean();reject(error);}};
  const timer=setTimeout(()=>{clean();reject(Error(timeoutCode));},timeoutMs);
  target.addEventListener(event,changed);changed();
 });
}
function bounded(promise,timeoutMs){
 let timer;return Promise.race([promise,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('VIEWER_SERVICE_WORKER_TIMEOUT')),timeoutMs);})]).finally(()=>clearTimeout(timer));
}
export async function currentViewerController(serviceWorker,{timeoutMs=10000}={}){
 const registration=await bounded(serviceWorker.register('/viewer-sw.js',{scope:'/',type:'module',updateViaCache:'none'}),timeoutMs);
 // `ready` may already resolve to the PREVIOUS active worker while the current
 // script is still installing. That worker cannot verify a newly added signed
 // operation (such as ROLLBACK). Wait for this update and its controller claim.
 await bounded(registration.update(),timeoutMs);
 const worker=registration.installing||registration.waiting||registration.active;
 if(!worker)throw Error('VIEWER_SERVICE_WORKER_UPDATE_FAILED');
 await waitFor(worker,'statechange',()=>{
  if(worker.state==='redundant')throw Error('VIEWER_SERVICE_WORKER_UPDATE_FAILED');
  return worker.state==='activated';
 },timeoutMs);
 // A force reload can leave an already-activated worker with no controller
 // for this document. Activation will not run again, so explicitly ask the
 // current worker to claim this bootstrap, then still verify exact identity.
 if(serviceWorker.controller!==worker)worker.postMessage({operation:'claimViewerClient'});
 return waitFor(serviceWorker,'controllerchange',()=>serviceWorker.controller===worker&&registration.active===worker?worker:null,Math.min(timeoutMs,2000),'VIEWER_SERVICE_WORKER_CONTROL_TIMEOUT');
}
