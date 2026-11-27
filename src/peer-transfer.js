import {sha256} from '@noble/hashes/sha2.js';
import {bytesToHex} from '@noble/hashes/utils.js';
import {validateManifest} from '../protocol/manifest.js';
import {K,N} from '../protocol/codec.js';

export async function checkBrowserCodec(worker){
 const source=new TextEncoder().encode('CellCloud browser codec check\n'.repeat(6000)),file=new File([source],'browser-check.txt');
 const publication=await worker.call('analyse',{files:[file]}),entry=publication.manifest.files[0];validateManifest(publication.manifest,publication.id);
 const cells=await worker.call('encode',{file,entry:{name:entry.name,length:entry.length,stripe:entry.stripes[0]},index:0});
 const recovered=await worker.call('decode',{stripe:entry.stripes[0],available:cells.slice(20).map(cell=>({index:cell.shard,data:cell.bytes}))});
 if(bytesToHex(sha256(recovered))!==bytesToHex(sha256(source)))throw Error('BROWSER_CODEC_CHECK_FAILED');
 return {bytes:source.length,parityRecovery:true};
}

export async function transferFile({peer,placements=[],worker,file,publication,name,address,update,progress=()=>{}}){
 validateManifest(publication.manifest,publication.id);
 const targets=placements.length?placements:[peer];
 const placement=placements.map(target=>target.nodeId);
 const options={id:publication.id,manifestText:JSON.stringify(publication.manifest),address,name,...(update?{update}:{}),...(placement.length?{placement}:{})};
 const opened=await peer.request('open',options);
 if(opened.state!=='STAGED')return opened;
 if(placement.length){
  if(opened.placement?.join(',')!==placement.join(','))throw Error('CELL_PLACEMENT_CHANGED');
  for(const target of targets.slice(1)){
   const staged=await target.request('open',options);
   if(staged.state!=='STAGED'||staged.placement?.join(',')!==placement.join(','))throw Error('CELL_PLACEMENT_CHANGED');
  }
 }
 if(publication.manifest.files.length!==1||file.name!==publication.manifest.files[0].name)throw Error('FILE_SELECTION_CHANGED');
 const entry=publication.manifest.files[0];let done=0,total=entry.stripes.length*N;
 for(let stripe=0;stripe<entry.stripes.length;stripe++){
  const cells=await worker.call('encode',{file,entry:{name:entry.name,length:entry.length,stripe:entry.stripes[stripe]},index:stripe});
  for(const cell of cells){
   await targets[cell.shard%targets.length].request('put',{id:publication.id,file:0,stripe,shard:cell.shard,proof:cell.proof},cell.bytes);
   done++;progress({phase:'transfer',done,total});
  }
 }
 return opened;
}
export async function retrieveFile({peers,worker,id,fileIndex=0,write,progress=()=>{},onManifest,signal}){
 let publication,lastError;
 for(const peer of peers){try{publication=await peer.request('manifest',{manifestId:id});validateManifest(publication.manifest,id);break;}catch(error){lastError=error;}}
 if(!publication)throw lastError||Error('NO_PEERS_AVAILABLE');
 signal?.throwIfAborted();
 onManifest?.(publication.manifest);
 const {entries}=validateManifest(publication.manifest,id),entry=entries[fileIndex];if(!entry)throw Error('FILE_NOT_FOUND');
 const digest=sha256.create();let done=0;
 for(let stripe=0;stripe<entry.stripes.length;stripe++){
  signal?.throwIfAborted();
  const available=[];
  for(let shard=0;shard<N&&available.length<K;shard++){
   for(const peer of peers){try{const data=await peer.request('get',{id,file:fileIndex,stripe,shard});if(bytesToHex(sha256(data))!==entry.stripes[stripe].digests[shard])throw Error('CELL_HASH_MISMATCH');available.push({index:shard,data});break;}catch(error){lastError=error;}}
  }
  if(available.length<K)throw lastError||Error('INSUFFICIENT_SHARDS');
  const bytes=await worker.call('decode',{stripe:entry.stripes[stripe],available});digest.update(bytes);await write(bytes);done+=bytes.length;progress({phase:'retrieve',done,total:entry.length});
 }
 if(bytesToHex(digest.digest())!==entry.sha256)throw Error('RECONSTRUCTED_FILE_HASH_MISMATCH');
 return {name:entry.name,bytes:entry.length,sha256:entry.sha256};
}
