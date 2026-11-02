import fs from 'node:fs/promises';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {OwnershipRegistry} from './ownership.mjs';
import {hash} from './integrity.mjs';

export const OWNERSHIP_SYNC_LIMIT=8*1024*1024;
export const sameRecord=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
export function ownershipHead(snapshot){return {version:1,instanceId:snapshot.instanceId,domain:snapshot.domain,records:snapshot.records.length,digest:hash(JSON.stringify(snapshot)),last:snapshot.records.at(-1)||null};}
export async function reconcileOwnershipContent({storage,cluster,previous,snapshot}){
  const ids=[...new Set(snapshot.records.slice(previous.records.length).map(record=>record.body.manifestId))];let repaired=0,manifests=0;
  await cluster.status();
  for(const id of ids){const manifest=await storage.manifest(id);for(const file of manifest.files)await storage.read(id,file.name);if(manifest.originalArchive)await storage.readOriginalArchive(id);const result=await storage.repair(id);repaired+=result.repaired;manifests+=result.manifestReplicasRepaired;}
  const results=await Promise.allSettled(Array.from({length:6},(_,node)=>cluster.putOwnership(node,snapshot.instanceId,snapshot)));
  const acknowledged=results.filter(result=>result.status==='fulfilled').length;
  console.log('Ownership reconciliation records='+snapshot.records.length+' cellsRepaired='+repaired+' manifestsRepaired='+manifests+' peers='+acknowledged+'/6');
  return {repaired,manifests,acknowledged};
}
export function extendsOwnership(previous,next){
  if(previous.domain!==next.domain||previous.instanceId!==next.instanceId)throw Error('OWNERSHIP_NAMESPACE_MISMATCH');
  const common=Math.min(previous.records.length,next.records.length);
  if(previous.records.slice(0,common).some((record,index)=>!sameRecord(record,next.records[index])))throw Error('OWNERSHIP_STATE_FORK');
  return next.records.length>=previous.records.length;
}
export async function verifyOwnershipState(snapshot,storage){
  if(snapshot?.version!==1||typeof snapshot.instanceId!=='string'||!Array.isArray(snapshot.records)||snapshot.records.length>1000)throw Error('INVALID_OWNERSHIP_SNAPSHOT');
  const book=new OwnershipRegistry({storage,domain:snapshot.domain,ownedAliases:true});book.instanceId=snapshot.instanceId;
  const roots=new Map(),nonces=new Set();for(const record of snapshot.records)await book.verifyRecord(record,roots,nonces);
  book.records=snapshot.records;book.roots=roots;book.nonces=nonces;return book;
}
export async function saveOwnershipState(file,snapshot){
  await fs.mkdir(path.dirname(file),{recursive:true});const temp=file+'.'+randomUUID()+'.tmp';
  try{await fs.writeFile(temp,JSON.stringify(snapshot),{mode:0o600});await fs.rename(temp,file);}catch(error){await fs.unlink(temp).catch(()=>{});throw error;}
}
export class OwnershipPropagation {
  constructor({ownership,cluster,intervalMs=5000}){Object.assign(this,{ownership,cluster,intervalMs});this.last={acknowledged:0,total:6,pending:true};}
  snapshot(){return {version:1,domain:this.ownership.domain,instanceId:this.ownership.instanceId,records:structuredClone(this.ownership.records)};}
  async push(){
    if(this.running){await this.running;if(this.last.records<this.ownership.records.length)return this.push();return this.last;}
    this.running=(async()=>{const snapshot=this.snapshot(),results=await Promise.allSettled(Array.from({length:6},(_,id)=>this.cluster.putOwnership(id,snapshot.instanceId,snapshot)));const acknowledged=results.filter(result=>result.status==='fulfilled').length;const next={acknowledged,total:6,pending:acknowledged!==6,records:snapshot.records.length};if(next.records!==this.last.records||next.acknowledged!==this.last.acknowledged)console.log('Ownership propagation records='+next.records+' verifiedPeers='+acknowledged+'/6 pending='+next.pending);return this.last=next;})();
    try{return await this.running;}finally{this.running=null;}
  }
  start(){if(this.active)return;this.active=true;const tick=async()=>{try{await this.push();}catch{}if(this.active){this.timer=setTimeout(tick,this.intervalMs);this.timer.unref?.();}};this.timer=setTimeout(tick,0);this.timer.unref?.();}
  async stop(){this.active=false;clearTimeout(this.timer);await this.running?.catch(()=>{});}
}
// Every consumer verifies proofs itself; length only orders compatible chains.
// An original-author fork is rejected, never resolved by timestamps.
export class OwnershipReplica {
  constructor({cluster,storage,file,bootstrap,reconcile}){Object.assign(this,{cluster,storage,file,bootstrap,reconcile});this.queue=Promise.resolve();}
  async load(){
    try{await fs.access(this.file+'.conflict.json');throw Error('OWNERSHIP_STATE_FORK');}catch(error){if(error.code!=='ENOENT')throw error;}
    let snapshot;try{snapshot=JSON.parse(await fs.readFile(this.file,'utf8'));}catch(error){if(error.code!=='ENOENT')throw error;snapshot=this.bootstrap;}
    if(!extendsOwnership(this.bootstrap,snapshot))throw Error('OWNERSHIP_STATE_ROLLBACK');
    this.book=await verifyOwnershipState(snapshot,this.storage);this.snapshot=snapshot;
  }
  refresh(){const next=this.queue.then(()=>this.refreshOne());this.queue=next.catch(()=>{});return next;}
  async refreshOne(){
    if(this.conflict)throw Error('OWNERSHIP_STATE_FORK');
    const results=await Promise.allSettled(Array.from({length:6},async(_,id)=>{
      if(this.cluster.getOwnershipHead){const head=await this.cluster.getOwnershipHead(id,this.bootstrap.instanceId);if(!head)return null;
        // Headers are transfer hints, never sufficient proof for adopting state.
        if(head.instanceId!==this.bootstrap.instanceId||head.domain!==this.bootstrap.domain)throw Error('OWNERSHIP_NAMESPACE_MISMATCH');
        if(head.digest===ownershipHead(this.snapshot).digest)return this.snapshot;
      }
      return this.cluster.getOwnership(id,this.bootstrap.instanceId);
    }));
    let candidate=this.snapshot,book=this.book,valid=0;
    for(const result of results){if(result.status!=='fulfilled'||!result.value)continue;
      const incoming=result.value;
      // Bad signatures cannot invalidate an already verified local index.
      let checked;try{checked=await verifyOwnershipState(incoming,this.storage);}catch{continue;}
      valid++;try{if(extendsOwnership(candidate,incoming)){candidate=incoming;book=checked;}}catch(error){this.conflict=true;await saveOwnershipState(this.file+'.conflict.json',{error:error.message,previous:candidate,incoming});throw error;}
    }
    if(candidate.records.length>this.snapshot.records.length){
      const reconciliation=this.reconcile?await this.reconcile({previous:this.snapshot,snapshot:candidate}):null;
      await saveOwnershipState(this.file,candidate);this.snapshot=candidate;this.book=book;this.lastReconciliation=reconciliation;
    }
    if(!valid)throw Error('SIGNED_STATE_SOURCES_UNAVAILABLE');
    this.conflict=false;return {records:this.snapshot.records.length,validSources:valid};
  }
  apps(){if(this.conflict)throw Error('OWNERSHIP_STATE_FORK');return this.book.apps();}
  start({intervalMs=1000}={}){if(this.active)return;this.active=true;const tick=async()=>{try{await this.refresh();}catch{}if(this.active){this.timer=setTimeout(tick,intervalMs);this.timer.unref?.();}};this.timer=setTimeout(tick,0);this.timer.unref?.();}
  async stop(){this.active=false;clearTimeout(this.timer);await this.queue;}
}
