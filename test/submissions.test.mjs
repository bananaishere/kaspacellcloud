import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {sdk as k} from '../lab/kaspa/payment.mjs';
import {TestnetReview} from '../lab/kaspa/review.mjs';
import {TestnetSubmissions,TRACKING_WINDOW_MS} from '../lab/kaspa/submissions.mjs';
import {TestnetBroadcastRpc} from '../lab/kaspa/broadcast-rpc.mjs';
import {ReadOnlyKaspaRpc} from '../lab/kaspa/rpc.mjs';
const hash=n=>n.toString(16).padStart(64,'0');
// Public, unfunded fixture keys. No real RPCs or wallets used in this file.
const key=new k.PrivateKey('01'.repeat(32)),address=key.toPublicKey().toAddress('testnet').toString(),treasuryAddress=new k.PrivateKey('02'.repeat(32)).toPublicKey().toAddress('testnet').toString(),poolAddress=new k.PrivateKey('03'.repeat(32)).toPublicKey().toAddress('testnet').toString();
async function fixture(){
  const parent=path.join(import.meta.dirname,'../lab/.local');await fs.mkdir(parent,{recursive:true});const dir=await fs.mkdtemp(path.join(parent,'submissions-'));let now=1000,writes=0,feeRate=100,proof={accepted:false,confirmations:0};
  const utxo={outpoint:{transactionId:hash(1),index:0},amount:'100000000000',scriptPublicKey:k.payToAddressScript(address).toJSON(),blockDaaScore:'10',isCoinbase:false};
  const reader={url:'ws://127.0.0.1',async snapshot(){return {networkId:'testnet-10',utxos:[utxo],virtualDaaScore:'100',feeRate,checkedAt:now};}};
  const review=new TestnetReview({rpc:reader,storage:{async manifest(){return {files:[{length:6*1024*1024}]};}},treasuryAddress,poolAddress,now:()=>now});
  const draft=await review.prepare({address,manifestId:hash(2),tier:'STANDARD'}),signedJson=k.signTransaction(k.Transaction.deserializeFromSafeJSON(draft.unsignedJson),[key],true).serializeToSafeJSON();
  const validated=await review.validate({draftId:draft.draftId,signedJson});
  const file=path.join(dir,'receipts.json'),rpc={async checkpoint(){return hash(3);},async submit(json){writes++;assert.equal(json,signedJson);const disk=JSON.parse(await fs.readFile(file,'utf8'));assert.equal(disk[0].state,'SUBMISSION_UNKNOWN');return {transactionId:validated.transactionId};},async acceptance(){return proof;}};
  const create=(enabled=true)=>new TestnetSubmissions({file,review,rpc,enabled,now:()=>now});const book=create();await book.load();
  return {file,review,rpc,book,create,draft,signedJson,transactionId:validated.transactionId,args:{draftId:draft.draftId,transactionId:validated.transactionId,confirmTestnetBroadcast:true},writes:()=>writes,setProof:p=>proof=p,setFee:rate=>feeRate=rate,advance:ms=>now+=ms};
}
test('testnet send requires explicit approval, a fresh verified draft and the exact reviewed ID',async()=>{
  const f=await fixture();await assert.rejects(()=>f.create(false).send(f.args),/BROADCAST_DISABLED/);
  await assert.rejects(()=>f.book.send({...f.args,confirmTestnetBroadcast:false}),/EXPLICIT/);
  await assert.rejects(()=>f.book.send({...f.args,transactionId:hash(99)}),/ID_MISMATCH/);
  await assert.rejects(()=>f.book.send({...f.args,draftId:'unknown'}),/EXPIRED_OR_UNKNOWN/);
  assert.equal(f.writes(),0);f.advance(120001);await assert.rejects(()=>f.book.send(f.args),/EXPIRED_OR_UNKNOWN/);assert.equal(f.writes(),0);
});
test('durable reservation precedes submission; concurrent clicks and restart never duplicate a write',async()=>{
  const f=await fixture(),[a,b]=await Promise.all([f.book.send(f.args),f.book.send(f.args)]);
  assert.equal(f.writes(),1);assert.deepEqual(a,b);assert.equal(a.paymentConfirmed,false);assert.equal(a.state,'SUBMITTED');assert.equal(a.treasurySompi,'1000000000');assert.equal(a.poolSompi,'9000000000');assert.equal(a.inputs,undefined);assert.equal(a.signedJson,undefined);
  const restart=f.create();await restart.load();f.advance(120001);assert.equal((await restart.send(f.args)).transactionId,a.transactionId);assert.equal(f.writes(),1);
});
test('uncertain network writes stay reserved after restart; same publication and overlapping inputs cannot be repaid',async()=>{
  const f=await fixture();let calls=0;f.rpc.submit=async()=>{calls++;throw Error('timeout after possible write');};
  const receipt=await f.book.send(f.args);assert.equal(receipt.state,'SUBMISSION_UNKNOWN');assert.equal(receipt.paymentConfirmed,false);
  const restart=f.create();await restart.load();await restart.send(f.args);assert.equal(calls,1);
  // Real, newly signed drafts with a different fee/ID cannot bypass reservations.
  f.setFee(200);const next=await f.review.prepare({address,manifestId:f.draft.manifestId,tier:'STANDARD'});const signed=k.signTransaction(k.Transaction.deserializeFromSafeJSON(next.unsignedJson),[key],true).serializeToSafeJSON();
  const validated=await f.review.validate({draftId:next.draftId,signedJson:signed});assert.notEqual(validated.transactionId,f.transactionId);
  await assert.rejects(()=>restart.send({draftId:next.draftId,transactionId:validated.transactionId,confirmTestnetBroadcast:true}),/PAYMENT_ALREADY_TRACKED/);
  const other=await f.review.prepare({address,manifestId:hash(77),tier:'STANDARD'}),otherSigned=k.signTransaction(k.Transaction.deserializeFromSafeJSON(other.unsignedJson),[key],true).serializeToSafeJSON(),otherResult=await f.review.validate({draftId:other.draftId,signedJson:otherSigned});
  await assert.rejects(()=>restart.send({draftId:other.draftId,transactionId:otherResult.transactionId,confirmTestnetBroadcast:true}),/INPUT_ALREADY_RESERVED/);assert.equal(calls,1);
});
test('failure to persist or approval expiring during checkpoint prevents any submission',async()=>{
  const f=await fixture();f.book.save=async()=>{throw Error('DISK_FULL');};await assert.rejects(()=>f.book.send(f.args),/DISK_FULL/);assert.equal(f.writes(),0);assert.equal(f.book.list().length,0);
  const next=f.create();f.rpc.checkpoint=async()=>{f.advance(120001);return hash(3);};await assert.rejects(()=>next.send(f.args),/EXPIRED_OR_UNKNOWN/);assert.equal(f.writes(),0);
});
test('confirmation requires accepted ID plus depth; reorg, stale receipt and RPC failure never report paid',async()=>{
  const f=await fixture();await f.book.send(f.args);
  assert.equal((await f.book.status({transactionId:f.transactionId})).paymentConfirmed,false);
  f.setProof({accepted:true,acceptingBlockHash:hash(4),confirmations:9});assert.equal((await f.book.status({transactionId:f.transactionId,force:true})).state,'ACCEPTED');
  f.setProof({accepted:true,acceptingBlockHash:hash(4),confirmations:10});let r=await f.book.status({transactionId:f.transactionId,force:true});assert.equal(r.paymentConfirmed,true);assert.equal(r.state,'CONFIRMED');
  f.advance(30001);const restarted=f.create();await restarted.load();assert.equal(restarted.list()[0].state,'RECHECK_REQUIRED');assert.equal(restarted.list()[0].paymentConfirmed,false);
  f.setProof({accepted:false,confirmations:0});r=await f.book.status({transactionId:f.transactionId,force:true});assert.equal(r.state,'REORGED');assert.equal(r.paymentConfirmed,false);
  f.rpc.acceptance=async()=>{throw Error('RPC offline');};r=await f.book.status({transactionId:f.transactionId,force:true});assert.equal(r.state,'CHECK_UNAVAILABLE');assert.equal(r.paymentConfirmed,false);
  f.advance(TRACKING_WINDOW_MS*100);r=await f.book.status({transactionId:f.transactionId});assert.equal(r.state,'CHECK_UNAVAILABLE');assert.equal(r.lastConfirmed.confirmations,10);assert.equal(r.paymentConfirmed,false);assert.equal(f.writes(),1);
});

test('legacy expired receipts migrate, preserve prior confirmation and recover after prolonged downtime without resend',async()=>{
  const f=await fixture();await f.book.send(f.args);f.setProof({accepted:true,acceptingBlockHash:hash(4),confirmations:20});await f.book.status({transactionId:f.transactionId});
  const legacy=JSON.parse(await fs.readFile(f.file,'utf8'));for(const field of ['trackingVersion','history','historySequence','historyTruncated','lastConfirmed','everAccepted','checkFailures','nextCheckAt'])delete legacy[0][field];legacy[0].state='TRACKING_EXPIRED';legacy[0].paymentConfirmed=false;await fs.writeFile(f.file,JSON.stringify(legacy));
  f.advance(7*24*60*60*1000);const restarted=f.create();await restarted.load();assert.equal(restarted.list()[0].state,'RECHECK_REQUIRED');assert.equal(restarted.list()[0].lastConfirmed.confirmations,20);
  f.setProof({accepted:true,acceptingBlockHash:hash(4),confirmations:400});const result=await restarted.status({transactionId:f.transactionId});assert.equal(result.paymentConfirmed,true);assert.equal(result.lastConfirmed.confirmations,400);assert.equal(f.writes(),1);
  assert.equal(restarted.existingIntent({address,manifestId:f.draft.manifestId}).transactionId,f.transactionId);
});

test('network retry backoff is durable and concurrent status checks never create payment requests',async()=>{
  const f=await fixture();await f.book.send(f.args);let reads=0;f.rpc.acceptance=async()=>{reads++;throw Error('offline');};
  await Promise.all(Array.from({length:8},()=>f.book.status({transactionId:f.transactionId})));assert.equal(reads,1);
  let r=f.book.list()[0];assert.equal(r.checkFailures,1);const nextCheck=r.nextCheckAt;
  const restart=f.create();await restart.load();await restart.status({transactionId:f.transactionId});assert.equal(reads,1);assert.equal(restart.list()[0].nextCheckAt,nextCheck);
  for(let i=0;i<10;i++)await restart.status({transactionId:f.transactionId,force:true});r=restart.list()[0];assert.equal(r.nextCheckAt-r.lastAttemptAt,300000);assert.equal(r.paymentConfirmed,false);assert.equal(f.writes(),1);
});

test('failed status persistence cannot expose an uncommitted confirmation or alter durable history',async()=>{
  const f=await fixture();await f.book.send(f.args);const disk=await fs.readFile(f.file,'utf8'),memory=structuredClone(f.book.receipts);
  f.setProof({accepted:true,acceptingBlockHash:hash(4),confirmations:20});f.book.save=async()=>{throw Error('DISK_FULL');};
  await assert.rejects(()=>f.book.status({transactionId:f.transactionId}),/DISK_FULL/);assert.deepEqual(f.book.receipts,memory);assert.equal(f.book.list()[0].paymentConfirmed,false);assert.equal(await fs.readFile(f.file,'utf8'),disk);
  const recovered=f.create();await recovered.load();assert.equal((await recovered.status({transactionId:f.transactionId})).paymentConfirmed,true);assert.equal(f.writes(),1);
});

test('background reconciliation resumes existing receipts after restart with no wallet or submission call',async()=>{
  const f=await fixture();await f.book.send(f.args);f.advance(2*24*60*60*1000);f.setProof({accepted:true,acceptingBlockHash:hash(4),confirmations:55});
  const restarted=f.create(false);await restarted.load();restarted.review={signedDraft(){throw Error('MUST_NOT_REQUEST_NEW_PAYMENT');}};
  restarted.startTracking({intervalMs:5});try{for(let i=0;i<100&&!restarted.list()[0].paymentConfirmed;i++)await new Promise(resolve=>setTimeout(resolve,5));assert.equal(restarted.list()[0].paymentConfirmed,true);assert.equal(restarted.list()[0].lastConfirmed.confirmations,55);assert.equal(f.writes(),1);}finally{await restarted.stopTracking();}
  const after=f.create(false);await after.load();assert.equal(after.list()[0].paymentConfirmed,false);assert.equal(after.list()[0].state,'RECHECK_REQUIRED');assert.equal(after.list()[0].lastConfirmed.confirmations,55);
});
test('post-submit disk failure retains the original reservation across restart and never resubmits',async()=>{
  const f=await fixture(),save=f.book.save.bind(f.book);let saves=0;f.book.save=async receipts=>{if(++saves===2)throw Error('DISK_FULL');return save(receipts);};
  await assert.rejects(()=>f.book.send(f.args),/DISK_FULL/);assert.equal(f.writes(),1);
  const restart=f.create();await restart.load();assert.equal((await restart.send(f.args)).state,'SUBMISSION_UNKNOWN');assert.equal(f.writes(),1);
  f.setProof({accepted:true,acceptingBlockHash:hash(4),confirmations:20});assert.equal((await restart.status({transactionId:f.transactionId})).paymentConfirmed,true);
});

test('bounded state history keeps monotonic sequence and last confirmed evidence through repeated outages',async()=>{
  const f=await fixture();await f.book.send(f.args);
  for(let i=0;i<70;i++){f.setProof({accepted:true,acceptingBlockHash:hash(4),confirmations:20});await f.book.status({transactionId:f.transactionId,force:true});f.setProof({accepted:false,confirmations:0});await f.book.status({transactionId:f.transactionId,force:true});}
  const restart=f.create();await restart.load();const r=restart.list()[0];assert.equal(r.history.length,64);assert.ok(r.historyTruncated>0);assert.equal(r.history.at(-1).sequence,r.historySequence);assert.equal(r.lastConfirmed.confirmations,20);assert.equal(r.state,'REORGED');assert.equal(r.paymentConfirmed,false);assert.equal(f.writes(),1);
});

test('broadcast RPC rejects wrong networks and disabled writes; acceptance must name a block in the returned chain',async()=>{
  let writes=0;const raw={connect:async()=>{},disconnect:async()=>{},network:'testnet-10',async getServerInfo(){return {networkId:this.network,isSynced:true,hasUtxoIndex:true};},async getSink(){return {sink:hash(3)};},response:{addedChainBlockHashes:[hash(4),hash(5),hash(6)],removedChainBlockHashes:[],acceptedTransactionIds:[{acceptingBlockHash:hash(4),acceptedTransactionIds:[hash(7)]}]},async getVirtualChainFromBlock(request){assert.equal(request.includeAcceptedTransactionIds,true);return this.response;},async submitTransaction({allowOrphan,transaction}){writes++;assert.equal(allowOrphan,false);return {transactionId:transaction.id};}};
  const readOnly=new ReadOnlyKaspaRpc({url:'ws://127.0.0.1',factory:()=>raw}),rpc=new TestnetBroadcastRpc({readOnly,enabled:true});
  assert.equal(await rpc.checkpoint(),hash(3));assert.equal((await rpc.acceptance(hash(3),hash(7))).confirmations,2);assert.equal((await rpc.acceptance(hash(3),hash(8))).accepted,false);
  raw.response.removedChainBlockHashes=[hash(4)];await assert.rejects(()=>rpc.acceptance(hash(3),hash(7)),/NOT_ON_CHAIN/);raw.response.removedChainBlockHashes=[];
  raw.response.acceptedTransactionIds[0].acceptingBlockHash=hash(99);await assert.rejects(()=>rpc.acceptance(hash(3),hash(7)),/NOT_ON_CHAIN/);
  const f=await fixture();await assert.rejects(()=>new TestnetBroadcastRpc({readOnly}).submit(f.signedJson),/DISABLED/);assert.equal(writes,0);
  raw.network='mainnet';await assert.rejects(()=>rpc.submit(f.signedJson),/WRONG_NETWORK/);assert.equal(writes,0);
  raw.network='testnet-10';assert.equal((await rpc.submit(f.signedJson)).transactionId,f.transactionId);assert.equal(writes,1);await readOnly.close();
});
