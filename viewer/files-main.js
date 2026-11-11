import {WorkerClient} from '../src/peer-client.js';
import {parseFileViewerLink} from './file-policy.js';
import {readPublicFiles} from './file-retrieval.js';
import {prepareBundle} from './resources.js';
import {renderDrive} from './drive.js';

const $=id=>document.getElementById(id);let busy=false,view,loaded,worker,config;
const text=(pt,en)=>config?.language==='pt'?pt:en;
async function targetFactory(length){
 if(length<=64*1024**2){const parts=[];return {write:bytes=>parts.push(bytes),finish:async()=>new Blob(parts),abort:async()=>{parts.length=0;},dispose:async()=>{parts.length=0;}};}
 if(!navigator.storage?.getDirectory)throw Error('VIEWER_NEEDS_BROWSER_DISK_STORAGE');
 const root=await navigator.storage.getDirectory(),name='cellcloud-file-read-'+crypto.randomUUID(),handle=await root.getFileHandle(name,{create:true}),writer=await handle.createWritable();let closed=false;
 return {write:bytes=>writer.write(bytes),finish:async()=>{await writer.close();closed=true;return handle.getFile();},abort:async()=>{if(!closed)await writer.abort().catch(()=>{});await root.removeEntry(name).catch(()=>{});},dispose:()=>root.removeEntry(name).catch(()=>{})};
}
async function open(){
 if(busy)return;busy=true;view?.dispose();await loaded?.dispose();loaded=null;$('error').hidden=true;$('retry').hidden=true;$('drive').hidden=true;$('progress').hidden=false;
 try{
  config=parseFileViewerLink(location);document.documentElement.lang=config.language;document.title=config.name+' · CellCloud';$('name').textContent=config.name;$('technical-label').textContent=text('Dados de verificação','Verification details');
  $('state').textContent=text('A reconstruir os ficheiros públicos e verificar os hashes…','Reconstructing public files and verifying hashes…');
  const key=config.application&&'cellcloud-file-head:'+config.network+':'+config.application.rootManifestId+':'+config.application.author;let minimum;
  if(key)try{minimum=JSON.parse(localStorage.getItem(key)||'null');}catch{}
  worker=new WorkerClient('/peer-worker.js');
  loaded=await readPublicFiles(config,{worker,targetFactory,minimum,progress:value=>{$('progress').value=Math.round(value.done/Math.max(1,value.total)*100);$('details').textContent=value.name;}});
  const prepared=await prepareBundle(loaded.record,config.network,loaded.record.id);
  if(loaded.head){$('name').textContent=loaded.head.name;document.title=loaded.head.name+' · CellCloud';}
  if(key&&loaded.head)try{localStorage.setItem(key,JSON.stringify({rootManifestId:loaded.head.rootManifestId,author:loaded.head.author_pubkey,revision:loaded.head.revision,proof:loaded.head.proof}));}catch{}
  $('technical').textContent=JSON.stringify({network:config.network,manifest:loaded.record.id,...(loaded.head?{revision:loaded.head.revision,rootManifestId:loaded.head.rootManifestId}:{}),peers:config.peers},null,2);
  $('drive').hidden=false;$('progress').hidden=true;
  // Always Drive mode here: no Service Worker registration, HTML navigation,
  // iframe, eval or execution of resources from a publication on the wallet origin.
  view=await renderDrive({prepared,root:$('drive'),language:config.language,onError:error=>{$('error').hidden=false;$('error').textContent=error.message;}});
  $('state').textContent=prepared.web?text('Explorador verificado. Este endereço não executa código de apps; podes descarregar os ficheiros.','Verified explorer. This address does not execute app code; you can download the files.'):text('Conteúdo verificado. Podes pré-visualizar ou descarregar o original.','Content verified. Preview or download the original.');
 }catch(error){$('error').hidden=false;$('error').textContent=text('Não foi possível abrir: ','Unable to open: ')+error.message;$('retry').hidden=false;$('retry').textContent=text('Repetir leitura — sem pagamento','Retry retrieval — no payment');$('progress').hidden=true;$('state').textContent=text('Este explorador não pede carteira nem pagamentos.','This explorer does not request a wallet or payments.');}
 finally{busy=false;worker?.close();worker=null;}
}
$('retry').onclick=open;
window.addEventListener('pagehide',()=>{view?.dispose();worker?.close();void loaded?.dispose();});
open();
