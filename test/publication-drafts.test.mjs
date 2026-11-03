import test from 'node:test';
import assert from 'node:assert/strict';
import {readDrafts,saveDraft,removeDraft,visibleDrafts,draftIsApplied} from '../src/publication-drafts.js';
const draft={id:'ab'.repeat(32),name:'Fotos da viagem',fileName:'imagens.zip',author:'cd'.repeat(32),appId:null,createdAt:1};
function memory(){const data=new Map();return {getItem:key=>data.get(key)||null,setItem:(key,value)=>data.set(key,value)};}
test('publication drafts resume in the same service only and store metadata without file bytes, challenges or signatures',()=>{
  const storage=memory();saveDraft(storage,'instance-1',{...draft,signature:'do not persist',challenge:{},bytes:[1,2],accessToken:'do not persist'});
  assert.deepEqual(readDrafts(storage,'instance-1'),[draft]);assert.deepEqual(readDrafts(storage,'instance-2'),[]);
  saveDraft(storage,'instance-1',{...draft,name:'Nome revisto'});assert.equal(readDrafts(storage,'instance-1').length,1);assert.equal(readDrafts(storage,'instance-1')[0].name,'Nome revisto');
  assert.deepEqual(removeDraft(storage,'instance-1',draft.id),[]);assert.deepEqual(readDrafts({getItem:()=>'{bad json'},'instance-1'),[]);
  assert.deepEqual(readDrafts({getItem:()=>JSON.stringify([{...draft,author:'invalid'}])},'instance-1'),[]);
  assert.throws(()=>saveDraft(storage,'instance-1',{...draft,name:' '}),/INVALID/);
});
test('draft metadata cannot mark an upload complete; completion requires a verified matching author and application history',()=>{
  const service={deployments:[{id:draft.id,author_pubkey:draft.author}],apps:[]};assert.equal(visibleDrafts([draft],service).length,1);
  const app={id:'owned-'+draft.id.slice(0,48),rootManifestId:draft.id,current:draft.id,ownershipVerified:false,author_pubkey:draft.author,history:[{deploymentId:draft.id}]};
  service.apps=[app];assert.equal(visibleDrafts([draft],service).length,1);
  app.ownershipVerified=true;app.author_pubkey='ef'.repeat(32);assert.equal(draftIsApplied(draft,[app]),false);
  app.author_pubkey=draft.author;assert.equal(visibleDrafts([draft],service).length,0);
  service.deployments[0].author_pubkey='ef'.repeat(32);service.apps=[];assert.equal(visibleDrafts([draft],service).length,0);
});
test('an update to a historical version stays resumable until it becomes the current verified version',()=>{
  const appId='owned-'+draft.id.slice(0,48),update={...draft,appId},app={id:appId,rootManifestId:draft.id,ownershipVerified:true,author_pubkey:draft.author,current:'ef'.repeat(32),history:[{deploymentId:draft.id},{deploymentId:'ef'.repeat(32)}]};
  assert.equal(draftIsApplied(update,[app]),false);app.current=draft.id;assert.equal(draftIsApplied(update,[app]),true);
  assert.equal(draftIsApplied({...update,appId:'owned-'+'00'.repeat(24)},[app]),false);
});
test('a completed paid UPDATE stays completed after rollback and reload, while a future rollback needs its own exact revision',()=>{
  const root=draft.id,next='ef'.repeat(32),appId='owned-'+root.slice(0,48);
  const updateIntent={operation:'UPDATE',appId,rootManifestId:root,previousManifestId:root,revision:2,author_pubkey:draft.author};
  const update={...draft,id:next,appId,updateIntent,paymentRequired:true};
  const app={id:appId,rootManifestId:root,current:root,revision:3,ownershipVerified:true,author_pubkey:draft.author,history:[{deploymentId:root},{deploymentId:next},{deploymentId:root}]};
  const storage=memory();saveDraft(storage,'instance',update);const restored=readDrafts(storage,'instance')[0];
  assert.equal(draftIsApplied(restored,[app]),true);
  const future={...restored,updateIntent:{...updateIntent,revision:4}};assert.equal(draftIsApplied(future,[app]),false);
  const wrongParent={...restored,updateIntent:{...updateIntent,previousManifestId:'00'.repeat(32)}};assert.equal(draftIsApplied(wrongParent,[app]),false);
  for(const modified of [{...app,author_pubkey:'00'.repeat(32)},{...app,ownershipVerified:false},{...app,history:app.history.slice(1)},{...app,rootManifestId:'00'.repeat(32)}])assert.equal(draftIsApplied(restored,[modified]),false);
});
