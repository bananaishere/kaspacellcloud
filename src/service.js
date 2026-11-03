const base=(window.CELLCLOUD_CONFIG?.apiBase||'').replace(/\/$/,'');
import {UPLOAD_TIMEOUT_MS} from './upload-policy.js';
let accessToken='';
export const setAccessToken=value=>{accessToken=value;};
export async function readVaultBytes(id,signal){const response=await fetch(base+'/api/vault/content?id='+encodeURIComponent(id),{headers:accessToken?{Authorization:'Bearer '+accessToken}:{},signal});if(!response.ok)throw Error('Não foi possível ler o cofre cifrado.');return new Uint8Array(await response.arrayBuffer());}
const storageBusy=(status,data)=>status===409&&['STORAGE_OPERATION_IN_PROGRESS','OPERATION_IN_PROGRESS'].includes(data.error);
const storageWait=attempt=>Math.min(2000,250*2**attempt);
export async function inspectUpload(file){
  const signal=AbortSignal.timeout(120000);
  for(let attempt=0;;attempt++){
    const response=await fetch(base+'/api/inspect?name='+encodeURIComponent(file.name),{method:'POST',headers:{'Content-Type':'application/octet-stream',...(accessToken?{Authorization:'Bearer '+accessToken}:{})},body:file,signal});
    const data=await response.json();if(storageBusy(response.status,data)&&attempt<5){await new Promise(resolve=>setTimeout(resolve,storageWait(attempt)));continue;}
    if(!response.ok)throw Error(data.error||'Não foi possível verificar o ZIP.');return data;
  }
}
export async function request(route,body,signal){
  const r=await fetch(base+'/api/'+route,{method:body?'POST':'GET',headers:{...(body?{'Content-Type':'application/json'}:{}),...(accessToken?{Authorization:'Bearer '+accessToken}:{})},body:body?JSON.stringify(body):undefined,signal});
  const data=await r.json().catch(()=>({error:'Serviço de armazenamento indisponível. Configura a ligação ao backend.'}));
  if(!r.ok)throw Object.assign(Error(r.status===409&&data.error==='OPERATION_IN_PROGRESS'?'STORAGE_OPERATION_IN_PROGRESS':data.error||'Falha no serviço'),{status:r.status,source:'storage'});return data;
}
export function publish(file,tier,onProgress,{authorPublicKey}={}){
  return new Promise((resolve,reject)=>{
    function send(attempt){
    const xhr=new XMLHttpRequest();xhr.open('POST',base+'/api/publish?name='+encodeURIComponent(file.name)+'&tier='+encodeURIComponent(tier)+(authorPublicKey?'&author_pubkey='+encodeURIComponent(authorPublicKey):''));
    if(accessToken)xhr.setRequestHeader('Authorization','Bearer '+accessToken);
    xhr.setRequestHeader('Content-Type','application/octet-stream');xhr.timeout=UPLOAD_TIMEOUT_MS;
    xhr.upload.onprogress=e=>{if(e.lengthComputable)onProgress(Math.round(e.loaded/e.total*100));};
    xhr.onerror=()=>reject(Error('Não foi possível contactar o armazenamento.'));
    xhr.ontimeout=()=>reject(Error('O pedido excedeu o tempo limite. Verifica as publicações antes de repetir.'));
    xhr.onload=()=>{let data;try{data=JSON.parse(xhr.responseText);}catch{reject(Error('Resposta inválida do serviço.'));return;}if(storageBusy(xhr.status,data)&&attempt<5){onProgress(0);setTimeout(()=>send(attempt+1),storageWait(attempt));return;}if(xhr.status<200||xhr.status>=300)reject(Error(data.error||'Falha na publicação'));else resolve(data);};
    xhr.send(file);
    }send(0);
  });
}
