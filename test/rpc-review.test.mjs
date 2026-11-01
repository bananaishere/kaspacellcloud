import {test} from 'node:test';
import assert from 'node:assert/strict';
import {ReadOnlyKaspaRpc,deadline} from '../lab/kaspa/rpc.mjs';
import {TestnetReview} from '../lab/kaspa/review.mjs';
import {sdk as k} from '../lab/kaspa/payment.mjs';
const key=new k.PrivateKey('01'.repeat(32)),address=key.toPublicKey().toAddress('testnet').toString(),treasuryAddress=new k.PrivateKey('02'.repeat(32)).toPublicKey().toAddress('testnet').toString(),poolAddress=new k.PrivateKey('03'.repeat(32)).toPublicKey().toAddress('testnet').toString();
const utxo={outpoint:{transactionId:'11'.repeat(32),index:0},amount:'100000000000',scriptPublicKey:k.payToAddressScript(address).toJSON(),blockDaaScore:'10',isCoinbase:false};
function fake(){return {info:{networkId:'testnet-10',isSynced:true,hasUtxoIndex:true,virtualDaaScore:'100'},entries:[structuredClone(utxo)],connect:async()=>{},disconnect:async()=>{},async getServerInfo(){return this.info;},async getUtxosByAddresses(){return {entries:this.entries};},getFeeEstimate:async()=>({estimate:{normalBuckets:[{feerate:1.1}]}}),submitTransaction(){throw Error('BROADCAST_MUST_NOT_BE_CALLED');}};}
test('read-only RPC enforces network/readiness, integer fees and no accidental connection without config',async()=>{
  let created=0;const disabled=new ReadOnlyKaspaRpc({factory:()=>{created++;return fake();}});await assert.rejects(()=>disabled.status(),/NOT_CONFIGURED/);assert.equal(created,0);
  assert.throws(()=>new ReadOnlyKaspaRpc({url:'ws://public.example.com'}),/REQUIRES_WSS/);
  const raw=fake(),rpc=new ReadOnlyKaspaRpc({url:'ws://127.0.0.1:17610',factory:()=>raw});assert.equal((await rpc.status()).readOnly,true);const snapshot=await rpc.snapshot(address);assert.equal(snapshot.feeRate,2);assert.equal(snapshot.balanceSompi,utxo.amount);
  raw.info.networkId='mainnet';await assert.rejects(()=>rpc.status(),/WRONG_NETWORK/);raw.info.networkId='testnet-10';raw.info.isSynced=false;await assert.rejects(()=>rpc.status(),/NOT_READY/);
  await assert.rejects(()=>deadline(new Promise(()=>{}),5),/TIMEOUT/);await rpc.close();
});
test('RPC-backed review binds saved content, expires, rechecks spent inputs and has no broadcast route',async()=>{
  const raw=fake(),rpc=new ReadOnlyKaspaRpc({url:'ws://127.0.0.1:17610',factory:()=>raw});let now=Date.now();
  const storage={async manifest(id){if(id!=='ab'.repeat(32))throw Error('NO_MANIFEST');return {files:[{length:6*1024*1024}]};}};
  const service=new TestnetReview({rpc,storage,treasuryAddress,poolAddress,now:()=>now}),args={address,manifestId:'ab'.repeat(32),tier:'STANDARD'};
  const plan=await service.prepare(args);assert.equal(plan.chainVerified,true);assert.equal(plan.broadcastEnabled,false);assert.equal(plan.mode,'RPC_TESTNET_DRAFT');
  const signedJson=k.signTransaction(k.Transaction.deserializeFromSafeJSON(plan.unsignedJson),[key],true).serializeToSafeJSON();
  const forged=JSON.parse(signedJson);forged.inputs[0].signatureScript='41'+'00'.repeat(64)+'01';
  let reads=0;const originalReads=raw.getUtxosByAddresses.bind(raw);raw.getUtxosByAddresses=async()=>{reads++;return originalReads();};
  await assert.rejects(()=>service.validate({draftId:plan.draftId,signedJson:JSON.stringify(forged)}),/CRYPTOGRAPHIC_SIGNATURE_INVALID/);assert.equal(reads,0);
  const result=await service.validate({draftId:plan.draftId,signedJson});assert.equal(result.utxosRechecked,true);assert.equal(result.paymentConfirmed,false);assert.equal(result.cryptographicSignaturesVerified,true);assert.equal(result.verifiedInputCount,1);
  raw.getFeeEstimate=async()=>({estimate:{normalBuckets:[{feerate:300}]}});await assert.rejects(()=>service.validate({draftId:plan.draftId,signedJson}),/FEE_RATE_CHANGED/);raw.getFeeEstimate=async()=>({estimate:{normalBuckets:[{feerate:1.1}]}});
  raw.entries=[];await assert.rejects(()=>service.validate({draftId:plan.draftId,signedJson}),/UTXO_CHANGED/);now+=120001;await assert.rejects(()=>service.validate({draftId:plan.draftId,signedJson}),/EXPIRED/);
  await assert.rejects(()=>service.prepare({...args,manifestId:'cd'.repeat(32)}),/NO_MANIFEST/);
  assert.equal(service.broadcast,undefined);await rpc.close();
});
