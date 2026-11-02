const base=(window.CELLCLOUD_CONFIG?.apiBase||'').replace(/\/$/,'');
let accessToken='';
export const setAccessToken=value=>{accessToken=value;};
export async function inspectUpload(file){
  const response=await fetch(base+'/api/inspect?name='+encodeURIComponent(file.name),{method:'POST',headers:{'Content-Type':'application/octet-stream',...(accessToken?{Authorization:'Bearer '+accessToken}:{})},body:file,signal:AbortSignal.timeout(30000)});
  const data=await response.json();if(!response.ok)throw Error(data.error||'Não foi possível verificar o ZIP.');return data;
}
export async function request(route,body,signal){
  const r=await fetch(base+'/api/'+route,{method:body?'POST':'GET',headers:{...(body?{'Content-Type':'application/json'}:{}),...(accessToken?{Authorization:'Bearer '+accessToken}:{})},body:body?JSON.stringify(body):undefined,signal});
  const data=await r.json().catch(()=>({error:'Serviço de armazenamento indisponível. Configura a ligação ao backend.'}));
  if(!r.ok)throw Object.assign(Error(r.status===409&&data.error==='OPERATION_IN_PROGRESS'?'STORAGE_OPERATION_IN_PROGRESS':data.error||'Falha no serviço'),{status:r.status,source:'storage'});return data;
}
export function publish(file,tier,onProgress,{authorPublicKey}={}){
  return new Promise((resolve,reject)=>{
    const xhr=new XMLHttpRequest();xhr.open('POST',base+'/api/publish?name='+encodeURIComponent(file.name)+'&tier='+encodeURIComponent(tier)+(authorPublicKey?'&author_pubkey='+encodeURIComponent(authorPublicKey):''));
    if(accessToken)xhr.setRequestHeader('Authorization','Bearer '+accessToken);
    xhr.setRequestHeader('Content-Type','application/octet-stream');xhr.timeout=120000;
    xhr.upload.onprogress=e=>{if(e.lengthComputable)onProgress(Math.round(e.loaded/e.total*100));};
    xhr.onerror=()=>reject(Error('Não foi possível contactar o armazenamento.'));
    xhr.ontimeout=()=>reject(Error('O pedido excedeu o tempo limite. Verifica as publicações antes de repetir.'));
    xhr.onload=()=>{let data;try{data=JSON.parse(xhr.responseText);}catch{reject(Error('Resposta inválida do serviço.'));return;}if(xhr.status<200||xhr.status>=300)reject(Error(data.error||'Falha na publicação'));else resolve(data);};
    xhr.send(file);
  });
}
