import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {sdk,prepareTestnetPayment} from '../lab/kaspa/payment.mjs';
import {TestnetReview} from '../lab/kaspa/review.mjs';
import {TestnetSubmissions} from '../lab/kaspa/submissions.mjs';
import {updateBilling,requireUpdatePayment} from '../lab/kaspa/update-billing.mjs';
import {OwnershipRegistry} from '../lab/lib/ownership.mjs';
import {samePaymentIntent,updatePrice} from '../lab/lib/payment-intent.mjs';
import {verifyPaymentReview} from '../src/wallet-verifier.js';
import {receiptMatchesPublication} from '../src/publication-progress.js';
const key=new sdk.PrivateKey('01'.repeat(32)),author=key.toPublicKey().toString().slice(-64),address=key.toPublicKey().toAddress('testnet').toString(),treasuryAddress=new sdk.PrivateKey('02'.repeat(32)).toPublicKey().toAddress('testnet').toString(),poolAddress=new sdk.PrivateKey('03'.repeat(32)).toPublicKey().toAddress('testnet').toString(),root='ab'.repeat(32),next='cd'.repeat(32);
function fixture(){
  const app={id:'owned-'+root.slice(0,48),rootManifestId:root,current:root,revision:1,author_pubkey:author,ownershipVerified:true,history:[{deploymentId:root}]},base=[{manifestId:root,address,state:'CONFIRMED',tier:'MICRO',billing:{operation:'PUBLISH'}}];
  const intent={operation:'UPDATE',appId:app.id,rootManifestId:root,previousManifestId:root,revision:2,author_pubkey:author},manifest={author_pubkey:author,files:[{length:123}]};
  const snapshot={networkId:'testnet-10',virtualDaaScore:'100',feeRate:1,utxos:[{outpoint:{transactionId:'11'.repeat(32),index:0},amount:'100000000000',scriptPublicKey:sdk.payToAddressScript(address).toJSON(),blockDaaScore:'10',isCoinbase:false}]};
  const review=new TestnetReview({rpc:{url:'ws://127.0.0.1',async snapshot(){return snapshot;}},storage:{async manifest(){return manifest;}},treasuryAddress,poolAddress,updatePolicy:args=>updateBilling({...args,apps:[app],receipts:base})});
  return {app,base,intent,manifest,snapshot,review,args:{address,manifestId:next,tier:'UPDATE',updateIntent:intent}};
}
test('paid UPDATE binds owner, current parent and revision; review independently checks the exact 10 and 95/5 outputs',async()=>{
  const f=fixture(),plan=await f.review.prepare(f.args),expected={address,manifestId:next,tier:'UPDATE',sizeBytes:123,treasuryAddress,poolAddress,updateIntent:f.intent};
  assert.equal(plan.totalSompi,'1000000000');assert.equal(plan.treasurySompi,'50000000');assert.equal(plan.poolSompi,'950000000');
  assert.equal(verifyPaymentReview(plan,expected).verified,true);
  assert.throws(()=>verifyPaymentReview(plan,{...expected,updateIntent:{...f.intent,revision:3}}),/UPDATE_CONTEXT_CHANGED/);
  const signed=sdk.signTransaction(sdk.Transaction.deserializeFromSafeJSON(plan.unsignedJson),[key],true).serializeToSafeJSON();
  const checked=await f.review.validate({draftId:plan.draftId,signedJson:signed});assert.equal(checked.cryptographicSignaturesVerified,true);
  f.app.current='ef'.repeat(32);f.app.revision=2;await assert.rejects(()=>f.review.validate({draftId:plan.draftId,signedJson:signed}),/CURRENT_OWNER_AND_PARENT/);
});
test('UPDATE refuses non-owner, missing original payment, no-op, stale context and default-disabled service',async()=>{
  for(const change of [f=>f.args.address=treasuryAddress,f=>f.manifest.author_pubkey='00'.repeat(32),f=>f.base.length=0,f=>f.base[0].state='PENDING',f=>f.args.manifestId=root,f=>f.app.revision=2]){const f=fixture();change(f);await assert.rejects(()=>f.review.prepare(f.args));}
  const f=fixture();f.review.updatePolicy=null;await assert.rejects(()=>f.review.prepare(f.args),/UPDATE_PAYMENT_DISABLED/);
});
test('same parent UPDATE reservation is durable, blocks different candidate versions, and never reuses an old publish receipt',async()=>{
  const f=fixture(),plan=await f.review.prepare(f.args),signedJson=sdk.signTransaction(sdk.Transaction.deserializeFromSafeJSON(plan.unsignedJson),[key],true).serializeToSafeJSON(),validated=await f.review.validate({draftId:plan.draftId,signedJson});
  const dir=await fs.mkdtemp(path.resolve('lab/.local/update-payment-'));let writes=0;
  const options={file:path.join(dir,'receipts.json'),review:f.review,enabled:true,rpc:{async checkpoint(){return '22'.repeat(32);},async submit(){writes++;return {transactionId:validated.transactionId};}}};
  const book=new TestnetSubmissions(options);await book.load();f.review.existingPayment=plan=>book.existingIntent(plan);
  const args={draftId:plan.draftId,transactionId:validated.transactionId,confirmTestnetBroadcast:true};await book.send(args);await book.send(args);assert.equal(writes,1);
  await assert.rejects(()=>f.review.prepare({...f.args,manifestId:'ef'.repeat(32)}),/PAYMENT_ALREADY_TRACKED/);
  const restarted=new TestnetSubmissions(options);await restarted.load();assert.ok(restarted.existingIntent({address,manifestId:'ef'.repeat(32),billing:plan.billing}));
  assert.equal(samePaymentIntent({address,manifestId:next,billing:{operation:'PUBLISH'}},{address,manifestId:next,billing:plan.billing}),false);
  assert.equal(receiptMatchesPublication({manifestId:next,billing:plan.billing},next,{...f.intent,revision:3}),false);
});
test('large UPDATE price boundary is shared with the transaction builder without changing the same application intent',()=>{
  const f=fixture();assert.equal(updatePrice(100*1048576),10);assert.equal(updatePrice(100*1048576+1),50);
  const plan=prepareTestnetPayment({...f.snapshot,networkId:'testnet-10',address,treasuryAddress,poolAddress,manifestId:next,tier:'UPDATE',update:{...f.intent,sizeBytes:100*1048576+1}});
  assert.equal(plan.totalSompi,'5000000000');assert.equal(plan.treasurySompi,'250000000');assert.equal(plan.poolSompi,'4750000000');
  assert.throws(()=>updatePrice(500*1048576+1),/UPDATE_SIZE_LIMIT/);
});

test('signed stable alias changes only after a fresh matching UPDATE payment; old payments cannot fund a rollback',async()=>{
  const dir=await fs.mkdtemp(path.resolve('lab/.local/paid-owned-update-'));
  const registry=new OwnershipRegistry({file:path.join(dir,'ownership.json'),ownedAliases:true,domain:'http://127.0.0.1:5191',storage:{async manifest(){return {author_pubkey:author,files:[{name:'index.html',length:123,stripes:[{root:'33'.repeat(32)}]}]};}}});await registry.load();
  const authorize=challenge=>registry.authorize({challengeId:challenge.challengeId,author_pubkey:author,signature:sdk.signMessage({message:challenge.message,privateKey:key})});
  await authorize(await registry.challenge({operation:'CREATE',manifestId:root,author_pubkey:author,name:'Mesmo link'}));
  const initial=registry.apps()[0],challenge=await registry.challenge({operation:'UPDATE',rootManifestId:root,manifestId:next,author_pubkey:author});
  let checked={state:'PENDING',paymentConfirmed:false,verificationFresh:true};const submissions={receipts:[],async status(){return checked;}};
  registry.beforeAuthorize=body=>requireUpdatePayment(body,submissions);
  await assert.rejects(()=>authorize(challenge),/UPDATE_PAYMENT_REQUIRED/);assert.equal(registry.apps()[0].current,root);
  submissions.receipts.push({transactionId:'44'.repeat(32),manifestId:next,billing:{operation:'UPDATE',appId:initial.id,rootManifestId:root,previousManifestId:root,revision:2,author_pubkey:author}});
  await assert.rejects(()=>authorize(challenge),/NOT_CONFIRMED/);
  checked={state:'CONFIRMED',paymentConfirmed:true,verificationFresh:false};await assert.rejects(()=>authorize(challenge),/NOT_CONFIRMED/);
  checked={state:'CONFIRMED',paymentConfirmed:true,verificationFresh:true};await authorize(challenge);
  const updated=registry.apps()[0];assert.equal(updated.id,initial.id);assert.equal(updated.name,initial.name);assert.equal(updated.current,next);assert.equal(updated.revision,2);
  const rollback=await registry.challenge({operation:'UPDATE',rootManifestId:root,manifestId:root,author_pubkey:author});await assert.rejects(()=>authorize(rollback),/UPDATE_PAYMENT_REQUIRED/);assert.equal(registry.apps()[0].current,next);
});
