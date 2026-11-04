import {isDigest} from '../protocol/integrity.js';
import {peerUrl} from '../protocol/wire.js';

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
 if(['app','files'].includes(record.kind))result.kind=record.kind;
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
export function recordKind(record){return record.kind==='app'||!record.kind&&/\.html?$/i.test(record.fileName||'')?'app':'files';}
