import {publishResumable} from './large-upload-client.js';
const base=(window.CELLCLOUD_CONFIG?.apiBase||'').replace(/\/$/,'');
import {UPLOAD_TIMEOUT_MS} from './upload-policy.js';
let accessToken='';
export const setAccessToken=value=>{accessToken=value;};
export function storageConnectionError(cause){return Object.assign(Error('Não foi possível contactar o armazenamento. Atualiza a ligação e consulta o estado antes de repetir a operação.'),{source:'storage',code:'STORAGE_CONNECTION_UNAVAILABLE',cause});}
async function storageFetch(url,options={}){
  if(window.CELLCLOUD_CONFIG?.publicTestnet)throw Error('PUBLIC_TESTNET_USES_COMMUNITY_NODES');
  const safeRead=!options.method||options.method==='GET';
  for(let attempt=0;;attempt++){
    try{
      const timeout=safeRead?AbortSignal.timeout(url.includes('/vault/content?')?UPLOAD_TIMEOUT_MS:15000):null;
      const response=await fetch(url,safeRead?{...options,signal:options.signal?AbortSignal.any([options.signal,timeout]):timeout}:options);
      if(safeRead&&response.status>=502&&attempt<1){await response.body?.cancel();await new Promise(resolve=>setTimeout(resolve,300));continue;}
      return response;
    }catch(error){if(options.signal?.aborted)throw error;if(safeRead&&attempt<1){await new Promise(resolve=>setTimeout(resolve,300));continue;}throw storageConnectionError(error);}
  }
}
export async function readVaultBytes(id,signal){try{const response=await storageFetch(base+'/api/vault/content?id='+encodeURIComponent(id),{headers:accessToken?{Authorization:'Bearer '+accessToken}:{},signal});if(!response.ok)throw Object.assign(Error('Não foi possível ler o cofre cifrado.'),{source:'storage'});return new Uint8Array(await response.arrayBuffer());}catch(error){if(signal?.aborted||error.source)throw error;throw storageConnectionError();}}
const storageBusy=(status,data)=>status===409&&['STORAGE_OPERATION_IN_PROGRESS','OPERATION_IN_PROGRESS'].includes(data.error);
function responseError(status,data,fallback){return Object.assign(Error(storageBusy(status,data)?'O armazenamento está a concluir outra operação. Aguarda um momento e tenta novamente.':data.error||fallback),{status,source:'storage',code:storageBusy(status,data)?'STORAGE_OPERATION_IN_PROGRESS':data.error});}
const storageWait=attempt=>Math.min(2000,250*2**attempt);
export async function inspectUpload(file){
  const signal=AbortSignal.timeout(120000);
  for(let attempt=0;;attempt++){
    const response=await storageFetch(base+'/api/inspect?name='+encodeURIComponent(file.name),{method:'POST',headers:{'Content-Type':'application/octet-stream',...(accessToken?{Authorization:'Bearer '+accessToken}:{})},body:file,signal});
    const data=await response.json();if(storageBusy(response.status,data)&&attempt<5){await new Promise(resolve=>setTimeout(resolve,storageWait(attempt)));continue;}
    if(!response.ok)throw responseError(response.status,data,'Não foi possível verificar o ZIP.');return data;
  }
}
export async function request(route,body,signal){
  const r=await storageFetch(base+'/api/'+route,{method:body?'POST':'GET',headers:{...(body?{'Content-Type':'application/json'}:{}),...(accessToken?{Authorization:'Bearer '+accessToken}:{})},body:body?JSON.stringify(body):undefined,signal});
  if(r.status>=502){await r.body?.cancel();throw storageConnectionError();}
  const data=await r.json().catch(()=>{throw Object.assign(Error('O serviço de armazenamento devolveu uma resposta inválida.'),{source:'storage'});});
  if(!r.ok)throw responseError(r.status,data,'Falha no serviço');return data;
}
export const shouldStreamFile=file=>Number.isSafeInteger(file.size)&&!/\.ccvault$/i.test(file.name)&&(file.size>64*1024**2||/\.zip$/i.test(file.name));
export function publish(file,tier,onProgress,{authorPublicKey,signal}={}){
  if(shouldStreamFile(file))return publishResumable(file,tier,onProgress,{authorPublicKey,signal,request,sendChunk:async(id,index,bytes,digest,signal)=>{const response=await storageFetch(base+'/api/uploads/chunk?id='+id+'&index='+index+'&sha256='+digest,{method:'POST',headers:{'Content-Type':'application/octet-stream',...(accessToken?{Authorization:'Bearer '+accessToken}:{})},body:bytes,signal});const data=await response.json();if(!response.ok)throw responseError(response.status,data,'UPLOAD_CHUNK_FAILED');return data;}});

  return new Promise((resolve,reject)=>{
    function send(attempt){
    const xhr=new XMLHttpRequest();xhr.open('POST',base+'/api/publish?name='+encodeURIComponent(file.name)+'&tier='+encodeURIComponent(tier)+(authorPublicKey?'&author_pubkey='+encodeURIComponent(authorPublicKey):''));
    if(accessToken)xhr.setRequestHeader('Authorization','Bearer '+accessToken);
    xhr.setRequestHeader('Content-Type','application/octet-stream');xhr.timeout=UPLOAD_TIMEOUT_MS;
    xhr.upload.onprogress=e=>{if(e.lengthComputable)onProgress(Math.round(e.loaded/e.total*100));};
    xhr.onerror=()=>reject(Error('Não foi possível contactar o armazenamento.'));
    xhr.ontimeout=()=>reject(Error('O pedido excedeu o tempo limite. Verifica as publicações antes de repetir.'));
    xhr.onload=()=>{let data;try{data=JSON.parse(xhr.responseText);}catch{reject(Error('Resposta inválida do serviço.'));return;}if(storageBusy(xhr.status,data)&&attempt<5){onProgress(0);setTimeout(()=>send(attempt+1),storageWait(attempt));return;}if(xhr.status<200||xhr.status>=300)reject(responseError(xhr.status,data,'Falha na publicação'));else resolve(data);};
    xhr.send(file);
    }send(0);
  });
}
