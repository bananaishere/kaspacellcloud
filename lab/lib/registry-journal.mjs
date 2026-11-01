import fs from 'node:fs/promises';
import path from 'node:path';
import {generateKeyPairSync,createPrivateKey,createPublicKey,randomUUID} from 'node:crypto';
import {verifyRegistry,appendRevision,extendsRegistry,operatorId} from './registry-format.mjs';
async function read(file){try{return JSON.parse(await fs.readFile(file,'utf8'));}catch(e){if(e.code==='ENOENT')return null;throw e;}}
async function atomic(file,value){await fs.mkdir(path.dirname(file),{recursive:true});const temporary=file+'.'+randomUUID()+'.tmp';await fs.writeFile(temporary,JSON.stringify(value),{mode:0o600});await fs.rename(temporary,file);}
export class RegistryJournal {
  constructor({file,cluster,identityFile,publicKey=''}){this.file=file;this.pendingFile=file+'.pending';this.cluster=cluster;this.identityFile=identityFile;this.publicPin=publicKey;this.chain=[];this.pending=null;this.source='empty';this.replicas=0;}
  state(){const s=verifyRegistry(this.chain,this.identity.publicKey);return {...s,pending:Boolean(this.pending),readOnly:!this.identity.privateKey,source:this.source,replicas:this.replicas};}
  async identityFor(cacheExists){
    let stored=await read(this.identityFile);
    if(!stored){
      if(this.publicPin){this.identity={publicKey:this.publicPin};verifyRegistry([],this.publicPin);return;}
      if(cacheExists)throw Error('VERSION_IDENTITY_BACKUP_REQUIRED');
      if((await this.cluster.status()).some(node=>node.registryCount>0))throw Error('VERSION_IDENTITY_BACKUP_REQUIRED');
      const keys=generateKeyPairSync('ed25519');stored={publicKey:keys.publicKey.export({type:'spki',format:'der'}).toString('base64'),privateKey:keys.privateKey.export({type:'pkcs8',format:'pem'}).toString()};await atomic(this.identityFile,stored);
    }
    const privateKey=createPrivateKey(stored.privateKey),publicKey=createPublicKey(privateKey).export({type:'spki',format:'der'}).toString('base64');
    if(publicKey!==stored.publicKey||this.publicPin&&publicKey!==this.publicPin)throw Error('VERSION_IDENTITY_MISMATCH');
    this.identity={privateKey,publicKey};
  }
  async remote(){return Promise.all(Array.from({length:6},async(_,id)=>{try{const chain=await this.cluster.getRegistry(id,operatorId(this.identity.publicKey));if(chain===null)return {id,chain:null};verifyRegistry(chain,this.identity.publicKey);return {id,chain};}catch(e){return {id,error:e.message};}}));}
  async commit(chain){
    verifyRegistry(chain,this.identity.publicKey);this.pending=chain;await atomic(this.pendingFile,chain);
    await this.cluster.status();
    const writes=await Promise.allSettled(Array.from({length:6},(_,i)=>this.cluster.putRegistry(i,operatorId(this.identity.publicKey),chain)));
    this.replicas=writes.filter(r=>r.status==='fulfilled').length;
    if(this.replicas<4)throw Error('VERSION_UPDATE_PENDING_QUORUM_REQUIRED');
    await atomic(this.file,chain);this.chain=chain;this.source='replicated';await fs.unlink(this.pendingFile).catch(e=>{if(e.code!=='ENOENT')throw e;});this.pending=null;return this.state();
  }
  async load(legacy=[]){
    const cached=await read(this.file),pending=await read(this.pendingFile);await this.identityFor(cached!==null||pending!==null);
    if(cached!==null){verifyRegistry(cached,this.identity.publicKey);this.chain=cached;this.source='signed-cache';}
    if(pending!==null){verifyRegistry(pending,this.identity.publicKey);await this.commit(pending);return this.state();}
    const responses=await this.remote(),valid=responses.filter(r=>r.chain?.length);
    const heads=new Map();for(const r of valid){const s=verifyRegistry(r.chain,this.identity.publicKey);const entry=heads.get(s.headId)||{chain:r.chain,count:0};entry.count++;heads.set(s.headId,entry);}
    const quorum=[...heads.values()].filter(v=>v.count>=4).sort((a,b)=>b.chain.length-a.chain.length)[0];
    if(quorum){
      if(cached&& !extendsRegistry(quorum.chain,cached,this.identity.publicKey))throw Error('VERSION_REGISTRY_ROLLBACK_OR_FORK');
      if(valid.some(r=>!extendsRegistry(quorum.chain,r.chain,this.identity.publicKey)))throw Error('VERSION_REGISTRY_DIVERGED');
      this.chain=quorum.chain;this.replicas=quorum.count;this.source='node-quorum';await atomic(this.file,this.chain);return this.state();
    }
    if(valid.length){
      if(cached&&valid.every(r=>extendsRegistry(cached,r.chain,this.identity.publicKey))){await this.repair();return this.state();}
      throw Error('VERSION_RECOVERY_NEEDS_FOUR_MATCHING_NODES');
    }
    if(cached!==null){await this.repair();return this.state();}
    if(legacy.length){
      await atomic(this.file+'.legacy-backup',legacy);let chain=[];
      for(const app of legacy){if(!app.history?.length||app.current!==app.history.at(-1).deploymentId)throw Error('INVALID_LEGACY_VERSIONS');for(const h of app.history)chain=appendRevision(chain,this.identity,{appId:app.id,name:app.name,deploymentId:h.deploymentId,at:h.at});}
      await this.commit(chain);
    }
    return this.state();
  }
  async change({appId,name,deploymentId}){
    if(this.pending){const last=this.pending.at(-1).body;await this.commit(this.pending);if(last.deploymentId===deploymentId&&(appId?last.applicationId===appId:last.name===name?.trim()))return this.state().apps.find(a=>a.id===last.applicationId);}
    const state=this.state(),app=appId?state.apps.find(a=>a.id===appId):null;
    if(appId&&!app)throw Error('APP_NOT_FOUND');
    const next=appendRevision(this.chain,this.identity,{appId:appId||randomUUID(),name:app?app.name:String(name||'').trim(),deploymentId});
    await this.commit(next);return this.state().apps.find(a=>a.id===next.at(-1).body.applicationId);
  }
  async repair(){
    if(!this.chain.length||this.pending)return {registryReplicasRepaired:0};
    const results=await this.remote();let repaired=0;
    for(const r of results){if(r.error){if(this.cluster.isOnline(r.id)){await this.cluster.putRegistry(r.id,operatorId(this.identity.publicKey),this.chain);repaired++;}continue;}
      if(r.chain&& !extendsRegistry(this.chain,r.chain,this.identity.publicKey))throw Error('VERSION_REGISTRY_DIVERGED');
      if(!r.chain||r.chain.length<this.chain.length){await this.cluster.putRegistry(r.id,operatorId(this.identity.publicKey),this.chain);repaired++;}
    }
    return {registryReplicasRepaired:repaired};
  }
}
