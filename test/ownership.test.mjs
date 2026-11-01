import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {sdk} from '../lab/kaspa/payment.mjs';
import {OwnershipRegistry} from '../lab/lib/ownership.mjs';
import {Storage} from '../lab/lib/storage.mjs';
const key=new sdk.PrivateKey('01'.repeat(32)),other=new sdk.PrivateKey('02'.repeat(32)),pub=key.toPublicKey().toString().slice(-64),otherPub=other.toPublicKey().toString().slice(-64);
async function fixture(){const parent=path.join(import.meta.dirname,'../lab/.local');await fs.mkdir(parent,{recursive:true});const root=await fs.mkdtemp(path.join(parent,'ownership-')),storage=new Storage({async put(){}},path.join(root,'manifests'));let now=1000;const options={file:path.join(root,'ownership.json'),storage,domain:'http://127.0.0.1:5190',now:()=>now};const book=new OwnershipRegistry(options);await book.load();const first=await storage.publish({'index.html':Buffer.from('original')},{author_pubkey:pub}),next=await storage.publish({'index.html':Buffer.from('updated')},{author_pubkey:pub}),rogue=await storage.publish({'index.html':Buffer.from('updated')},{author_pubkey:otherPub}),legacy=await storage.publish({'index.html':Buffer.from('legacy')});return {book,options,storage,first,next,rogue,legacy,advance:ms=>now+=ms};}
const sign=(challenge,privateKey=key)=>({challengeId:challenge.challengeId,author_pubkey:challenge.author_pubkey,signature:sdk.signMessage({message:challenge.message,privateKey})});
test('signed creation and UPDATE bind author_pubkey, original Merkle root, current parent and persistent history',async()=>{
  const f=await fixture(),creation=await f.book.challenge({operation:'CREATE',manifestId:f.first.id,author_pubkey:pub});
  const root=await f.book.authorize(sign(creation));assert.equal(root.author_pubkey,pub);assert.equal(root.revision,1);assert.equal(root.stableAliasChanged,false);
  const update=await f.book.challenge({operation:'UPDATE',rootManifestId:f.first.id,manifestId:f.next.id,author_pubkey:pub});const changed=await f.book.authorize(sign(update));assert.equal(changed.revision,2);assert.equal(changed.originalMerkleRoot,root.originalMerkleRoot);assert.equal(changed.currentManifestId,f.next.id);assert.equal(changed.paymentEnabled,false);
  const reloaded=new OwnershipRegistry(f.options);await reloaded.load();assert.deepEqual(reloaded.state(),f.book.state());await assert.rejects(()=>reloaded.authorize(sign(update)),/EXPIRED_OR_USED/);
});
test('ownership refuses legacy claims, wrong authors, forged signatures, stale challenges and mainnet',async()=>{
  const f=await fixture();await assert.rejects(()=>f.book.challenge({operation:'CREATE',manifestId:f.legacy.id,author_pubkey:pub}),/LEGACY/);
  await assert.rejects(()=>f.book.challenge({operation:'CREATE',manifestId:f.first.id,author_pubkey:otherPub}),/AUTHOR_KEY/);
  await assert.rejects(()=>f.book.challenge({operation:'CREATE',manifestId:f.first.id,author_pubkey:pub,networkId:'mainnet'}),/TESTNET_ONLY/);
  const creation=await f.book.challenge({operation:'CREATE',manifestId:f.first.id,author_pubkey:pub});await assert.rejects(()=>f.book.authorize(sign(creation,other)),/SIGNATURE_INVALID/);assert.equal(f.book.state().records,0);await f.book.authorize(sign(creation));
  await assert.rejects(()=>f.book.challenge({operation:'UPDATE',rootManifestId:f.first.id,manifestId:f.rogue.id,author_pubkey:otherPub}),/ORIGINAL_AUTHOR/);
  const update=await f.book.challenge({operation:'UPDATE',rootManifestId:f.first.id,manifestId:f.next.id,author_pubkey:pub});f.advance(120001);await assert.rejects(()=>f.book.authorize(sign(update)),/EXPIRED_OR_USED/);
});
test('concurrent updates, replayed signatures and tampered durable proofs fail closed',async()=>{
  const f=await fixture(),create=await f.book.challenge({operation:'CREATE',manifestId:f.first.id,author_pubkey:pub});await f.book.authorize(sign(create));
  const a=await f.book.challenge({operation:'UPDATE',rootManifestId:f.first.id,manifestId:f.next.id,author_pubkey:pub}),b=await f.book.challenge({operation:'UPDATE',rootManifestId:f.first.id,manifestId:f.next.id,author_pubkey:pub});
  await assert.rejects(()=>f.book.authorize({...sign(a),challengeId:b.challengeId}),/SIGNATURE_INVALID/);
  await f.book.authorize(sign(a));await assert.rejects(()=>f.book.authorize(sign(b)),/CURRENT_REVISION/);
  const data=JSON.parse(await fs.readFile(f.options.file,'utf8'));data.records[0].body.author_pubkey=otherPub;await fs.writeFile(f.options.file,JSON.stringify(data));await assert.rejects(()=>new OwnershipRegistry(f.options).load(),/CONTENT_CHANGED/);
});
