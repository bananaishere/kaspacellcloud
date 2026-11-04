import fs from 'node:fs/promises';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {sdk} from '../kaspa/payment.mjs';
import {merkle} from './integrity.mjs';
import {manifestEntries} from './manifest-entries.mjs';
const hex=value=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);
const message=body=>'Kaspa CellCloud ownership authorization\n'+JSON.stringify(body);
export class OwnershipRegistry {
  constructor({file,storage,domain,ownedAliases=false,now=()=>Date.now()}){
    const origin=new URL(domain);if(origin.pathname!=='/'||origin.search||origin.hash||origin.username||origin.password||origin.protocol!=='https:'&&!(origin.protocol==='http:'&&['localhost','127.0.0.1'].includes(origin.hostname)))throw Error('INVALID_OWNERSHIP_DOMAIN');
    Object.assign(this,{file,storage,domain:origin.origin,ownedAliases,now});this.records=[];this.roots=new Map();this.nonces=new Set();this.pending=new Map();this.queue=Promise.resolve();
  }
  async save(records=this.records){await fs.mkdir(path.dirname(this.file),{recursive:true});const temp=this.file+'.'+randomUUID()+'.tmp';await fs.writeFile(temp,JSON.stringify({version:1,domain:this.domain,instanceId:this.instanceId,records}),{mode:0o600});await fs.rename(temp,this.file);}
  async load(){
    let stored;try{stored=JSON.parse(await fs.readFile(this.file,'utf8'));}catch(e){if(e.code!=='ENOENT')throw e;}
    if(!stored){this.instanceId=randomUUID();await this.save();return;}
    if(stored.version!==1||stored.domain!==this.domain||!Array.isArray(stored.records)||stored.records.length>1000||typeof stored.instanceId!=='string')throw Error('INVALID_OWNERSHIP_REGISTRY');
    this.instanceId=stored.instanceId;const roots=new Map(),nonces=new Set();
    for(const record of stored.records)await this.verifyRecord(record,roots,nonces);
    this.records=stored.records;this.roots=roots;this.nonces=nonces;
  }
  async publication(id){
    if(!hex(id))throw Error('INVALID_OWNERSHIP_MANIFEST');const manifest=await this.storage.manifest(id);
    if(!hex(manifest.author_pubkey))throw Error('LEGACY_MANIFEST_HAS_NO_AUTHOR_PROOF');
    if(!Array.isArray(manifest.files)||!manifestEntries(manifest).length)throw Error('INVALID_OWNERSHIP_MANIFEST');
    const roots=manifestEntries(manifest).flatMap(file=>Array.isArray(file.stripes)?file.stripes.map(stripe=>stripe.root):[]);
    if(!roots.length||roots.some(root=>!hex(root)))throw Error('INVALID_OWNERSHIP_MERKLE_ROOT');
    return {author_pubkey:manifest.author_pubkey,merkleRoot:merkle(roots)};
  }
  async challenge({operation,manifestId,rootManifestId,author_pubkey,name,networkId='testnet-10'}){
    if(networkId!=='testnet-10')throw Error('OWNERSHIP_TESTNET_ONLY');
    if(!['CREATE','UPDATE'].includes(operation)||!hex(author_pubkey))throw Error('INVALID_OWNERSHIP_REQUEST');
    for(const [id,item] of this.pending)if(item.expiresAt<=this.now())this.pending.delete(id);
    if(this.pending.size>=100||this.records.length>=1000)throw Error('OWNERSHIP_LIMIT');
    const next=await this.publication(manifestId);if(next.author_pubkey!==author_pubkey)throw Error('AUTHOR_KEY_DOES_NOT_MATCH_MANIFEST');
    const original=operation==='UPDATE'?this.roots.get(rootManifestId):null;
    if(operation==='UPDATE'&&(!original||original.author_pubkey!==author_pubkey))throw Error('ORIGINAL_AUTHOR_REQUIRED');
    if(operation==='CREATE'&&this.roots.has(manifestId))throw Error('OWNERSHIP_ALREADY_REGISTERED');
    if(original?.currentManifestId===manifestId)throw Error('OWNERSHIP_UPDATE_MUST_CHANGE_MANIFEST');
    const aliasName=original?.name||name;
    if(this.ownedAliases&&(typeof aliasName!=='string'||!aliasName.trim()||aliasName.length>80||name!==undefined&&original?.name&&name!==original.name))throw Error('INVALID_OWNED_APP_NAME');
    const issuedAt=this.now();
    const body={protocol:'cellcloud-ownership',version:1,networkId:'testnet-10',domain:this.domain,instanceId:this.instanceId,operation,rootManifestId:original?.rootManifestId||manifestId,originalMerkleRoot:original?.originalMerkleRoot||next.merkleRoot,previousManifestId:original?.currentManifestId||null,manifestId,merkleRoot:next.merkleRoot,author_pubkey,revision:original?original.revision+1:1,nonce:randomUUID(),issuedAt,expiresAt:issuedAt+120000};
    if(this.ownedAliases){body.version=2;body.appId='owned-'+body.rootManifestId.slice(0,48);body.name=aliasName.trim();}
    this.pending.set(body.nonce,body);return {challengeId:body.nonce,message:message(body),...body};
  }
  async verifyRecord(record,roots,nonces){
    const b=record?.body,signature=record?.signature;
    if(!b||b.protocol!=='cellcloud-ownership'||![1,2].includes(b.version)||b.networkId!=='testnet-10'||b.domain!==this.domain||b.instanceId!==this.instanceId||typeof b.nonce!=='string'||nonces.has(b.nonce)||!Number.isFinite(b.issuedAt)||!Number.isFinite(b.expiresAt)||b.expiresAt<=b.issuedAt||b.expiresAt-b.issuedAt>120000||!Number.isFinite(record.acceptedAt)||record.acceptedAt<b.issuedAt||record.acceptedAt>b.expiresAt||typeof signature!=='string'||!/^[a-f0-9]{128}$/.test(signature))throw Error('INVALID_OWNERSHIP_RECORD');
    const next=await this.publication(b.manifestId),original=roots.get(b.rootManifestId);
    if(b.version===2&&(b.appId!=='owned-'+b.rootManifestId.slice(0,48)||typeof b.name!=='string'||!b.name.trim()||b.name!==b.name.trim()||b.name.length>80||original?.appId&&(b.appId!==original.appId||b.name!==original.name)))throw Error('OWNED_ALIAS_BINDING_INVALID');
    if(b.version===1&&original?.appId)throw Error('OWNERSHIP_ALIAS_PROOF_REQUIRED');
    if(next.author_pubkey!==b.author_pubkey||next.merkleRoot!==b.merkleRoot)throw Error('OWNERSHIP_CONTENT_CHANGED');
    if(b.operation==='CREATE'){
      if(original||b.rootManifestId!==b.manifestId||b.previousManifestId!==null||b.revision!==1||b.originalMerkleRoot!==b.merkleRoot)throw Error('INVALID_OWNERSHIP_GENESIS');
    }else if(b.operation==='UPDATE'){
      if(original&&b.issuedAt<original.issuedAt)throw Error('OWNERSHIP_TIMESTAMP_REGRESSION');
      if(!original||b.author_pubkey!==original.author_pubkey||b.originalMerkleRoot!==original.originalMerkleRoot||b.previousManifestId!==original.currentManifestId||b.manifestId===original.currentManifestId||b.revision!==original.revision+1)throw Error('ORIGINAL_AUTHOR_OR_CURRENT_REVISION_REQUIRED');
    }else throw Error('INVALID_OWNERSHIP_OPERATION');
    let valid=false;try{valid=sdk.verifyMessage({message:message(b),signature,publicKey:b.author_pubkey});}catch{}
    if(!valid)throw Error('OWNERSHIP_SIGNATURE_INVALID');
    roots.set(b.rootManifestId,{rootManifestId:b.rootManifestId,originalMerkleRoot:b.originalMerkleRoot,author_pubkey:b.author_pubkey,currentManifestId:b.manifestId,merkleRoot:b.merkleRoot,revision:b.revision,issuedAt:b.issuedAt,...(b.version===2?{appId:b.appId,name:b.name}:{})});nonces.add(b.nonce);
  }
  authorize(args){const operation=this.queue.then(()=>this.authorizeOne(args));this.queue=operation.catch(()=>{});return operation;}
  async authorizeOne({challengeId,signature,author_pubkey}){
    const body=this.pending.get(challengeId);if(!body||body.expiresAt<=this.now())throw Error('OWNERSHIP_CHALLENGE_EXPIRED_OR_USED');
    if(author_pubkey!==body.author_pubkey)throw Error('ORIGINAL_AUTHOR_REQUIRED');
    const record={body,signature,acceptedAt:this.now()},roots=new Map(this.roots),nonces=new Set(this.nonces);await this.verifyRecord(record,roots,nonces);
    await this.beforeAuthorize?.(body);
    if(body.expiresAt<=this.now())throw Error('OWNERSHIP_CHALLENGE_EXPIRED_OR_USED');
    await this.save([...this.records,record]);this.records.push(record);this.roots=roots;this.nonces=nonces;this.pending.delete(challengeId);
    return {...this.roots.get(body.rootManifestId),cryptographicOwnershipVerified:true,stableAliasChanged:this.ownedAliases&&body.version===2,paymentEnabled:false};
  }
  apps(){return this.ownedAliases?[...this.roots.values()].filter(root=>root.appId).map(root=>({id:root.appId,name:root.name,current:root.currentManifestId,rootManifestId:root.rootManifestId,author_pubkey:root.author_pubkey,ownershipVerified:true,revision:root.revision,history:this.records.filter(record=>record.body.rootManifestId===root.rootManifestId).map(record=>({deploymentId:record.body.manifestId,at:new Date(record.acceptedAt).toISOString()}))})):[];}
  state(){return {domain:this.domain,instanceId:this.instanceId,networkId:'testnet-10',ownedAliasesEnabled:this.ownedAliases,roots:[...this.roots.values()],records:this.records.length,updatePaymentsEnabled:false};}
}
