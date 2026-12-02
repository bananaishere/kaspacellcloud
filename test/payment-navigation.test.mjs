import test from 'node:test';
import assert from 'node:assert/strict';
import {prepareLinkedPayment,confirmedGatewayUrl,paymentAddressConflict} from '../src/payment-navigation.js';
import {sdk,prepareTestnetPayment} from '../lab/kaspa/payment.mjs';
const address=n=>new sdk.PrivateKey(n.repeat(32)).toPublicKey().toAddress('testnet').toString(),owner=address('01'),treasury=address('02'),pool=address('03'),manifestId='ab'.repeat(32);
const publication={id:manifestId,recommendedTier:'MICRO',sizeBytes:1000,url:'http://'+manifestId.slice(0,32)+'.localhost:6071/'};
const config={rpcConfigured:true,destinationsConfigured:true,treasuryAddress:treasury,poolAddress:pool};
function plan(){return {...prepareTestnetPayment({networkId:'testnet-10',address:owner,treasuryAddress:treasury,poolAddress:pool,manifestId,tier:'MICRO',virtualDaaScore:'100',utxos:[{outpoint:{transactionId:'11'.repeat(32),index:0},amount:'100000000000',scriptPublicKey:sdk.payToAddressScript(owner).toJSON(),blockDaaScore:'10',isCoinbase:false}]}),mode:'RPC_TESTNET_DRAFT',chainVerified:true,expiresAt:Date.now()+120000,billing:{operation:'PUBLISH',manifestId,tier:'MICRO',sizeBytes:1000}};}
test('linked Deploy prepares exactly the stored publication and 90/10 review without requesting signing or broadcast',async()=>{
  const calls=[],connection={async current(){return {address:owner,network:'testnet-10'};},signReview(){assert.fail('MUST_NOT_SIGN');}},request=async(route,expected)=>{calls.push(route);assert.equal(expected.manifestId,manifestId);assert.equal(expected.tier,'MICRO');return plan();};
  const result=await prepareLinkedPayment({connection,request,publication,config});assert.deepEqual(calls,['kaspa/prepare']);assert.equal(result.plan.treasurySompi,'500000000');assert.equal(result.plan.poolSompi,'4500000000');
});
test('treasury and pool accounts cannot prepare a payment: explain the recipient collision before requesting a transaction',async()=>{
  for(const address of [treasury,pool]){
    let requests=0;const connection={async current(){return {address,network:'testnet-10'};},signReview(){assert.fail('MUST_NOT_SIGN');}};
    await assert.rejects(()=>prepareLinkedPayment({connection,request:async()=>{requests++;assert.fail('MUST_NOT_PREPARE');},publication,config}),/conta ligada/);
    assert.equal(requests,0);assert.match(paymentAddressConflict(address,config),/outro|outra/);
  }
  assert.equal(paymentAddressConflict(owner,config),'');
});
test('linked review refuses mainnet, wallet changes and altered output accounting',async()=>{
  let reads=0;const request=async()=>plan(),connection={async current(){return {network:'testnet-10',address:++reads===1?owner:pool};}};
  await assert.rejects(()=>prepareLinkedPayment({connection,request,publication,config}),/carteira mudou/);
  let called=false;await assert.rejects(()=>prepareLinkedPayment({connection:{async current(){return {network:'mainnet',address:owner};}},request:async()=>{called=true;return plan();},publication,config}),/TESTNET_WALLET_REQUIRED/);assert.equal(called,false);
  await assert.rejects(()=>prepareLinkedPayment({connection:{async current(){return {network:'testnet-10',address:owner};}},request:async()=>({...plan(),treasurySompi:'1'}),publication,config}));
});
test('gateway receipt link requires current RPC confirmation and the matching immutable publication origin',()=>{
  const now=Date.now(),receipt={state:'CONFIRMED',paymentConfirmed:true,verificationFresh:true,checkedAt:now,manifestId};assert.equal(confirmedGatewayUrl(receipt,[publication],now),publication.url);
  for(const changed of [{state:'SUBMITTED'},{state:'ACCEPTED'},{paymentConfirmed:false},{verificationFresh:false},{checkedAt:now-30001},{manifestId:'cd'.repeat(32)}])assert.equal(confirmedGatewayUrl({...receipt,...changed},[publication],now),null);
  for(const url of ['javascript:alert(1)','https://evil.example/','http://user:secret@'+manifestId.slice(0,32)+'.localhost:6071/'])assert.equal(confirmedGatewayUrl(receipt,[{...publication,url}],now),null);
});

test('confirmed receipt accepts only the configured HTTPS bridge resolver and exact manifest label',()=>{
  const now=Date.now(),receipt={state:'CONFIRMED',paymentConfirmed:true,verificationFresh:true,checkedAt:now,manifestId},base='https://bridge.trycloudflare.com',url=base+'/gateway/'+manifestId.slice(0,32)+'/';
  assert.equal(confirmedGatewayUrl(receipt,[{...publication,url}],now,base),url);
  for(const wrong of [url.replace('/gateway/','/other/'),url.replace(base,'https://evil.example'),url.replace(manifestId.slice(0,32),'cd'.repeat(16))])assert.equal(confirmedGatewayUrl(receipt,[{...publication,url:wrong}],now,base),null);
  assert.equal(confirmedGatewayUrl({...receipt,verificationFresh:false},[{...publication,url}],now,base),null);
});
