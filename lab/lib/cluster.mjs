import {MANIFEST_LIMIT} from './large-policy.mjs';
import { fork } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { hash } from './integrity.mjs';
import { boundedBytes } from './transport.mjs';
export class Cluster {
  constructor(root,base=5211){this.root=root;this.base=base;this.children=new Map();}
  directory(i){return path.join(this.root,`node-${i}`);}
  url(i,digest){return `http://127.0.0.1:${this.base+i}/${digest}`;}
  async start(i){
    if(!Number.isInteger(i)||i<0||i>=6)throw Error('INVALID_NODE');
    if(this.children.has(i))return;
    const child=fork(fileURLToPath(new URL('../node.mjs',import.meta.url)),[this.directory(i),String(this.base+i)],{stdio:['ignore','ignore','pipe','ipc'],env:{...process.env,CELLCLOUD_NODE_ID:String(i),CELLCLOUD_NODE_BIND_HOST:'127.0.0.1',CELLCLOUD_NODE_TOKEN:''}});
    this.children.set(i,child);
    child.on('exit',()=>{if(this.children.get(i)===child)this.children.delete(i);});
    try{await new Promise((resolve,reject)=>{const timeout=setTimeout(()=>reject(Error('NODE_START_TIMEOUT')),5000);child.once('message',()=>{clearTimeout(timeout);resolve();});child.once('error',e=>{clearTimeout(timeout);reject(e);});child.once('exit',code=>{clearTimeout(timeout);reject(Error(`NODE_EXIT_${code}`));});});}
    catch(e){child.kill();throw e;}
  }
  async stop(i){const child=this.children.get(i);if(!child)return;await new Promise(resolve=>{child.once('exit',resolve);child.kill();});}
  async startAll(){try{for(let i=0;i<6;i++)await this.start(i);}catch(e){await this.close();throw e;}}
  async close(){await Promise.all([...this.children.keys()].map(i=>this.stop(i)));}
  isOnline(i){return this.children.has(i);}
  async get(i,digest){const r=await fetch(this.url(i,digest),{signal:AbortSignal.timeout(2000)});const b=await boundedBytes(r,131072);if(b.length!==131072||hash(b)!==digest)throw Error('CORRUPT_SHARD');return b;}
  async put(i,digest,bytes){const r=await fetch(this.url(i,digest),{method:'PUT',body:bytes,signal:AbortSignal.timeout(5000)});if(!r.ok)throw Error('STORE_FAILED');}
  async putManifest(i,id,bytes){const r=await fetch(this.url(i,'manifests/'+id),{method:'PUT',body:bytes,signal:AbortSignal.timeout(5000)});if(!r.ok)throw Error('MANIFEST_STORE_FAILED');}
  async putRegistry(i,id,chain){await boundedBytes(await fetch(this.url(i,'registry/'+id),{method:'PUT',body:JSON.stringify(chain),signal:AbortSignal.timeout(10000)}),1024);}
  async getRegistry(i,id){const r=await fetch(this.url(i,'registry/'+id),{signal:AbortSignal.timeout(2000)});if(r.status===404){await r.body?.cancel();return null;}return JSON.parse((await boundedBytes(r,4*1024*1024)).toString());}
  async getManifest(i,id){const b=await boundedBytes(await fetch(this.url(i,'manifests/'+id),{signal:AbortSignal.timeout(2000)}),MANIFEST_LIMIT);if(hash(b)!==id)throw Error('MANIFEST_TAMPERED');return b;}
  async listManifests(){const lists=await Promise.all(Array.from({length:6},async(_,i)=>{try{return JSON.parse((await boundedBytes(await fetch(this.url(i,'inventory'),{signal:AbortSignal.timeout(2000)}),1024*1024)).toString()).ids;}catch{return [];}}));return [...new Set(lists.flat())].filter(id=>/^[a-f0-9]{64}$/.test(id));}
  async status(){return Promise.all(Array.from({length:6},async(_,i)=>{try{const data=JSON.parse((await boundedBytes(await fetch(this.url(i,'health'),{signal:AbortSignal.timeout(2000)}),4096)).toString());if(data.id!==i)throw Error('NODE_ID_MISMATCH');return {...data,id:i,online:true};}catch{return {id:i,online:false,files:0,bytes:0};}}));}
}
