import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readJournal,writeJournal,walletRecords,recordKind} from '../src/peer-journal.js';
const network='testnet-10',address='kaspatest:public-account-one',other='kaspatest:public-account-two';
const record={network,address,name:'Public test',id:'ab'.repeat(32),nodeId:'cd'.repeat(32),url:'ws://127.0.0.1:6091/peer',state:'STAGED'};
function storage(){const data=new Map();return {getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};}
test('peer recovery journal persists only public metadata and keeps the signed transaction ID on resume',()=>{
 const store=storage();writeJournal(store,network,{...record,token:'PRIVATE-GRANT',signedJson:'PRIVATE-SIGNED-JSON',password:'PRIVATE-PASSWORD',signature:'PRIVATE-FACTOR'});
 const signed={...record,state:'SIGNED',transactionId:'ef'.repeat(32)};
 writeJournal(store,network,signed);writeJournal(store,network,{...signed,state:'CONFIRMED',submitted:true});
 const restored=readJournal(store,network);assert.equal(restored.length,1);assert.equal(restored[0].transactionId,signed.transactionId);assert.equal(restored[0].state,'CONFIRMED');
 const serialized=store.getItem('cellcloud-peer-receipts-v1:'+network);assert.ok(!serialized.includes('PRIVATE-'));assert.equal(restored[0].submitted,true);
});
test('peer library separates account and network records, including disconnected wallets',()=>{
 const store=storage();writeJournal(store,network,record);writeJournal(store,network,{...record,address:other,id:'12'.repeat(32)});
 const all=readJournal(store,network);assert.equal(all.length,2);
 assert.deepEqual(walletRecords(all,{address,network}),[all[1]]);
 assert.deepEqual(walletRecords(all,null),[]);assert.deepEqual(walletRecords(all,{address,network:'mainnet'}),[]);
 assert.deepEqual(readJournal(store,'mainnet'),[]);
});
test('peer recovery rejects credential-bearing endpoints and cross-network or malformed stored records',()=>{
 const store=storage();assert.throws(()=>writeJournal(store,network,{...record,url:'wss://operator:secret@example.com/peer'}),/INVALID_PEER_RECEIPT/);
 store.setItem('cellcloud-peer-receipts-v1:'+network,JSON.stringify([record,{...record,id:'broken'},{...record,network:'mainnet'},null]));
 assert.deepEqual(readJournal(store,network),[{...record,submitted:false}]);
 store.setItem('cellcloud-peer-receipts-v1:'+network,'not-json');assert.deepEqual(readJournal(store,network),[]);
});
test('peer journal retains previously supported v1 records and more than eight publications',()=>{
 const store=storage();store.setItem('cellcloud-peer-receipts-v1:'+network,JSON.stringify([{...record,state:undefined,submitted:false,createdAt:1}]));
 assert.equal(readJournal(store,network)[0].createdAt,1);
 for(let i=0;i<12;i++)writeJournal(store,network,{...record,id:i.toString(16).padStart(64,'0')});
 assert.equal(readJournal(store,network).length,13);
});
test('Apps classification is public metadata and never changes a manifest or signed transaction identifier',()=>{
 const store=storage(),signed={...record,transactionId:'ef'.repeat(32),state:'SIGNED'};writeJournal(store,network,signed);
 writeJournal(store,network,{...signed,kind:'app'});const moved=readJournal(store,network)[0];assert.equal(recordKind(moved),'app');assert.equal(moved.id,signed.id);assert.equal(moved.transactionId,signed.transactionId);
 assert.equal(recordKind({...record,fileName:'index.html'}),'app');assert.equal(recordKind({...record,fileName:'archive.zip'}),'files');assert.equal(recordKind({...record,kind:'files',fileName:'example.html'}),'files');
});
