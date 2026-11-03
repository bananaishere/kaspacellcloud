import {MANIFEST_LIMIT} from './large-policy.mjs';
import {Worker} from 'node:worker_threads';
import {createHash} from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import {once} from 'node:events';
import {CELL,K} from './codec.mjs';
import {hash} from './integrity.mjs';
export async function publishStreams(storage,sources,{author_pubkey,mode='drive',uploadBytes,onProgress=()=>{}}={}){
 if(storage.allowDegraded)throw Error('STREAMING_REQUIRES_ALL_SIX_NODES');
 if(author_pubkey!==undefined&&!/^[a-f0-9]{64}$/.test(author_pubkey))throw Error('INVALID_MANIFEST_AUTHOR_KEY');
 const worker=new Worker(new URL('./stripe-worker.mjs',import.meta.url)),entries=[];let archiveEntry,processed=0;
 const encode=async part=>{const response=once(worker,'message');worker.postMessage(part);const [result]=await response;if(result.error)throw Error(result.error);await Promise.all(result.shards.map((bytes,i)=>storage.cluster.put(i%6,result.digests[i],Buffer.from(bytes))));return {length:part.length,digests:result.digests,root:result.root};};
 try{
  for(const source of sources){const digest=createHash('sha256'),stripes=[];let pending=Buffer.alloc(CELL*K),used=0,length=0;
   for await(const value of source.stream()){
    const chunk=Buffer.from(value);length+=chunk.length;if(length>source.length)throw Error('SOURCE_LENGTH_MISMATCH');digest.update(chunk);let offset=0;
    while(offset<chunk.length){const count=Math.min(chunk.length-offset,pending.length-used);chunk.copy(pending,used,offset,offset+count);offset+=count;used+=count;if(used===pending.length){stripes.push(await encode(pending));processed+=used;onProgress(processed);pending=Buffer.alloc(CELL*K);used=0;}}
   }
   if(length!==source.length)throw Error('SOURCE_LENGTH_MISMATCH');
   if(used||!length){stripes.push(await encode(pending.subarray(0,used)));processed+=used;onProgress(processed);}
   const entry={name:source.name,length,sha256:digest.digest('hex'),stripes};if(source.archive)archiveEntry=entry;else entries.push(entry);
  }
  entries.sort((a,b)=>a.name.localeCompare(b.name));const manifest={version:1,cellBytes:CELL,data:K,total:30,files:entries};if(archiveEntry)manifest.originalArchive=archiveEntry;if(mode==='drive')manifest.mode='drive';if(author_pubkey!==undefined)manifest.author_pubkey=author_pubkey;
  const contentBytes=entries.reduce((sum,f)=>sum+f.length,0);if(uploadBytes>contentBytes)manifest.uploadBytes=uploadBytes;
  const bytes=Buffer.from(JSON.stringify(manifest)),id=hash(bytes);if(bytes.length>MANIFEST_LIMIT)throw Error('MANIFEST_SIZE_LIMIT');
  // Reconstruct every source using bounded memory before acknowledging publication.
  for(const file of [...entries,...(archiveEntry?[archiveEntry]:[])])for await(const chunk of readEntryStream(storage,file)){};
  if(storage.cluster.putManifest)await Promise.all(Array.from({length:6},(_,node)=>storage.cluster.putManifest(node,id,bytes)));
  await fs.mkdir(storage.root,{recursive:true});await fs.writeFile(path.join(storage.root,id+'.json'),bytes);return {id,manifest};
 }finally{await worker.terminate();}
}
export async function* readEntryStream(storage,file,{start=0,end=file.length-1}={}){
 const digest=createHash('sha256'),full=start===0&&end===file.length-1;let offset=0,length=0;
 for(const stripe of file.stripes){const next=offset+stripe.length;if(next<=start){offset=next;continue;}if(offset>end)break;
  // Fast systematic path: verified data cells suffice; fall back to RS recovery.
  const data=await Promise.all(stripe.digests.slice(0,K).map(async(d,i)=>{try{return await storage.cluster.get(i%6,d);}catch{return null;}}));
  const bytes=data.every(Boolean)?Buffer.concat(data).subarray(0,stripe.length):await storage.stripe(stripe);
  if(full){digest.update(bytes);length+=bytes.length;}
  const selected=bytes.subarray(Math.max(0,start-offset),Math.min(bytes.length,end-offset+1));if(selected.length)yield selected;offset=next;
 }
 if(full&&(length!==file.length||digest.digest('hex')!==file.sha256))throw Error('FILE_HASH_MISMATCH');
}
export async function sendEntryStream(req,res,storage,file,{type='application/octet-stream',name=file.name,attachment=false,headers={}}={}){
 let start=0,end=file.length-1,status=200;
 if(req.headers.range){const match=/^bytes=(\d*)-(\d*)$/.exec(req.headers.range);if(!match||!file.length){res.writeHead(416,{'Content-Range':'bytes */'+file.length}).end();return;}if(!match[1]){if(!match[2])throw Error('INVALID_RANGE');start=Math.max(0,file.length-Number(match[2]));}else{start=Number(match[1]);if(match[2])end=Math.min(end,Number(match[2]));}if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start<0||end<start||start>=file.length){res.writeHead(416,{'Content-Range':'bytes */'+file.length}).end();return;}status=206;}
 res.writeHead(status,{...headers,'Content-Type':type,'Content-Length':Math.max(0,end-start+1),'Accept-Ranges':'bytes','X-CellCloud-Verified':'sha256-cells',...(status===206?{'Content-Range':`bytes ${start}-${end}/${file.length}`} :{}),...(attachment?{'Content-Disposition':"attachment; filename*=UTF-8''"+encodeURIComponent(name.split('/').at(-1)).replace(/['()*]/g,c=>'%'+c.charCodeAt(0).toString(16).toUpperCase())}:{})});
 if(req.method==='HEAD'){res.end();return;}
 try{for await(const bytes of readEntryStream(storage,file,{start,end})){if(res.destroyed)return;if(!res.write(bytes)){await new Promise((resolve,reject)=>{const clean=()=>{res.off('drain',drain);res.off('close',close);res.off('error',fail);},drain=()=>{clean();resolve();},close=()=>{clean();reject(Error('CLIENT_CLOSED'));},fail=error=>{clean();reject(error);};res.once('drain',drain);res.once('close',close);res.once('error',fail);});}}res.end();}catch(error){res.destroy(error);}
}
