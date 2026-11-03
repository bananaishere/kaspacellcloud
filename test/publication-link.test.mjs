import test from 'node:test';
import assert from 'node:assert/strict';
import {publicationLabel,resolvePublicationHost} from '../lab/lib/publication-link.mjs';
const root='ab'.repeat(32),app={id:'owned-'+root.slice(0,48),rootManifestId:root,ownershipVerified:true,name:'Fotografias da viagem',current:'cd'.repeat(32)};
test('named gateway preserves the same origin across UPDATE and rollback and accepts old links',()=>{
  const label=publicationLabel(app);assert.match(label,/^app-fotografias-da-viage-[a-f0-9]{32}$/);assert.ok(label.length<=63);
  const updated={...app,current:'ef'.repeat(32),revision:2};assert.equal(publicationLabel(updated),label);
  for(const host of [label+'.localhost','app-'+app.id+'.localhost'])assert.equal(resolvePublicationHost([updated],host,'localhost'),updated);
  assert.equal(resolvePublicationHost([app],label+'.attacker.example','localhost'),undefined);
});
test('same display names remain isolated and hostile names cannot become host syntax',()=>{
  const other={...app,rootManifestId:'ef'.repeat(32),id:'owned-'+('ef'.repeat(24))};assert.notEqual(publicationLabel(app),publicationLabel(other));
  for(const name of ['<script>alert(1)</script>','../../secret?x=#','áéú','☁','x'.repeat(80)])assert.match(publicationLabel({...app,name}),/^app-[a-z0-9-]{1,20}-[a-f0-9]{32}$/);
  assert.throws(()=>resolvePublicationHost([app,{...app}],publicationLabel(app)+'.localhost','localhost'),/AMBIGUOUS/);
});
