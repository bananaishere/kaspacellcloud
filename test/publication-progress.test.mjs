import test from 'node:test';
import assert from 'node:assert/strict';
import {publicationProgress,publicationName,updateIntentForApp,requireCurrentUpdateIntent} from '../src/publication-progress.js';
import {readDrafts,saveDraft} from '../src/publication-drafts.js';
const id='ab'.repeat(32),author='cd'.repeat(32),draft={id,name:'Fotografias da viagem',fileName:'fotos.zip',author,appId:null,createdAt:1,paymentRequired:true,ownershipRequired:true};
const service={deployments:[{id,author_pubkey:author,files:[{name:'foto.png'}]}],apps:[]};
test('completion separates payment from authorship; uncertain or reorganized receipts remain trackable without another payment',()=>{
  assert.equal(publicationProgress(draft,service).stage,'payment');
  for(const state of ['SUBMISSION_UNKNOWN','PENDING','CHECK_UNAVAILABLE','REORGED']){
    const receipt={manifestId:id,state,transactionId:'ef'.repeat(32)},progress=publicationProgress(draft,service,[receipt]);
    assert.equal(progress.stage,'tracking');assert.equal(progress.receipt,receipt);assert.equal(progress.complete,false);
  }
  const confirmed={manifestId:id,state:'CONFIRMED'};
  assert.equal(publicationProgress(draft,service,[confirmed]).stage,'ownership');
  const app={rootManifestId:id,current:id,author_pubkey:author,ownershipVerified:true,history:[{deploymentId:id}]};
  assert.equal(publicationProgress(draft,{...service,apps:[app]},[confirmed]).complete,true);
  assert.equal(publicationProgress(draft,{...service,apps:[{...app,ownershipVerified:false}]},[confirmed]).complete,false);
  assert.equal(publicationProgress(draft,service,[{...confirmed,manifestId:'00'.repeat(32)}]).stage,'payment');
});
test('a completed CREATE remains in the library while its recorded payment is temporarily rechecked after reload',()=>{
  const app={rootManifestId:id,current:id,author_pubkey:author,ownershipVerified:true,history:[{deploymentId:id}]};
  const completedService={...service,apps:[app]},receipt={manifestId:id,transactionId:'ef'.repeat(32),lastConfirmed:{at:123,confirmations:166}};
  for(const state of ['RECHECK_REQUIRED','CHECK_UNAVAILABLE']){
    const progress=publicationProgress(draft,completedService,[{...receipt,state}]);
    assert.equal(progress.complete,true);assert.equal(progress.stage,'complete');assert.equal(progress.paymentDone,false);assert.equal(progress.historicalCompletion,true);
    assert.equal(publicationProgress(draft,service,[{...receipt,state}]).complete,false);
    assert.equal(publicationProgress(draft,{...completedService,apps:[{...app,author_pubkey:'00'.repeat(32)}]},[{...receipt,state}]).complete,false);
    assert.equal(publicationProgress(draft,completedService,[{...receipt,state,lastConfirmed:undefined}]).complete,false);
  }
  const fresh=publicationProgress(draft,completedService,[{...receipt,state:'CONFIRMED'}]);assert.equal(fresh.complete,true);assert.equal(fresh.paymentDone,true);
  for(const state of ['REORGED','PENDING','SUBMISSION_UNKNOWN'])assert.equal(publicationProgress(draft,completedService,[{...receipt,state}]).complete,false);
});
test('file-only workflow and names survive reload without persisting signatures, access codes or payment approvals',()=>{
  const data=new Map(),storage={getItem:key=>data.get(key),setItem:(key,value)=>data.set(key,value)};
  const file={...draft,author:null,ownershipRequired:false};saveDraft(storage,'instance',{...file,signature:'secret',approved:true,signedJson:'private',token:'secret'});
  const restored=readDrafts(storage,'instance');assert.deepEqual(restored,[file]);
  const fileService={deployments:[{id,files:[{name:'foto.png'}]}],apps:[]};
  assert.equal(publicationProgress(file,fileService,[{manifestId:id,state:'CONFIRMED'}]).complete,true);
  assert.equal(publicationProgress(file,fileService).complete,false);
  assert.equal(publicationName(id,fileService,restored),'Fotografias da viagem');
  assert.equal(publicationProgress(file,{...fileService,deployments:[]}).stage,'missing');
});
test('rollback cannot turn an already-authorized update into another authorship request or authorize a new rollback with old history',()=>{
  const next='ef'.repeat(32),appId='owned-'+id.slice(0,48),app={id:appId,rootManifestId:id,current:id,revision:3,author_pubkey:author,ownershipVerified:true,history:[{deploymentId:id},{deploymentId:next},{deploymentId:id}]};
  const updateIntent={operation:'UPDATE',appId,rootManifestId:id,previousManifestId:id,revision:2,author_pubkey:author};
  const update={...draft,id:next,appId,updateIntent},receipt={manifestId:next,state:'CONFIRMED',billing:updateIntent};
  const currentService={apps:[app],deployments:[...service.deployments,{id:next,author_pubkey:author}]};
  assert.equal(publicationProgress(update,currentService,[receipt]).complete,true);
  const stale=publicationProgress(update,currentService,[{...receipt,state:'CHECK_UNAVAILABLE'}]);assert.equal(stale.ownershipDone,true);assert.equal(stale.paymentDone,false);assert.equal(stale.stage,'tracking');
  for(const state of ['RECHECK_REQUIRED','CHECK_UNAVAILABLE']){
    const historical=publicationProgress(update,currentService,[{...receipt,state,lastConfirmed:{at:123,confirmations:166}}]);
    assert.equal(historical.complete,true);assert.equal(historical.stage,'complete');assert.equal(historical.paymentDone,false);assert.equal(historical.historicalCompletion,true);
  }
  for(const state of ['REORGED','PENDING','SUBMISSION_UNKNOWN'])assert.equal(publicationProgress(update,currentService,[{...receipt,state,lastConfirmed:{at:123,confirmations:166}}]).complete,false);
  assert.equal(publicationProgress(update,currentService,[{...receipt,state:'CHECK_UNAVAILABLE',lastConfirmed:{at:123,confirmations:1}}]).complete,false);
  assert.throws(()=>requireCurrentUpdateIntent(updateIntent,app),/Não repitas o pagamento/);
  const future=updateIntentForApp(app);assert.doesNotThrow(()=>requireCurrentUpdateIntent(future,app));
  const pending={...update,updateIntent:future};assert.equal(publicationProgress(pending,currentService,[{...receipt,billing:future}]).stage,'ownership');
  assert.equal(publicationProgress(pending,currentService,[receipt]).stage,'payment');
});
