import {MANIFEST_LIMIT} from './large-policy.mjs';
import fs from 'node:fs/promises';
import {hash} from './integrity.mjs';
import {boundedBytes} from './transport.mjs';
export class RemoteCluster {
  constructor(nodes){
    if(!Array.isArray(nodes)||nodes.length!==6)throw Error('SIX_STORAGE_NODES_REQUIRED');
    this.nodes=[...nodes].sort((a,b)=>a.id-b.id);this.online=new Set();
    const urls=new Set();
    for(let i=0;i<6;i++){
      const n=this.nodes[i];if(n.id!==i||typeof n.token!=='string'||n.token.length<32)throw Error('INVALID_NODE_ID_OR_TOKEN');
      const u=new URL(n.url);if(u.username||u.password||u.search||u.hash||u.pathname!=='/'||!['http:','https:'].includes(u.protocol))throw Error('INVALID_NODE_URL');
      if(u.protocol!=='https:'&&!['127.0.0.1','localhost','[::1]'].includes(u.hostname))throw Error('REMOTE_NODE_REQUIRES_HTTPS');
      n.url=u.origin;if(urls.has(n.url))throw Error('DUPLICATE_NODE_URL');urls.add(n.url);
    }
  }
  static async fromFile(file){return new RemoteCluster(JSON.parse(await fs.readFile(file,'utf8')));}
  async call(i,route,options={}){const node=this.nodes[i];if(!node)throw Error('INVALID_NODE');return fetch(node.url+'/'+route,{...options,redirect:'error',headers:{Authorization:'Bearer '+node.token},signal:AbortSignal.timeout(10000)});}
  async startAll(){await this.status();}
  async close(){} // The coordinator never owns or terminates independent nodes.
  async start(){throw Error('REMOTE_NODE_MANAGED_BY_OPERATOR');}
  async stop(){throw Error('REMOTE_NODE_MANAGED_BY_OPERATOR');}
  isOnline(i){return this.online.has(i);}
  async status(){return Promise.all(this.nodes.map(async(n,i)=>{try{const health=JSON.parse((await boundedBytes(await this.call(i,'health'),4096)).toString());if(health.id!==i)throw Error('NODE_ID_MISMATCH');this.online.add(i);return {...health,id:i,online:true};}catch(e){this.online.delete(i);return {id:i,online:false,bytes:0,files:0,error:e.message};}}));}
  async get(i,digest){const bytes=await boundedBytes(await this.call(i,digest),131072);if(bytes.length!==131072||hash(bytes)!==digest)throw Error('CORRUPT_SHARD');return bytes;}
  async put(i,digest,bytes){if(!this.isOnline(i))throw Error('NODE_NOT_VERIFIED');await boundedBytes(await this.call(i,digest,{method:'PUT',body:bytes}),1024);}
  async putManifest(i,id,bytes){if(!this.isOnline(i))throw Error('NODE_NOT_VERIFIED');await boundedBytes(await this.call(i,'manifests/'+id,{method:'PUT',body:bytes}),1024);}
  async putRegistry(i,id,chain){if(!this.isOnline(i))throw Error('NODE_NOT_VERIFIED');await boundedBytes(await this.call(i,'registry/'+id,{method:'PUT',body:JSON.stringify(chain)}),1024);}
  async getRegistry(i,id){const r=await this.call(i,'registry/'+id);if(r.status===404){await r.body?.cancel();return null;}return JSON.parse((await boundedBytes(r,4*1024*1024)).toString());}
  async putOwnership(i,id,snapshot){await boundedBytes(await this.call(i,'ownership/'+id,{method:'PUT',body:JSON.stringify(snapshot)}),4096);}
  async getOwnership(i,id){const response=await this.call(i,'ownership/'+id);if(response.status===404){await response.body?.cancel();return null;}return JSON.parse((await boundedBytes(response,8*1024*1024)).toString());}
  async getOwnershipHead(i,id){const response=await this.call(i,'ownership/'+id+'/head');if(response.status===404){await response.body?.cancel();return null;}return JSON.parse((await boundedBytes(response,16384)).toString());}
  async getManifest(i,id){const bytes=await boundedBytes(await this.call(i,'manifests/'+id),MANIFEST_LIMIT);if(hash(bytes)!==id)throw Error('MANIFEST_TAMPERED');return bytes;}
  async listManifests(){const lists=await Promise.all(this.nodes.map(async(_,i)=>{try{const value=JSON.parse((await boundedBytes(await this.call(i,'inventory'),1024*1024)).toString());return Array.isArray(value.ids)?value.ids:[];}catch{return [];}}));return [...new Set(lists.flat())].filter(id=>/^[a-f0-9]{64}$/.test(id));}
}
