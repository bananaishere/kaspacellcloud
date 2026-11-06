import {sha256} from '@noble/hashes/sha2.js';
import {bytesToHex} from '@noble/hashes/utils.js';
import {validateManifest} from '../protocol/manifest.js';
import {networkId} from '../protocol/network.js';
import {verifyHeadChain} from '../protocol/heads.js';

const DB='cellcloud-public-viewer-v1',STORE='bundles';
export const bundleKey=(network,id)=>networkId(network)+':'+id;
function openDb(){return new Promise((resolve,reject)=>{const request=indexedDB.open(DB,1);request.onupgradeneeded=()=>{request.result.createObjectStore(STORE,{keyPath:'key'});request.result.createObjectStore('active');};request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(Error('VIEWER_CACHE_UNAVAILABLE'));});}
export async function hashBlob(blob){const digest=sha256.create();for(let offset=0;offset<blob.size;offset+=1024**2)digest.update(new Uint8Array(await blob.slice(offset,offset+1024**2).arrayBuffer()));return bytesToHex(digest.digest());}
export function validateBundle(record,network,id){
 if(!record||record.version!==1||record.network!==network||record.id!==id||record.key!==bundleKey(network,id)||!Array.isArray(record.files))throw Error('INVALID_VIEWER_BUNDLE');
 const metadata=validateManifest(record.manifest,id),{entries}=metadata,seen=new Set();
 if(record.application){
  const head=verifyHeadChain(record.application.records);
  if(head.networkId!==network||head.manifestId!==id||head.author_pubkey!==record.manifest.author_pubkey||head.merkleRoot!==metadata.merkleRoot)throw Error('HEAD_CONTENT_BINDING_INVALID');
 }
 if(record.manifest.mode==='vault')throw Error('PRIVATE_CONTENT_NOT_ALLOWED_IN_PUBLIC_VIEWER');
 for(const item of record.files){if(!Number.isInteger(item.index)||seen.has(item.index)||!entries[item.index]||!(item.blob instanceof Blob)||item.blob.size!==entries[item.index].length)throw Error('INVALID_VIEWER_FILE');seen.add(item.index);}
 if(record.files.length!==record.manifest.files.length||record.manifest.files.some((_,index)=>!seen.has(index)))throw Error('INCOMPLETE_VIEWER_BUNDLE');
 return entries;
}
export async function saveBundle(record){
 const entries=validateBundle(record,record.network,record.id);
 for(const item of record.files)if(await hashBlob(item.blob)!==entries[item.index].sha256)throw Error('VIEWER_FILE_HASH_MISMATCH');
 const head=record.application&&verifyHeadChain(record.application.records);
 const db=await openDb();try{await new Promise((resolve,reject)=>{const tx=db.transaction([STORE,'active'],'readwrite');
  const active=tx.objectStore('active'),request=active.get('root');
  request.onsuccess=()=>{try{
   if(head&&request.result?.application)verifyHeadChain(record.application.records,{minimum:request.result.application});
   tx.objectStore(STORE).put(record);active.put({network:record.network,id:record.id,...(record.bootstrap?{bootstrap:record.bootstrap}:{}),...(head?{application:{rootManifestId:head.rootManifestId,author:head.author_pubkey,revision:head.revision,proof:head.proof}}:{})},'root');
  }catch{tx.abort();}};
  tx.oncomplete=resolve;tx.onerror=()=>reject(Error('VIEWER_CACHE_WRITE_FAILED'));tx.onabort=()=>reject(Error('VERSION_CONSISTENCY_ERROR'));
 });}finally{db.close();}
}
export async function readBundle(network,id){const db=await openDb();try{return await new Promise((resolve,reject)=>{const request=db.transaction(STORE).objectStore(STORE).get(bundleKey(network,id));request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(Error('VIEWER_CACHE_READ_FAILED'));});}finally{db.close();}}
export async function activeBundle(){const db=await openDb();try{return await new Promise((resolve,reject)=>{const request=db.transaction('active').objectStore('active').get('root');request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(Error('VIEWER_CACHE_READ_FAILED'));});}finally{db.close();}}
