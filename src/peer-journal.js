import {isDigest} from '../protocol/integrity.js';
import {peerUrl} from '../protocol/wire.js';
import {updateIntent} from '../lab/lib/payment-intent.mjs';
import {replicaPeers} from '../protocol/replicas.js';

const key=network=>'cellcloud-peer-receipts-v1:'+network;
const states=new Set(['STAGED','SIGNED','SUBMITTED','CONFIRMED']);
function clean(record,network){
 if(!record||record.network!==network||!isDigest(record.id)||!isDigest(record.nodeId)||typeof record.address!=='string'||!record.address.startsWith(network==='testnet-10'?'kaspatest:':'kaspa:')||typeof record.name!=='string'||!record.name.trim()||record.name.length>80)return null;
 let url;try{url=peerUrl(record.url);}catch{return null;}
 // Only public recovery metadata belongs in browser storage, never a signed
 // transaction, operator grant, password or wallet factor.
 const result={id:record.id,nodeId:record.nodeId,network,address:record.address,name:record.name,url,submitted:record.submitted===true};
 for(const field of ['transactionId','author'])if(isDigest(record[field]))result[field]=record[field];
 for(const field of ['createdAt','submittedAt','sizeBytes'])if(Number.isSafeInteger(record[field])&&record[field]>=0)result[field]=record[field];
 if(typeof record.fileName==='string'&&record.fileName.length<=512)result.fileName=record.fileName;
 if(states.has(record.state))result.state=record.state;
 if(record.kind==='vault'){
  if(!isDigest(record.author))return null;
  result.kind='vault';result.name='Private vault';result.fileName='content.ccvault';result.author=record.author;
 }else if(['app','files'].includes(record.kind))result.kind=record.kind;
 if(record.peers)try{if(!Array.isArray(record.peers)||record.peers.length<1||record.peers[0].url!==url||record.peers[0].nodeId!==record.nodeId)return null;result.peers=[{url,nodeId:record.nodeId},...replicaPeers(record.peers.slice(1),record.nodeId)];}catch{return null;}
 if(record.distributed===true){
  if(network!=='testnet-10'||!result.peers||result.peers.length<2||result.peers.length>3||result.peers.some(peer=>new URL(peer.url).protocol!=='wss:'))return null;
  result.distributed=true;
 }
 if(record.application&&isDigest(record.application.rootManifestId)&&isDigest(record.application.author)&&Number.isSafeInteger(record.application.revision)&&record.application.revision>=1&&record.application.revision<=128&&isDigest(record.application.proof))result.application={rootManifestId:record.application.rootManifestId,author:record.application.author,revision:record.application.revision,proof:record.application.proof};
 if(record.update)try{result.update=updateIntent(record.update);}catch{return null;}
 return result;
}
export function readJournal(storage,network){
 try{const data=JSON.parse(storage.getItem(key(network))||'[]');return Array.isArray(data)?data.map(r=>clean(r,network)).filter(Boolean).slice(0,128):[];}catch{return [];}
}
export function writeJournal(storage,network,record){
 const item=clean(record,network);if(!item)throw Error('INVALID_PEER_RECEIPT');
 const list=readJournal(storage,network).filter(r=>r.id!==item.id||r.nodeId!==item.nodeId);
 const next=[item,...list].slice(0,128);storage.setItem(key(network),JSON.stringify(next));return next;
}
export function walletRecords(records,wallet){return wallet?.network&&wallet?.address?records.filter(r=>r.network===wallet.network&&r.address===wallet.address):[];}
export function recordKind(record){return record.kind==='vault'?'vault':record.kind==='app'||!record.kind&&/\.html?$/i.test(record.fileName||'')?'app':'files';}
export function latestRecords(records){
 const heads=new Map();for(const r of records)if(r.application){const root=r.application.rootManifestId,prior=heads.get(root);if(!prior||r.application.revision>prior.application.revision)heads.set(root,r);}
 return records.filter(r=>!r.application||heads.get(r.application.rootManifestId)===r);
}
