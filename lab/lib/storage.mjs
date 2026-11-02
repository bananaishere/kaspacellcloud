import fs from 'node:fs/promises';
import path from 'node:path';
import { CELL,K,N,encode,decode } from './codec.mjs';
import { hash,merkle } from './integrity.mjs';
import {manifestEntries} from './manifest-entries.mjs';
export class Storage {
  constructor(cluster,root){this.cluster=cluster;this.root=root;}
  async publish(files,{uploadBytes,author_pubkey,originalArchive,mode}={}){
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
        await Promise.all(shards.map((b,i)=>this.cluster.put(i%6,digests[i],b)));
        stripes.push({length:part.length,digests,root:merkle(digests)});
      }
      const entry={name,length:bytes.length,sha256:hash(bytes),stripes};if(archive)archiveEntry=entry;else entries.push(entry);
    }
    const manifest={version:1,cellBytes:CELL,data:K,total:N,files:entries};
    if(archiveEntry)manifest.originalArchive=archiveEntry;
    if(mode==='drive')manifest.mode='drive';
    if(author_pubkey!==undefined)manifest.author_pubkey=author_pubkey;
    const contentBytes=entries.reduce((sum,file)=>sum+file.length,0);
    if(uploadBytes>contentBytes)manifest.uploadBytes=uploadBytes;
    const serialized=JSON.stringify(manifest),id=hash(serialized);
    // Acknowledgement requires manifest replicas as well as all data shards.
    if(this.cluster.putManifest)await Promise.all(Array.from({length:6},(_,i)=>this.cluster.putManifest(i,id,Buffer.from(serialized))));
    await fs.mkdir(this.root,{recursive:true});await fs.writeFile(path.join(this.root,id+'.json'),serialized);
    return {id,manifest};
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
  async repair(id){
    const manifest=await this.manifest(id);let repaired=0;
    for(const file of manifestEntries(manifest))for(const stripe of file.stripes){
      const reconstructed=encode(await this.stripe(stripe));
      for(let i=0;i<N;i++){try{await this.cluster.get(i%6,stripe.digests[i]);}catch{if(this.cluster.isOnline(i%6)){await this.cluster.put(i%6,stripe.digests[i],reconstructed[i]);repaired++;}}}
    }
    let manifestReplicasRepaired=0;
    if(this.cluster.putManifest)for(let i=0;i<6;i++)if(this.cluster.isOnline(i)){try{await this.cluster.getManifest(i,id);}catch{await this.cluster.putManifest(i,id,Buffer.from(JSON.stringify(manifest)));manifestReplicasRepaired++;}}
    return {repaired,manifestReplicasRepaired};
  }
}
