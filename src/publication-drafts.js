import {updateIntent as normalizeUpdateIntent} from '../lab/lib/payment-intent.mjs';
const hex=value=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);
const key=scope=>'cellcloud-publication-drafts-v1:'+scope;
const metadata=draft=>({id:draft.id,name:draft.name.trim(),fileName:draft.fileName,author:draft.author,appId:draft.appId,createdAt:draft.createdAt,...(typeof draft.paymentRequired==='boolean'?{paymentRequired:draft.paymentRequired}:{}),...(typeof draft.ownershipRequired==='boolean'?{ownershipRequired:draft.ownershipRequired}:{}),...(draft.updateIntent?{updateIntent:normalizeUpdateIntent(draft.updateIntent)}:{})});
export function validDraft(value){return Boolean(value&&hex(value.id)&&typeof value.name==='string'&&value.name.trim()&&value.name.length<=80&&typeof value.fileName==='string'&&value.fileName.length<=240&&(value.author===null||hex(value.author))&&(value.appId===null||/^owned-[a-f0-9]{48}$/.test(value.appId))&&Number.isSafeInteger(value.createdAt)&&value.createdAt>0);}
export function readDrafts(storage,scope){
  if(!scope)return [];
  try{const raw=storage.getItem(key(scope));if(!raw||raw.length>200000)return [];const value=JSON.parse(raw);return Array.isArray(value)?[...new Map(value.filter(validDraft).map(item=>[item.id,metadata(item)])).values()].slice(-100):[];}catch{return [];}
}
export function saveDraft(storage,scope,draft){
  if(!scope||!validDraft(draft))throw Error('INVALID_PUBLICATION_DRAFT');
  const drafts=readDrafts(storage,scope).filter(item=>item.id!==draft.id);drafts.push(metadata(draft));storage.setItem(key(scope),JSON.stringify(drafts.slice(-100)));return drafts;
}
export function removeDraft(storage,scope,id){const drafts=readDrafts(storage,scope).filter(item=>item.id!==id);storage.setItem(key(scope),JSON.stringify(drafts));return drafts;}
export function draftIsApplied(draft,apps){return apps.some(app=>{
  if(!app.ownershipVerified||app.author_pubkey!==draft.author)return false;
  if(draft.updateIntent){
    let intent;try{intent=normalizeUpdateIntent(draft.updateIntent);}catch{return false;}
    // History is the complete, ordered chain verified by the service. Match
    // the exact revision and parent, not just an occurrence of these bytes:
    // a future rollback to the same hash is still a separate operation.
    return draft.appId===app.id&&intent.appId===app.id&&intent.author_pubkey===draft.author&&intent.rootManifestId===app.rootManifestId&&Number.isSafeInteger(app.revision)&&app.revision>=intent.revision&&app.history?.length===app.revision&&app.history[intent.revision-1]?.deploymentId===draft.id&&app.history[intent.revision-2]?.deploymentId===intent.previousManifestId;
  }
  return (draft.appId?app.id===draft.appId&&app.current===draft.id:app.rootManifestId===draft.id)&&app.history?.some(version=>version.deploymentId===draft.id);
});}
export function visibleDrafts(drafts,service){return drafts.filter(draft=>service.deployments.some(item=>item.id===draft.id&&item.author_pubkey===draft.author)&&!draftIsApplied(draft,service.apps||[]));}
export function versionLabel(publication,drafts=[]){return drafts.find(item=>item.id===publication?.id)?.fileName||(publication?.files?.length?publication.files[0].name+(publication.files.length>1?' (+'+(publication.files.length-1)+')':''):'—');}
