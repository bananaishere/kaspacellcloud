import fs from 'node:fs/promises';
import path from 'node:path';
import { CELL,K,N,encode,decode } from './codec.mjs';
import { hash,merkle } from './integrity.mjs';
import {manifestEntries} from './manifest-entries.mjs';
import {randomUUID} from 'node:crypto';
export class Storage {
  constructor(cluster,root,{allowDegraded=false}={}){this.cluster=cluster;this.root=root;this.allowDegraded=allowDegraded;this.repairs=new Map();this.repairFile=path.join(path.dirname(root),'storage-repairs.json');this.repairQueue=Promise.resolve();}
  async loadRepairs(){if(this.repairsLoaded)return;let saved=[];try{saved=JSON.parse(await fs.readFile(this.repairFile,'utf8'));}catch(error){if(error.code!=='ENOENT')throw error;}
    if(!Array.isArray(saved)||saved.length>10000||saved.some(entry=>!/^[a-f0-9]{64}$/.test(entry.id)||!Number.isSafeInteger(entry.missingCells)||entry.missingCells<0||!Array.isArray(entry.missingManifestNodes)||entry.missingManifestNodes.some(id=>!Number.isInteger(id)||id<0||id>5)))throw Error('INVALID_STORAGE_REPAIR_QUEUE');
    this.repairs=new Map(saved.map(entry=>[entry.id,entry]));this.repairsLoaded=true;
  }
  repairStatus(){return [...this.repairs.values()].map(entry=>({...entry,missingManifestNodes:[...entry.missingManifestNodes]}));}
  recordRepair(id,missingCells,missingManifestNodes){const task=this.repairQueue.then(async()=>{await this.loadRepairs();const next=new Map(this.repairs);
    if(missingCells||missingManifestNodes.length){if(!next.has(id)&&next.size>=10000)throw Error('STORAGE_REPAIR_QUEUE_LIMIT');next.set(id,{id,missingCells,missingManifestNodes,createdAt:next.get(id)?.createdAt||new Date().toISOString()});}else next.delete(id);
    await fs.mkdir(path.dirname(this.repairFile),{recursive:true});const temp=this.repairFile+'.'+randomUUID()+'.tmp';try{await fs.writeFile(temp,JSON.stringify([...next.values()]),{mode:0o600});await fs.rename(temp,this.repairFile);}catch(error){await fs.unlink(temp).catch(()=>{});throw error;}this.repairs=next;
  });this.repairQueue=task.catch(()=>{});return task;}
  async publish(files,{uploadBytes,author_pubkey,originalArchive,mode}={}){
    let missingCells=0;
    if(this.allowDegraded){if(!this.cluster.get||!this.cluster.getManifest||!this.cluster.putManifest||!this.cluster.status)throw Error('DEGRADED_WRITES_REQUIRE_VERIFIABLE_NODES');await this.loadRepairs();await this.cluster.status();}
    if(uploadBytes!==undefined&&(!Number.isSafeInteger(uploadBytes)||uploadBytes<0))throw Error('INVALID_UPLOAD_BYTES');
    if(author_pubkey!==undefined&&(typeof author_pubkey!=='string'||!/^[a-f0-9]{64}$/.test(author_pubkey)))throw Error('INVALID_MANIFEST_AUTHOR_KEY');
    const entries=[];let archiveEntry;
    if(originalArchive&&(!Buffer.isBuffer(originalArchive.bytes)||typeof originalArchive.name!=='string'||/[\\/\u0000-\u001f]/.test(originalArchive.name)))throw Error('INVALID_ORIGINAL_ARCHIVE');
    const sources=Object.entries(files).sort(([a],[b])=>a.localeCompare(b)).map(([name,bytes])=>({name,bytes}));
    if(originalArchive)sources.push({...originalArchive,archive:true});
    for(const {name,bytes,archive} of sources){
      if(!name||name.startsWith('/')||name.includes('\\')||name.split('/').some(p=>p==='..'||!p))throw Error('INVALID_PATH');
      const stripes=[];
      for(let offset=0;offset<Math.max(1,bytes.length);offset+=CELL*K){
        const part=bytes.subarray(offset,offset+CELL*K),shards=encode(part),digests=shards.map(hash);
        if(!this.allowDegraded)await Promise.all(shards.map((b,i)=>this.cluster.put(i%6,digests[i],b)));
        else{
          const writes=await Promise.allSettled(shards.map((b,i)=>this.cluster.put(i%6,digests[i],b)));
          const reads=await Promise.all(writes.map(async(result,index)=>{if(result.status!=='fulfilled')return null;try{const data=await this.cluster.get(index%6,digests[index]);if(data.length!==CELL||hash(data)!==digests[index])return null;return {index,data};}catch{return null;}}));
          const verified=reads.filter(Boolean);if(verified.length<K)throw Error('WRITE_QUORUM_NOT_REACHED');
          if(!decode(verified,part.length).equals(part))throw Error('WRITE_RECONSTRUCTION_MISMATCH');missingCells+=N-verified.length;
        }
        stripes.push({length:part.length,digests,root:merkle(digests)});
      }
      const entry={name,length:bytes.length,sha256:hash(bytes),stripes};if(archive)archiveEntry=entry;else entries.push(entry);
    }
    const manifest={version:1,cellBytes:CELL,data:K,total:N,files:entries};
    if(archiveEntry)manifest.originalArchive=archiveEntry;
    if(mode==='drive'||mode==='vault')manifest.mode=mode;
    if(author_pubkey!==undefined)manifest.author_pubkey=author_pubkey;
    const contentBytes=entries.reduce((sum,file)=>sum+file.length,0);
    if(uploadBytes>contentBytes)manifest.uploadBytes=uploadBytes;
    const serialized=JSON.stringify(manifest),id=hash(serialized);
    // Strict mode remains the default. Degraded mode journals repair BEFORE ACK.
    if(!this.allowDegraded){if(this.cluster.putManifest)await Promise.all(Array.from({length:6},(_,i)=>this.cluster.putManifest(i,id,Buffer.from(serialized))));await fs.mkdir(this.root,{recursive:true});await fs.writeFile(path.join(this.root,id+'.json'),serialized);return {id,manifest};}
    await fs.mkdir(this.root,{recursive:true});const target=path.join(this.root,id+'.json'),temp=target+'.'+randomUUID()+'.tmp';await fs.writeFile(temp,serialized);await fs.rename(temp,target);
    await this.recordRepair(id,missingCells,[0,1,2,3,4,5]);
    const replicas=await Promise.all(Array.from({length:6},async(_,node)=>{try{await this.cluster.putManifest(node,id,Buffer.from(serialized));const bytes=await this.cluster.getManifest(node,id);return hash(bytes)===id;}catch{return false;}}));
    if(replicas.filter(Boolean).length<2)throw Error('MANIFEST_WRITE_QUORUM_NOT_REACHED');
    for(const file of manifest.files)await this.read(id,file.name);if(manifest.originalArchive)await this.readOriginalArchive(id);
    const missingManifestNodes=replicas.flatMap((ok,node)=>ok?[]:[node]);await this.recordRepair(id,missingCells,missingManifestNodes);
    return {id,manifest,writeStatus:{degraded:missingCells>0||missingManifestNodes.length>0,pendingRepair:missingCells>0||missingManifestNodes.length>0,minimumCellsPerStripe:K,totalCellsPerStripe:N,missingCells,manifestReplicas:replicas.filter(Boolean).length}};
  }
  async manifest(id){
    if(!/^[a-f0-9]{64}$/.test(id))throw Error('INVALID_ID');
    let text;try{text=await fs.readFile(path.join(this.root,id+'.json'),'utf8');}catch(e){if(e.code!=='ENOENT'||!this.cluster.getManifest)throw e;for(let i=0;i<6;i++){try{text=(await this.cluster.getManifest(i,id)).toString();break;}catch{}}if(text===undefined)throw Error('MANIFEST_UNAVAILABLE');await fs.mkdir(this.root,{recursive:true});await fs.writeFile(path.join(this.root,id+'.json'),text);}
    if(hash(text)!==id)throw Error('MANIFEST_TAMPERED');
    const manifest=JSON.parse(text);for(const file of manifestEntries(manifest))for(const stripe of file.stripes)if(merkle(stripe.digests)!==stripe.root)throw Error('MERKLE_MISMATCH');
    return manifest;
  }
  async stripe(stripe){
    const responses=await Promise.all(stripe.digests.map(async(digest,index)=>{try{return {index,data:await this.cluster.get(index%6,digest)};}catch{return null;}}));
    return decode(responses.filter(Boolean),stripe.length);
  }
  async read(id,name){
    const manifest=await this.manifest(id),file=manifest.files.find(f=>f.name===name);if(!file)throw Error('FILE_NOT_FOUND');
    return this.readEntry(file);
  }
  async readOriginalArchive(id){const manifest=await this.manifest(id);if(!manifest.originalArchive)throw Error('FILE_NOT_FOUND');return this.readEntry(manifest.originalArchive);}
  async readEntry(file){
    // Bound network concurrency to one stripe (30 requests), even for large files.
    const chunks=[];for(const stripe of file.stripes)chunks.push(await this.stripe(stripe));
    const bytes=Buffer.concat(chunks);
    if(bytes.length!==file.length||hash(bytes)!==file.sha256)throw Error('FILE_HASH_MISMATCH');return bytes;
  }
  async repair(id,{shouldYield=()=>false}={}){
    const manifest=await this.manifest(id);let repaired=0,missingCells=0;const missingManifestNodes=[];
    for(const file of manifestEntries(manifest))for(const stripe of file.stripes){
      if(shouldYield())return {repaired,missingCells,missingManifestNodes,deferred:true,manifestReplicasRepaired:0};
      const reconstructed=encode(await this.stripe(stripe));
      for(let i=0;i<N;i++){try{await this.cluster.get(i%6,stripe.digests[i]);}catch{if(this.cluster.isOnline(i%6)){try{await this.cluster.put(i%6,stripe.digests[i],reconstructed[i]);if(hash(await this.cluster.get(i%6,stripe.digests[i]))!==stripe.digests[i])throw Error('REPAIR_VERIFICATION_FAILED');repaired++;}catch{missingCells++;}}else missingCells++;}}
    }
    let manifestReplicasRepaired=0;
    if(this.cluster.putManifest)for(let i=0;i<6;i++){if(!this.cluster.isOnline(i)){missingManifestNodes.push(i);continue;}try{await this.cluster.getManifest(i,id);}catch{try{await this.cluster.putManifest(i,id,Buffer.from(JSON.stringify(manifest)));if(hash(await this.cluster.getManifest(i,id))!==id)throw Error('REPAIR_VERIFICATION_FAILED');manifestReplicasRepaired++;}catch{missingManifestNodes.push(i);}}}
    if(this.allowDegraded)await this.recordRepair(id,missingCells,missingManifestNodes);
    return {repaired,manifestReplicasRepaired,missingCells,missingManifestNodes};
  }
}
