import {createPublicKey,sign,verify} from 'node:crypto';
import {hash} from './integrity.mjs';
export const REGISTRY_LIMIT=4*1024*1024,REVISION_LIMIT=1000;
export function operatorId(publicKey){return hash(Buffer.from(publicKey,'base64'));}
export function verifyRegistry(chain,publicKey){
  if(!Array.isArray(chain)||chain.length>REVISION_LIMIT||Buffer.byteLength(JSON.stringify(chain))>REGISTRY_LIMIT)throw Error('INVALID_VERSION_JOURNAL');
  const key=createPublicKey({key:Buffer.from(publicKey,'base64'),format:'der',type:'spki'});
  if(key.asymmetricKeyType!=='ed25519')throw Error('INVALID_REGISTRY_KEY');
  const owner=operatorId(publicKey),apps=new Map();let previous=null;
  for(let index=0;index<chain.length;index++){
    const record=chain[index],b=record?.body;
    if(record?.publicKey!==publicKey||!b||b.protocol!=='cellcloud-registry'||b.version!==1||b.operatorId!==owner||b.revision!==index+1||b.previous!==previous||!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(b.applicationId)||!/^[a-f0-9]{64}$/.test(b.deploymentId)||typeof b.name!=='string'||b.name.trim()!==b.name||!b.name.length||b.name.length>80||typeof b.at!=='string'||new Date(b.at).toISOString()!==b.at)throw Error('INVALID_VERSION_REVISION');
    const signature=Buffer.from(record.signature||'','base64');
    if(signature.length!==64||!verify(null,Buffer.from(JSON.stringify(b)),key,signature))throw Error('VERSION_SIGNATURE_INVALID');
    let app=apps.get(b.applicationId);
    if(!app){app={id:b.applicationId,name:b.name,current:b.deploymentId,history:[]};apps.set(app.id,app);}
    if(app.name!==b.name)throw Error('VERSION_APP_NAME_CHANGED');
    app.current=b.deploymentId;app.history.push({deploymentId:b.deploymentId,at:b.at});previous=hash(JSON.stringify(record));
  }
  return {operatorId:owner,headId:previous,revision:chain.length,apps:[...apps.values()]};
}
export function appendRevision(chain,identity,{appId,name,deploymentId,at=new Date().toISOString()}){
  const current=verifyRegistry(chain,identity.publicKey);
  if(!identity.privateKey)throw Error('VERSION_IDENTITY_READ_ONLY');
  const body={protocol:'cellcloud-registry',version:1,operatorId:current.operatorId,revision:chain.length+1,previous:current.headId,applicationId:appId,name,deploymentId,at};
  const signature=sign(null,Buffer.from(JSON.stringify(body)),identity.privateKey).toString('base64');
  const next=[...chain,{body,publicKey:identity.publicKey,signature}];verifyRegistry(next,identity.publicKey);return next;
}
export function extendsRegistry(chain,previous,publicKey){verifyRegistry(chain,publicKey);verifyRegistry(previous,publicKey);return chain.length>=previous.length&&(!previous.length||hash(JSON.stringify(chain[previous.length-1]))===hash(JSON.stringify(previous.at(-1))));}
