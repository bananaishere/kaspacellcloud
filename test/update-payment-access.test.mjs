import test from 'node:test';
import assert from 'node:assert/strict';
import {updatePaymentAccess,originalPaymentDraft} from '../src/update-payment-access.js';
import {publicationProgress,receiptMatchesPublication} from '../src/publication-progress.js';
const author='ab'.repeat(32),root='cd'.repeat(32),candidate='ef'.repeat(32);
const wallet={publicKey:author,address:'kaspatest:owner',network:'testnet-10'};
const app={id:'owned-'+root.slice(0,48),name:'An image',author_pubkey:author,ownershipVerified:true,rootManifestId:root,current:root,history:[{deploymentId:root}]};
const paid={manifestId:root,address:wallet.address,state:'CONFIRMED',billing:{operation:'PUBLISH'}};
test('UPDATE distinguishes unpaid originals, recorded receipts and another account without treating a prior confirmation as current',()=>{
  assert.equal(updatePaymentAccess(app,wallet,[]).action,'review');
  assert.equal(updatePaymentAccess(app,wallet,[paid]).blocked,false);
  for(const state of ['SUBMITTED','CHECK_UNAVAILABLE','RECHECK_REQUIRED']){
    const result=updatePaymentAccess(app,wallet,[{...paid,state,lastConfirmed:{at:1}}]);
    assert.equal(result.blocked,true);assert.equal(result.action,'track');assert.equal(result.receipt.manifestId,root);
  }
  const other=updatePaymentAccess(app,wallet,[{...paid,address:'kaspatest:someone-else'}]);assert.equal(other.blocked,true);assert.equal(other.action,undefined);
  for(const wrong of [null,{...wallet,network:'mainnet'},{...wallet,publicKey:'00'.repeat(32)}])assert.equal(updatePaymentAccess(app,wrong,[paid]).action,undefined);
  assert.equal(updatePaymentAccess(app,wallet,[{...paid,billing:{operation:'UPDATE'}}]).blocked,true);
  assert.equal(updatePaymentAccess(app,wallet,[{...paid,manifestId:candidate}]).blocked,true);
});
test('initial payment recovery reviews the stored original as PUBLISH, preserves the pending UPDATE and never requests a new upload',()=>{
  const original={id:root,author_pubkey:author,mode:'drive',files:[{name:'old.jpg'}]},service={deployments:[original],apps:[app]};
  const pending={id:candidate,appId:app.id,updateIntent:{operation:'UPDATE',appId:app.id},fileName:'different-name.zip'};
  const saved=structuredClone(pending),draft=originalPaymentDraft(app,service,updatePaymentAccess(app,wallet,[]),123);
  assert.equal(draft.id,root);assert.equal(draft.appId,null);assert.equal(draft.updateIntent,undefined);assert.equal(draft.ownershipRequired,false);
  assert.equal(receiptMatchesPublication(paid,draft.id,draft.updateIntent),true);
  assert.equal(publicationProgress(draft,service,[paid]).complete,true);
  assert.deepEqual(pending,saved);
  assert.throws(()=>originalPaymentDraft(app,{deployments:[{...original,author_pubkey:'00'.repeat(32)}]},{},123),/original/);
});
