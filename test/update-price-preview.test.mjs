import test from 'node:test';
import assert from 'node:assert/strict';
import {updatePricePreview,simulateUpdatePrice} from '../src/update-price-preview.js';
const id='ab'.repeat(32),author='cd'.repeat(32),app={ownershipVerified:true,author_pubkey:author,rootManifestId:id,history:[{deploymentId:id}]},wallet={publicKey:author,network:'testnet-10'},receipts=[{manifestId:id,state:'CONFIRMED',tier:'MICRO'}],MiB=1024*1024;
test('proposed UPDATE size bands use total new version bytes, include exactly 100 MiB and cannot enable billing',()=>{
  for(const bytes of [0,4*MiB,100*MiB])assert.equal(simulateUpdatePrice(bytes).priceKas,10);
  for(const bytes of [100*MiB+1,250*MiB,500*MiB]){assert.equal(simulateUpdatePrice(bytes).priceKas,50);assert.equal(simulateUpdatePrice(bytes).paymentsEnabled,false);}
  for(const bytes of [-1,NaN,Infinity,5*1024**3+1])assert.equal(simulateUpdatePrice(bytes).blocked,true);
});
test('UPDATE preview retains the stable application and a fixed 10 price when a version grows or shrinks across tiers',()=>{
  for(const sizeBytes of [0,2*MiB,4*MiB,5*MiB]){const quote=updatePricePreview({app,wallet,receipts,sizeBytes});assert.equal(quote.priceKas,10);assert.equal(quote.kind,'update');assert.equal(quote.paymentsEnabled,false);}
  const quote=updatePricePreview({app,wallet,receipts,sizeBytes:8*MiB});assert.equal(quote.priceKas,10);assert.equal(quote.kind,'update');assert.equal(quote.newTier,'STANDARD');assert.equal(quote.operation,'UPDATE');
  const reduced=updatePricePreview({app,wallet,receipts:[{...receipts[0],tier:'STANDARD'}],sizeBytes:2*MiB});assert.equal(reduced.priceKas,10);assert.equal(reduced.paidTier,'STANDARD');
});
test('UPDATE simulation refuses a non-owner, missing confirmations, unrelated receipts and pilot oversize; it cannot authorize a payment',()=>{
  for(const override of [{wallet:null},{wallet:{...wallet,network:'mainnet'}},{wallet:{...wallet,publicKey:'00'.repeat(32)}},{receipts:[]},{receipts:[{...receipts[0],state:'SUBMITTED'}]},{receipts:[{...receipts[0],manifestId:'ef'.repeat(32)}]},{sizeBytes:5*1024**3+1}]){
    const quote=updatePricePreview({app,wallet,receipts,sizeBytes:2*MiB,...override});assert.equal(quote.blocked,true);assert.equal(quote.paymentsEnabled,false);
  }
});
