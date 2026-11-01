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
  assert.equal(f.writes(),1);assert.deepEqual(a,b);assert.equal(a.paymentConfirmed,false);assert.equal(a.state,'SUBMITTED');assert.equal(a.treasurySompi,'500000000');assert.equal(a.poolSompi,'9500000000');assert.equal(a.inputs,undefined);assert.equal(a.signedJson,undefined);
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
  f.setProof({accepted:true,acceptingBlockHash:hash(4),confirmations:9});assert.equal((await f.book.status({transactionId:f.transactionId})).state,'ACCEPTED');
  f.setProof({accepted:true,acceptingBlockHash:hash(4),confirmations:10});let r=await f.book.status({transactionId:f.transactionId});assert.equal(r.paymentConfirmed,true);assert.equal(r.state,'CONFIRMED');
  f.advance(30001);const restarted=f.create();await restarted.load();assert.equal(restarted.list()[0].state,'RECHECK_REQUIRED');assert.equal(restarted.list()[0].paymentConfirmed,false);
  f.setProof({accepted:false,confirmations:0});r=await f.book.status({transactionId:f.transactionId});assert.equal(r.state,'REORGED');assert.equal(r.paymentConfirmed,false);
  f.rpc.acceptance=async()=>{throw Error('RPC offline');};r=await f.book.status({transactionId:f.transactionId});assert.equal(r.state,'CHECK_UNAVAILABLE');assert.equal(r.paymentConfirmed,false);
  f.advance(TRACKING_WINDOW_MS);r=await f.book.status({transactionId:f.transactionId});assert.equal(r.state,'TRACKING_EXPIRED');assert.equal(r.paymentConfirmed,false);assert.equal(f.writes(),1);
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
