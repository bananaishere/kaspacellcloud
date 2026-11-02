import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {sdk} from '../lab/kaspa/payment.mjs';
import {Storage} from '../lab/lib/storage.mjs';
import {OwnershipRegistry} from '../lab/lib/ownership.mjs';
import {OwnershipReplica,OwnershipPropagation,verifyOwnershipState,extendsOwnership,ownershipHead} from '../lab/lib/ownership-sync.mjs';

// Public unfunded fixture, no wallet APIs or blockchain connections.
const key=new sdk.PrivateKey('01'.repeat(32)),pub=key.toPublicKey().toString().slice(-64);
const snapshot=book=>({version:1,domain:book.domain,instanceId:book.instanceId,records:structuredClone(book.records)});
async function fixture(){
  const parent=path.resolve('lab/.local');await fs.mkdir(parent,{recursive:true});const root=await fs.mkdtemp(path.join(parent,'ownership-sync-'));
  const storage=new Storage({async put(){}},path.join(root,'manifests')),options={file:path.join(root,'authority.json'),storage,domain:'http://127.0.0.1:5191',ownedAliases:true,now:()=>1000},book=new OwnershipRegistry(options);await book.load();
  const first=await storage.publish({'index.html':Buffer.from('v1')},{author_pubkey:pub}),second=await storage.publish({'index.html':Buffer.from('v2')},{author_pubkey:pub}),third=await storage.publish({'index.html':Buffer.from('alternative')},{author_pubkey:pub});
  async function authorize(target,manifestId,operation){const c=await target.challenge({operation,manifestId,rootManifestId:first.id,author_pubkey:pub,name:'fixture'});await target.authorize({challengeId:c.challengeId,author_pubkey:pub,signature:sdk.signMessage({message:c.message,privateKey:key})});}
  await authorize(book,first.id,'CREATE');const bootstrap=snapshot(book);await authorize(book,second.id,'UPDATE');
  return {root,storage,book,first,second,third,options,bootstrap,latest:snapshot(book),authorize};
}

test('state replica verifies compatible signed extensions, persists restart, ignores forged states and refuses rollback',async()=>{
  const f=await fixture();let source=f.latest;
  const cluster={async getOwnership(){return structuredClone(source);}},file=path.join(f.root,'replica/state.json'),replica=new OwnershipReplica({cluster,storage:f.storage,file,bootstrap:f.bootstrap});
  await replica.load();await replica.refresh();assert.equal(replica.apps()[0].current,f.second.id);
  source=f.bootstrap;await replica.refresh();assert.equal(replica.apps()[0].revision,2);
  source=structuredClone(f.latest);source.records[1].signature='00'.repeat(64);await assert.rejects(()=>replica.refresh(),/SOURCES_UNAVAILABLE/);assert.equal(replica.apps()[0].revision,2);
  source=f.latest;const restarted=new OwnershipReplica({cluster,storage:f.storage,file,bootstrap:f.bootstrap});await restarted.load();assert.equal(restarted.apps()[0].current,f.second.id);assert.equal((await restarted.refresh()).validSources,6);
  assert.equal(extendsOwnership(f.latest,f.bootstrap),false);
  const missing=structuredClone(f.latest);missing.records.shift();await assert.rejects(()=>verifyOwnershipState(missing,f.storage),/ORIGINAL_AUTHOR_OR_CURRENT_REVISION_REQUIRED/);
});

test('two valid conflicting author updates trigger a durable alarm, never timestamp based selection',async()=>{
  const f=await fixture(),forkFile=path.join(f.root,'fork.json');await fs.writeFile(forkFile,JSON.stringify(f.bootstrap));
  const fork=new OwnershipRegistry({...f.options,file:forkFile});await fork.load();await f.authorize(fork,f.third.id,'UPDATE');const alternative=snapshot(fork);
  await verifyOwnershipState(alternative,f.storage);const file=path.join(f.root,'fork-replica/state.json'),replica=new OwnershipReplica({cluster:{async getOwnership(id){return id%2?alternative:f.latest;}},storage:f.storage,file,bootstrap:f.bootstrap});
  await replica.load();await assert.rejects(()=>replica.refresh(),/STATE_FORK/);assert.throws(()=>replica.apps(),/STATE_FORK/);await assert.rejects(()=>replica.refresh(),/STATE_FORK/);
  const restart=new OwnershipReplica({cluster:{},storage:f.storage,file,bootstrap:f.bootstrap});await assert.rejects(()=>restart.load(),/STATE_FORK/);assert.equal((JSON.parse(await fs.readFile(file+'.conflict.json','utf8'))).error,'OWNERSHIP_STATE_FORK');
});

test('offline peer propagation remains pending and retry copies the original proof without signing again',async()=>{
  const f=await fixture();let offline=true,calls=0;const stored=new Map(),sender=new OwnershipPropagation({ownership:f.book,cluster:{async putOwnership(id,instanceId,value){calls++;assert.equal(instanceId,f.book.instanceId);if(offline&&id>=3)throw Error('offline');await verifyOwnershipState(value,f.storage);stored.set(id,value);}}});
  let result=await sender.push();assert.equal(result.acknowledged,3);assert.equal(result.pending,true);
  offline=false;result=await sender.push();assert.equal(result.acknowledged,6);assert.equal(result.pending,false);assert.equal(calls,12);
  for(const value of stored.values())assert.deepEqual(value.records,f.latest.records);
});

test('failed replica persistence cannot publish an uncommitted active version',async()=>{
  const f=await fixture(),parent=path.join(f.root,'not-a-directory');await fs.writeFile(parent,'fixture');
  const replica=new OwnershipReplica({cluster:{async getOwnership(){return f.latest;}},storage:f.storage,file:path.join(parent,'state.json'),bootstrap:f.bootstrap});
  replica.snapshot=f.bootstrap;replica.book=await verifyOwnershipState(f.bootstrap,f.storage);
  await assert.rejects(()=>replica.refresh());assert.equal(replica.apps()[0].revision,1);assert.equal(replica.snapshot.records.length,1);
});

test('head exchange avoids unchanged transfers but unsigned header hints cannot authorize a new state',async()=>{
  const f=await fixture();let reads=0,source=f.bootstrap;
  const cluster={async getOwnershipHead(){return {...ownershipHead(source),records:999999};},async getOwnership(){reads++;return source;}};
  const replica=new OwnershipReplica({cluster,storage:f.storage,file:path.join(f.root,'heads/state.json'),bootstrap:f.bootstrap});await replica.load();await replica.refresh();assert.equal(reads,0);
  source=structuredClone(f.latest);source.records[1].body.merkleRoot='ff'.repeat(32);await assert.rejects(()=>replica.refresh(),/SOURCES_UNAVAILABLE/);assert.equal(reads,6);assert.equal(replica.apps()[0].revision,1);
  source=f.latest;await replica.refresh();assert.equal(replica.apps()[0].revision,2);const before=reads;await replica.refresh();assert.equal(reads,before);
});

test('missing cell recovery must finish before a reconciled head becomes active',async()=>{
  const f=await fixture();let fail=true,calls=0;const replica=new OwnershipReplica({cluster:{async getOwnership(){return f.latest;}},storage:f.storage,file:path.join(f.root,'cells/state.json'),bootstrap:f.bootstrap,reconcile:async()=>{calls++;if(fail)throw Error('MISSING_CELLS');return {repaired:3};}});
  await replica.load();await assert.rejects(()=>replica.refresh(),/MISSING_CELLS/);assert.equal(replica.apps()[0].revision,1);
  fail=false;await replica.refresh();assert.equal(replica.apps()[0].revision,2);assert.equal(replica.lastReconciliation.repaired,3);assert.equal(calls,2);
});

test('author signed timestamp regression is refused; timestamps never override ancestry',async()=>{
  const f=await fixture(),regression=structuredClone(f.latest),record=regression.records[1];
  record.body.issuedAt=500;record.body.expiresAt=120500;record.acceptedAt=500;
  record.signature=sdk.signMessage({message:'Kaspa CellCloud ownership authorization\n'+JSON.stringify(record.body),privateKey:key});
  await assert.rejects(()=>verifyOwnershipState(regression,f.storage),/OWNERSHIP_TIMESTAMP_REGRESSION/);
  assert.equal((await verifyOwnershipState(f.latest,f.storage)).apps()[0].revision,2);
});
