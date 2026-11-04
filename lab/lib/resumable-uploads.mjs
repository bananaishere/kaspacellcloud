import fs from 'node:fs/promises';
import path from 'node:path';
import {randomBytes,createHash} from 'node:crypto';
import {inspectFile} from './stream-archive.mjs';
import {publishStreams} from './stream-storage.mjs';
import {LARGE_UPLOAD_LIMIT,UPLOAD_CHUNK_BYTES} from './large-policy.mjs';
import {recommendedTier,TIER_LIMITS} from './upload-policy.mjs';
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
export class ResumableUploads{
 constructor({root,storage,onComplete}){Object.assign(this,{root:path.resolve(root),storage,onComplete});this.sessions=new Map();this.writes=Promise.resolve();this.job=null;}
 async load(){await fs.mkdir(this.root,{recursive:true});for(const id of await fs.readdir(this.root)){if(!/^[a-f0-9]{48}$/.test(id))continue;try{const item=JSON.parse(await fs.readFile(this.file(id,'state.json'),'utf8'));if(item.id!==id)continue;if(item.state==='PROCESSING')item.state='UPLOADED';this.sessions.set(id,item);}catch{}}
  // Older builds left complete but rejected ZIPs in UPLOADING forever. Inspect
  // metadata only on restart, retain the bytes, and release the active slot on
  // failure. Never publish content or request a payment during recovery.
  for(const item of this.sessions.values())if(['UPLOADING','UPLOADED'].includes(item.state)&&Object.keys(item.chunks||{}).length===Math.max(1,Math.ceil(item.size/UPLOAD_CHUNK_BYTES))){try{await this.inspect(item.id);}catch{}}
 }
 file(id,name){if(!/^[a-f0-9]{48}$/.test(id)||!['state.json','state.tmp','upload.bin'].includes(name))throw Error('INVALID_UPLOAD_SESSION');return path.join(this.root,id,name);}
 async save(item){await fs.mkdir(path.dirname(this.file(item.id,'state.json')),{recursive:true});await fs.writeFile(this.file(item.id,'state.tmp'),JSON.stringify(item),{mode:0o600});await fs.rename(this.file(item.id,'state.tmp'),this.file(item.id,'state.json'));}
 get(id){const item=this.sessions.get(id);if(!item)throw Error('UPLOAD_SESSION_NOT_FOUND');return item;}
 view(item){return {id:item.id,name:item.name,size:item.size,chunkBytes:UPLOAD_CHUNK_BYTES,chunks:item.chunks,state:item.state,processed:item.processed||0,workBytes:item.workBytes||item.size,metadata:item.metadata,result:item.result,error:item.error};}
 async start({name,size,author_pubkey,fingerprint}){
  if(typeof name!=='string'||name.length>240||!name||/[\\/:\u0000-\u001f\u007f]/.test(name)||name==='.'||name==='..'||/\.ccvault$/i.test(name)||!Number.isSafeInteger(size)||size<0||size>LARGE_UPLOAD_LIMIT||!/^[a-f0-9]{64}$/.test(fingerprint)||author_pubkey!==undefined&&!/^[a-f0-9]{64}$/.test(author_pubkey))throw Error('INVALID_UPLOAD_SESSION');
  const existing=[...this.sessions.values()].find(s=>s.fingerprint===fingerprint&&s.name===name&&s.size===size&&s.author_pubkey===author_pubkey);if(existing)return this.view(existing);
  if([...this.sessions.values()].filter(s=>['UPLOADING','UPLOADED','PROCESSING'].includes(s.state)).length>=2)throw Object.assign(Error('TWO_PENDING_UPLOADS_LIMIT'),{pending:[...this.sessions.values()].filter(s=>['UPLOADING','UPLOADED','PROCESSING'].includes(s.state)).map(s=>this.view(s))});
  const disk=await fs.statfs(this.root);if(Number(disk.bavail)*Number(disk.bsize)<size*7+1024**3)throw Error('INSUFFICIENT_LOCAL_DISK_SPACE');
  const item={id:randomBytes(24).toString('hex'),name,size,author_pubkey,fingerprint,chunks:{},state:'UPLOADING',createdAt:Date.now()};await this.save(item);await fs.writeFile(this.file(item.id,'upload.bin'),Buffer.alloc(0),{mode:0o600});this.sessions.set(item.id,item);return this.view(item);
 }
 async chunk(id,index,bytes,digest){
  const item=this.get(id),count=Math.max(1,Math.ceil(item.size/UPLOAD_CHUNK_BYTES)),length=Math.min(UPLOAD_CHUNK_BYTES,Math.max(0,item.size-index*UPLOAD_CHUNK_BYTES));
  if(!Number.isInteger(index)||index<0||index>=count||bytes.length!==length||sha(bytes)!==digest)throw Error('UPLOAD_CHUNK_INTEGRITY_ERROR');
  const old=item.chunks[index];if(old){if(old!==digest)throw Error('UPLOAD_CHUNK_CONFLICT');return this.view(item);}if(item.state!=='UPLOADING')throw Error('UPLOAD_ALREADY_PROCESSING');
  const operation=this.writes.then(async()=>{const handle=await fs.open(this.file(id,'upload.bin'),'r+');try{let offset=0;while(offset<bytes.length){const result=await handle.write(bytes,offset,bytes.length-offset,index*UPLOAD_CHUNK_BYTES+offset);if(!result.bytesWritten)throw Error('UPLOAD_DISK_WRITE_FAILED');offset+=result.bytesWritten;}await handle.sync();}finally{await handle.close();}item.chunks[index]=digest;await this.save(item);});this.writes=operation.catch(()=>{});await operation;return this.view(item);
 }
 completeChunks(item){if(Object.keys(item.chunks).length!==Math.max(1,Math.ceil(item.size/UPLOAD_CHUNK_BYTES)))throw Error('UPLOAD_CHUNKS_MISSING');}
 async inspect(id){const item=this.get(id);this.completeChunks(item);if(item.metadata)return item.metadata;try{const inspected=await inspectFile(this.file(id,'upload.bin'),item.name);item.metadata={sizeBytes:inspected.sizeBytes,mode:inspected.mode,recommendedTier:recommendedTier(inspected.sizeBytes)};item.error=null;await this.save(item);return item.metadata;}catch(error){const failed={...item,state:'FAILED',error:error.message};await this.save(failed);this.sessions.set(id,failed);throw error;}}
 async finish(id,tier){
  const item=this.get(id);if(item.state==='COMPLETE'||item.state==='PROCESSING')return this.view(item);this.completeChunks(item);
  const metadata=await this.inspect(id);if(tier==='UPDATE'||!Object.hasOwn(TIER_LIMITS,tier)||metadata.sizeBytes>TIER_LIMITS[tier])throw Object.assign(Error('PLAN_SIZE_EXCEEDED'),{status:400,metadata});
  if(this.job)throw Object.assign(Error('STORAGE_OPERATION_IN_PROGRESS'),{status:409});
  item.state='PROCESSING';item.error=null;await this.save(item);this.job=id;
  this.process(item).catch(()=>{}).finally(()=>{this.job=null;});return this.view(item);
 }
 async process(item){
  try{
   const inspected=await inspectFile(this.file(item.id,'upload.bin'),item.name);item.workBytes=inspected.sources.reduce((sum,s)=>sum+s.length,0);
   const result=await publishStreams(this.storage,inspected.sources,{author_pubkey:item.author_pubkey,mode:inspected.mode,uploadBytes:inspected.sizeBytes,onProgress:bytes=>{item.processed=bytes;}});
   item.result=await this.onComplete(result,inspected.sizeBytes);item.state='COMPLETE';await this.save(item);await fs.unlink(this.file(item.id,'upload.bin')).catch(()=>{});
  }catch(error){item.state='FAILED';item.error=error.message;await this.save(item);}
 }
 async close(){while(this.job)await new Promise(resolve=>setTimeout(resolve,100));}
}
