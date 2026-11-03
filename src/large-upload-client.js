export async function publishResumable(file,tier,onProgress,{authorPublicKey,signal,request,sendChunk}){
 const worker=new Worker('/upload-worker.js',{type:'module'});let counter=0,pending;
 const abort=()=>{pending?.reject(signal.reason||new DOMException('Upload paused','AbortError'));worker.terminate();};signal?.addEventListener('abort',abort,{once:true});
 const read=(start,end)=>new Promise((resolve,reject)=>{if(signal?.aborted){reject(signal.reason);return;}const id=++counter;pending={id,resolve,reject};worker.postMessage({id,file,start,end});});
 worker.onmessage=event=>{const data=event.data;if(data.id!==pending?.id)return;data.error?pending.reject(Error(data.error)):pending.resolve(data);pending=null;};worker.onerror=()=>pending?.reject(Error('UPLOAD_WORKER_FAILED'));
 try{
  const first=await read(0,Math.min(file.size,1048576)),last=await read(Math.max(0,file.size-1048576),file.size);
  const identity=JSON.stringify({name:file.name,size:file.size,lastModified:file.lastModified,first:first.sha256,last:last.sha256}),fingerprint=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(identity))),n=>n.toString(16).padStart(2,'0')).join('');
  const session=await request('uploads/start',{name:file.name,size:file.size,fingerprint,author_pubkey:authorPublicKey},signal),count=Math.max(1,Math.ceil(file.size/session.chunkBytes));
  for(let index=0;index<count;index++){
   const chunk=await read(index*session.chunkBytes,Math.min(file.size,(index+1)*session.chunkBytes)),previous=session.chunks[index];
   if(previous&&previous!==chunk.sha256)throw Error('O ficheiro mudou. Seleciona o original para retomar.');
   if(!previous)await sendChunk(session.id,index,chunk.buffer,chunk.sha256,signal);
   onProgress(Math.min(85,Math.round((index+1)/count*85)));
  }
  const metadata=await request('uploads/inspect',{id:session.id},signal);
  if(metadata.recommendedTier!==tier)throw Object.assign(Error('O conteúdo do ZIP alterou o escalão. Revê o novo preço e continua; o envio por blocos fica guardado.'),{metadata});
  let state=await request('uploads/finish',{id:session.id,tier},signal);
  while(state.state==='PROCESSING'||state.state==='UPLOADED'){
   await new Promise((resolve,reject)=>{const abort=()=>{clearTimeout(timer);reject(signal.reason||new DOMException('Paused','AbortError'));};const timer=setTimeout(()=>{signal?.removeEventListener('abort',abort);resolve();},1500);signal?.addEventListener('abort',abort,{once:true});});
   state=await request('uploads/status?id='+session.id,null,signal);onProgress(85+Math.min(14,Math.round((state.processed||0)/Math.max(1,state.workBytes)*14)));
  }
  if(state.state!=='COMPLETE'||!state.result?.verified)throw Error(state.error||'LARGE_UPLOAD_NOT_VERIFIED');onProgress(100);return state.result;
 }finally{signal?.removeEventListener('abort',abort);worker.terminate();}
}
