import {test} from 'node:test';
import assert from 'node:assert/strict';
import {publicationSize,publicationBilling} from '../lab/lib/billing-policy.mjs';
import {TestnetReview} from '../lab/kaspa/review.mjs';
import {TestnetSubmissions} from '../lab/kaspa/submissions.mjs';
import {prepareTestnetPayment,sdk as k} from '../lab/kaspa/payment.mjs';
import {verifyPaymentReview} from '../src/wallet-verifier.js';
import fs from 'node:fs/promises';
import path from 'node:path';
import {Storage} from '../lab/lib/storage.mjs';
const MiB=1024*1024,manifestId='ab'.repeat(32);
const key=new k.PrivateKey('01'.repeat(32)),address=key.toPublicKey().toAddress('testnet').toString(),treasuryAddress=new k.PrivateKey('02'.repeat(32)).toPublicKey().toAddress('testnet').toString(),poolAddress=new k.PrivateKey('03'.repeat(32)).toPublicKey().toAddress('testnet').toString();
test('billing derives the exact cheapest tier from manifest bytes; UPDATE and unsupported sizes fail closed',()=>{
  for(const [size,tier] of [[1,'MICRO'],[5*MiB,'MICRO'],[5*MiB+1,'STANDARD'],[50*MiB,'STANDARD'],[50*MiB+1,'HEAVY'],[500*MiB,'HEAVY']]){
    const manifest={files:[{length:size}]};assert.equal(publicationBilling(manifest,tier).sizeBytes,size);
    for(const wrong of ['MICRO','STANDARD','HEAVY'].filter(t=>t!==tier))assert.throws(()=>publicationBilling(manifest,wrong),/TIER_DOES_NOT_MATCH/);
    assert.throws(()=>publicationBilling(manifest,'UPDATE'),/OWNERSHIP/);
  }
  assert.equal(publicationSize({files:[{length:100},{length:200}],uploadBytes:6*MiB}),6*MiB);
  assert.equal(publicationBilling({files:[{length:100}],uploadBytes:6*MiB},'STANDARD').tier,'STANDARD');
  assert.throws(()=>publicationBilling({files:[{length:5*1024**3+1}]},'HEAVY'),/PILOT_BILLING_LIMIT/);
  for(const value of [NaN,-1,1.5,Number.MAX_SAFE_INTEGER+1])assert.throws(()=>publicationSize({files:[{length:value}]}),/BILLING/);
  assert.throws(()=>publicationSize({files:[{length:1}],uploadBytes:-1}),/BILLING/);
});
test('invalid tiers and previous payments are blocked before RPC; a valid review carries manifest-bound billing',async()=>{
  let reads=0,size=1;const storage={async manifest(){return {files:[{length:size}]};}},rpc={url:'ws://localhost',async snapshot(){reads++;return {networkId:'testnet-10',utxos:[{outpoint:{transactionId:'11'.repeat(32),index:0},amount:'100000000000',scriptPublicKey:k.payToAddressScript(address).toJSON(),blockDaaScore:'10',isCoinbase:false}],virtualDaaScore:'100',feeRate:100,checkedAt:Date.now()};}};
  const review=new TestnetReview({rpc,storage,treasuryAddress,poolAddress});
  for(const tier of ['STANDARD','HEAVY','UPDATE'])await assert.rejects(()=>review.prepare({address,manifestId,tier}));assert.equal(reads,0);
  size=6*MiB;await assert.rejects(()=>review.prepare({address,manifestId,tier:'MICRO'}),/TIER_DOES_NOT_MATCH/);assert.equal(reads,0);
  const plan=await review.prepare({address,manifestId,tier:'STANDARD'});assert.equal(plan.billing.sizeBytes,size);assert.equal(plan.billing.manifestId,manifestId);assert.equal(plan.billing.operation,'PUBLISH');
  const signedJson=k.signTransaction(k.Transaction.deserializeFromSafeJSON(plan.unsignedJson),[key],true).serializeToSafeJSON();
  size=7*MiB;await assert.rejects(()=>review.validate({draftId:plan.draftId,signedJson}),/BILLING_MANIFEST_CHANGED/);
  const count=reads;review.existingPayment=()=>({transactionId:'22'.repeat(32)});await assert.rejects(()=>review.prepare({address,manifestId,tier:'STANDARD'}),/PAYMENT_ALREADY_TRACKED/);assert.equal(reads,count);
});
test('legacy payment cannot be charged again through another tier and browser review binds the persisted size',()=>{
  const book=new TestnetSubmissions({});book.receipts=[{address,manifestId,tier:'STANDARD',transactionId:'33'.repeat(32)}];
  assert.equal(book.existingIntent({address,manifestId,tier:'MICRO'}).transactionId,'33'.repeat(32));
  assert.equal(book.existingIntent({address:poolAddress,manifestId,tier:'MICRO'}),undefined);
  const args={networkId:'testnet-10',address,treasuryAddress,poolAddress,manifestId,tier:'MICRO',virtualDaaScore:'100',utxos:[{outpoint:{transactionId:'11'.repeat(32),index:0},amount:'100000000000',scriptPublicKey:k.payToAddressScript(address).toJSON(),blockDaaScore:'10',isCoinbase:false}]};
  const plan={...prepareTestnetPayment(args),chainVerified:true,expiresAt:Date.now()+120000,billing:{operation:'PUBLISH',manifestId,tier:'MICRO',sizeBytes:100}},expected={address,treasuryAddress,poolAddress,manifestId,tier:'MICRO',sizeBytes:100};
  assert.equal(verifyPaymentReview(plan,expected).verified,true);
  assert.throws(()=>verifyPaymentReview({...plan,billing:{...plan.billing,sizeBytes:99}},expected),/COBRANÇA/);
  assert.throws(()=>verifyPaymentReview(plan,{...expected,sizeBytes:6*MiB}),/TAMANHO/);
});
test('archive upload size is hash-bound and survives reload; unchanged HTML keeps the legacy manifest ID',async()=>{
  const parent=path.join(import.meta.dirname,'../lab/.local');await fs.mkdir(parent,{recursive:true});const root=await fs.mkdtemp(path.join(parent,'billing-manifest-'));
  const storage=new Storage({async put(){}},root),files={'index.html':Buffer.from('<h1>Content</h1>')};
  const legacy=await storage.publish(files),html=await storage.publish(files,{uploadBytes:files['index.html'].length});assert.equal(html.id,legacy.id);
  const archive=await storage.publish(files,{uploadBytes:6*MiB});assert.notEqual(archive.id,legacy.id);
  const reloaded=new Storage({},root),manifest=await reloaded.manifest(archive.id);assert.equal(publicationSize(manifest),6*MiB);assert.equal(publicationBilling(manifest,'STANDARD').tier,'STANDARD');
  const file=path.join(root,archive.id+'.json');manifest.uploadBytes=1;await fs.writeFile(file,JSON.stringify(manifest));await assert.rejects(()=>reloaded.manifest(archive.id),/TAMPERED/);
});

test('5 GiB billing reaches the atomic transaction and independent browser verifier with 1400 total and exact 10/90',()=>{
  const sizeBytes=5*1024**3,tier='ENTERPRISE_PLUS';
  assert.equal(publicationBilling({files:[{length:sizeBytes}]},tier).tier,tier);
  const args={networkId:'testnet-10',address,treasuryAddress,poolAddress,manifestId,tier,sizeBytes,virtualDaaScore:'100',utxos:[{outpoint:{transactionId:'11'.repeat(32),index:0},amount:'300000000000',scriptPublicKey:k.payToAddressScript(address).toJSON(),blockDaaScore:'10',isCoinbase:false}]};
  const plan={...prepareTestnetPayment(args),chainVerified:true,expiresAt:Date.now()+120000,billing:{operation:'PUBLISH',manifestId,tier,sizeBytes}};
  assert.equal(plan.totalSompi,'140000000000');assert.equal(plan.treasurySompi,'14000000000');assert.equal(plan.poolSompi,'126000000000');
  assert.equal(verifyPaymentReview(plan,{address,treasuryAddress,poolAddress,manifestId,tier,sizeBytes}).verified,true);
  assert.throws(()=>verifyPaymentReview({...plan,totalSompi:'100000000000'},{address,treasuryAddress,poolAddress,manifestId,tier,sizeBytes}));
});
