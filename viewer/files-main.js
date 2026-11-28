import {WorkerClient} from '../src/peer-client.js';
import {parseFileViewerLink} from './file-policy.js';
import {readPublicFiles} from './file-retrieval.js';
import {prepareBundle} from './resources.js';
import {renderDrive} from './drive.js';
import {initViewerTheme} from './theme.js';

initViewerTheme();
const $=id=>document.getElementById(id);let busy=false,view,loaded,worker,config;
const text=(pt,en)=>config?.language==='pt'?pt:en;
async function targetFactory(length){
 if(length<=64*1024**2){const parts=[];return {write:bytes=>parts.push(bytes),finish:async()=>new Blob(parts),abort:async()=>{parts.length=0;},dispose:async()=>{parts.length=0;}};}
 if(!navigator.storage?.getDirectory)throw Error('VIEWER_NEEDS_BROWSER_DISK_STORAGE');
 const root=await navigator.storage.getDirectory(),name='cellcloud-file-read-'+crypto.randomUUID(),handle=await root.getFileHandle(name,{create:true}),writer=await handle.createWritable();let closed=false;
 return {write:bytes=>writer.write(bytes),finish:async()=>{await writer.close();closed=true;return handle.getFile();},abort:async()=>{if(!closed)await writer.abort().catch(()=>{});await root.removeEntry(name).catch(()=>{});},dispose:()=>root.removeEntry(name).catch(()=>{})};
}
async function open(){
 if(busy)return;
 if(new URLSearchParams(location.search).has('demo')&&['127.0.0.1','localhost'].includes(location.hostname)){
  busy=true;
  try{
   $('state').removeAttribute('data-status');$('error').hidden=true;$('retry').hidden=true;$('drive').hidden=true;$('progress').hidden=true;
   document.documentElement.lang='pt';document.title='Explorador de demonstração · Kaspa CellCloud';
   $('name').textContent='Explorador de demonstração';$('technical-label').textContent='Dados de demonstração';
   const {buildDemoPrepared}=await import('./demo.js');
   const prepared=await buildDemoPrepared('pt');
   $('technical').textContent=JSON.stringify({demo:true,files:prepared.catalog.length,network:'testnet-10'},null,2);
   $('drive').hidden=false;
   view?.dispose();view=await renderDrive({prepared,root:$('drive'),language:'pt',onError:error=>{$('error').hidden=false;$('error').textContent=error.message;}});
   $('state').textContent='Demonstração local · sem pagamentos';$('state').dataset.status='verified';
   document.querySelector('.drive-file-select')?.click();
  }catch(error){$('error').hidden=false;$('error').textContent='Não foi possível abrir a demonstração: '+error.message;$('state').textContent='Demonstração indisponível';}
  finally{busy=false;}
  return;
 }
 busy=true;view?.dispose();await loaded?.dispose();loaded=null;$('state').removeAttribute('data-status');$('error').hidden=true;$('retry').hidden=true;$('drive').hidden=true;$('progress').hidden=false;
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
  $('state').textContent=text('Conteúdo verificado','Content verified');$('state').dataset.status='verified';
  }catch(error){
  const explanations={
   NO_PEERS_AVAILABLE:text('Nenhum nó deste link respondeu. Tenta novamente quando um dos nós voltar a estar ligado.','None of this link’s nodes responded. Retry when one of its nodes is back online.'),
   HEAD_NOT_FOUND:text('Os nós que responderam não têm a versão assinada deste link. Tenta novamente quando o nó que publicou o ficheiro estiver ligado.','The responding nodes do not have the signed version for this link. Retry when the publishing node is online.'),
  };
  $('technical').textContent=JSON.stringify({code:error.message,network:config?.network,rootManifestId:config?.application?.rootManifestId,manifest:config?.id,peers:config?.peers},null,2);
  $('error').hidden=false;$('error').textContent=explanations[error.message]||text('Não foi possível abrir: ','Unable to open: ')+error.message;$('retry').hidden=false;$('retry').textContent=text('Repetir leitura — sem pagamento','Retry retrieval — no payment');$('progress').hidden=true;$('state').textContent=text('Este explorador não pede carteira nem pagamentos.','This explorer does not request a wallet or payments.');}
 finally{busy=false;worker?.close();worker=null;}
}
$('retry').onclick=open;
window.addEventListener('pagehide',()=>{view?.dispose();worker?.close();void loaded?.dispose();});
open();
