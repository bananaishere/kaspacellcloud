import {PeerClient,WorkerClient} from '../src/peer-client.js';
import {retrieveFile} from '../src/peer-transfer.js';
import {validateManifest} from '../protocol/manifest.js';
import {parseViewerLink,verifyViewerOrigin,recoverViewerBootstrap,viewerControlRetry} from './policy.js';
import {saveBundle,bundleKey,readBundle,activeBundle} from './cache.js';
import {prepareBundle} from './resources.js';
import {chooseResolvedHead} from './heads.js';
import {currentViewerController} from './worker-controller.js';

const $=id=>document.getElementById(id),clients=[];let worker,busy=false,config,prepared;
const text=(pt,en)=>config?.language==='pt'?pt:en;
const progress=value=>{$('progress').value=Math.round(value.done/Math.max(1,value.total)*100);};
const status=(pt,en)=>$('state').textContent=text(pt,en);
async function storageTarget(length){
 if(length<=64*1024**2){const parts=[];return {write:bytes=>parts.push(bytes),finish:async()=>new Blob(parts),abort:async()=>{parts.length=0;},dispose:async()=>{parts.length=0;}};}
 if(!navigator.storage?.getDirectory)throw Error('VIEWER_NEEDS_BROWSER_DISK_STORAGE');
 const root=await navigator.storage.getDirectory(),name='cellcloud-retrieval-'+crypto.randomUUID(),handle=await root.getFileHandle(name,{create:true}),writable=await handle.createWritable();let closed=false;
 return {write:bytes=>writable.write(bytes),finish:async()=>{await writable.close();closed=true;return handle.getFile();},abort:async()=>{if(!closed)await writable.abort().catch(()=>{});await root.removeEntry(name).catch(()=>{});},dispose:()=>root.removeEntry(name).catch(()=>{})};
}
async function serviceWorkerReady(){
 if(!('serviceWorker' in navigator)||!isSecureContext)throw Error('VIEWER_REQUIRES_SECURE_CONTEXT');
 return currentViewerController(navigator.serviceWorker);
}
function download(bytes,name){const url=URL.createObjectURL(new Blob([bytes],{type:'application/octet-stream'})),link=document.createElement('a');link.href=url;link.download=name.split('/').at(-1);link.click();setTimeout(()=>URL.revokeObjectURL(url),30000);}
async function showDrive(){
 $('progress').hidden=true;$('drive').hidden=false;$('drive-title').textContent=text('Ficheiros','Files');$('drive-note').textContent=prepared.archiveError?text('ZIP original verificado. A listagem ou abertura como site não está disponível para este arquivo; podes descarregar o original. Motivo: ','Original ZIP verified. Listing or website rendering is unavailable for this archive; download the original instead. Reason: ')+prepared.archiveError:text('Este arquivo não contém index.html na raiz. Podes descarregar os ficheiros ou o ZIP original.','This archive has no root index.html. Download its files or the original ZIP.');$('files').replaceChildren();
 for(const entry of prepared.catalog){const row=document.createElement('div'),label=document.createElement('span'),button=document.createElement('button');label.textContent=entry.name+' · '+entry.length.toLocaleString()+' bytes';button.textContent=text('Descarregar','Download');button.type='button';button.onclick=async()=>{button.disabled=true;try{if(!prepared.zip&&prepared.files.has(entry.index)){download(prepared.files.get(entry.index),entry.name);return;}const {serveResource}=await import('./resources.js');const response=await serveResource(prepared,entry.name.split('/').map(encodeURIComponent).join('/'),{method:'GET',mode:'same-origin',headers:new Headers()});if(!response.ok)throw Error('VIEWER_RESOURCE_FAILED');download(new Uint8Array(await response.arrayBuffer()),entry.name);}catch(error){$('error').hidden=false;$('error').textContent=error.message;}finally{button.disabled=false;}};row.append(label,button);$('files').append(row);}
 if(prepared.archive){$('original').hidden=false;$('original').textContent=text('Descarregar ficheiro ZIP original','Download original ZIP');$('original').onclick=()=>download(prepared.archive,prepared.record.manifest.files[0].name);}
 status('Arquivo verificado. Escolhe o que queres descarregar.','Archive verified. Choose what to download.');
}
async function open(){
 if(busy)return;busy=true;$('retry').hidden=true;$('error').hidden=true;$('drive').hidden=true;$('progress').hidden=false;
 const entryUrl=new URL(location.href),controlRetried=entryUrl.pathname==='/_viewer/'&&entryUrl.searchParams.get('__cellcloud_sw_retry')==='1';
 for(const client of clients)client.close();clients.length=0;
 try{
  if(controlRetried){entryUrl.searchParams.delete('__cellcloud_sw_retry');history.replaceState(null,'',entryUrl.href);}
  if(location.pathname!=='/_viewer/'||!location.hash)history.replaceState(null,'',recoverViewerBootstrap(location,await activeBundle()));
  config=parseViewerLink(location);verifyViewerOrigin(location.hostname,config.network,config.application?.rootManifestId||config.id,Boolean(config.application));document.documentElement.lang=config.language;document.title=config.name+' · CellCloud';$('name').textContent=config.name;$('technical-label').textContent=text('Dados de verificação','Verification details');
  status('A verificar identidade e manifesto nos peers…','Checking peer identity and manifest…');let publication,lastError,headResult;
  const resolutions=[],minimum=config.application?(await activeBundle())?.application:null;
  await Promise.allSettled(config.peers.map(async descriptor=>{const peer=new PeerClient({url:descriptor.url,pin:descriptor.nodeId,network:config.network,secureContext:location.protocol==='https:',timeoutMs:10000});try{await peer.connect();if(config.application){resolutions.push(await peer.request('resolve',{rootManifestId:config.application.rootManifestId}));}else{const result=await peer.request('manifest',{manifestId:config.id});validateManifest(result.manifest,config.id);if(result.manifest.mode==='vault')throw Error('PRIVATE_CONTENT_NOT_ALLOWED_IN_PUBLIC_VIEWER');publication||=result;}clients.push(peer);}catch(error){peer.close();lastError=error;}}));
  if(config.application){const selected=chooseResolvedHead(resolutions,config.application,{minimum});publication=selected.result.publication;headResult=selected.result;config.id=selected.head.manifestId;config.name=selected.head.name;document.title=config.name+' · CellCloud';$('name').textContent=config.name;}
  $('technical').textContent=JSON.stringify({network:config.network,manifest:config.id,...(headResult?{revision:headResult.records.length,rootManifestId:config.application.rootManifestId}:{}),peers:config.peers},null,2);
  if(!publication)throw lastError||Error('NO_PEERS_AVAILABLE');
  worker=new WorkerClient('/_viewer/peer-worker.js');
  let record=await readBundle(config.network,config.id);const cached=Boolean(record);
  if(!record){const files=[],targets=[];try{
   for(let index=0;index<publication.manifest.files.length;index++){
    const entry=publication.manifest.files[index];status('A reconstruir e verificar: '+entry.name,'Reconstructing and verifying: '+entry.name);
    const target=await storageTarget(entry.length);targets.push(target);
    try{await retrieveFile({peers:clients,worker,id:config.id,fileIndex:index,write:target.write,progress});files.push({index,blob:await target.finish()});}catch(error){await target.abort();throw error;}
   }
   record={version:1,key:bundleKey(config.network,config.id),id:config.id,network:config.network,manifest:publication.manifest,files,bootstrap:location.href};
   status('A guardar conteúdo público verificado neste browser…','Caching verified public content in this browser…');
   if(headResult){record.application={records:headResult.records};record.bootstrap=location.href;}
   await saveBundle(record);
  }finally{for(const target of targets)await target.dispose();}}
  if(cached){record={...record,...(headResult?{application:{records:headResult.records}}:{}),bootstrap:location.href};await saveBundle(record);}
  status('A validar os recursos do site…','Validating website resources…');prepared=await prepareBundle(record,config.network,config.id);
  if(prepared.web){const controller=await serviceWorkerReady();
   if(headResult)await new Promise((resolve,reject)=>{const channel=new MessageChannel(),timer=setTimeout(()=>{channel.port1.close();reject(Error('VIEWER_NAVIGATION_TIMEOUT'));},10000);channel.port1.onmessage=event=>{clearTimeout(timer);channel.port1.close();event.data?.ok?resolve():reject(Error(event.data?.error||'VIEWER_NAVIGATION_REJECTED'));};controller.postMessage({operation:'openVerifiedHead',id:config.id,path:config.path},[channel.port2]);});
   status('Site verificado. A abrir…','Website verified. Opening…');location.replace(config.path);}
  else await showDrive();
 }catch(error){
  // Some browsers keep a force-reloaded document outside SW control even
  // after claim(). A single ordinary navigation clears that bypass mode.
  // Never loop, unregister the worker, clear caches or weaken verification.
  if(error.message==='VIEWER_SERVICE_WORKER_CONTROL_TIMEOUT'&&!controlRetried){status('A recuperar o controlo do visualizador…','Recovering viewer control…');location.replace(viewerControlRetry(location,false));return;}
  $('error').hidden=false;$('error').textContent=error.message==='VIEWER_ORIGINAL_LINK_REQUIRED'?text('Abre primeiro o link P2P completo, copiado da app, neste navegador. Não é necessário repetir upload ou pagamento.','First open the full P2P link copied from the app in this browser. No new upload or payment is needed.'):text('Não foi possível abrir o conteúdo: ','Unable to open content: ')+(error.message||String(error));$('retry').hidden=false;$('retry').textContent=text('Repetir leitura existente','Retry existing retrieval');$('progress').hidden=true;status('Nenhum pagamento ou pedido à carteira é feito pelo visualizador.','The viewer does not make payments or wallet requests.');}
 finally{busy=false;worker?.close();worker=null;for(const client of clients)client.close();clients.length=0;}
}
$('retry').onclick=open;
window.addEventListener('pagehide',()=>{worker?.close();for(const client of clients)client.close();});
open();
