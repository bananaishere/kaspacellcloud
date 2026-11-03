import test from 'node:test';
import assert from 'node:assert/strict';
import {storageUsage,appUsage} from '../src/storage-usage.js';
const owner='ab'.repeat(32),wallet={publicKey:owner,network:'testnet-10'},publication=(id,sizeBytes,extra={})=>({id,sizeBytes,author_pubkey:owner,...extra});
test('UPDATE increases unique logical size; rollback only reclassifies current/history and never duplicates bytes',()=>{
 const app={current:'a',author_pubkey:owner,ownershipVerified:true,history:[{deploymentId:'a'}]},service={deployments:[publication('a',10)],apps:[app]};
 assert.equal(storageUsage(service,wallet).total,10);service.deployments.push(publication('b',30));app.current='b';app.history.push({deploymentId:'b'});
 assert.equal(storageUsage(service,wallet).total,40);assert.equal(storageUsage(service,wallet).current,30);assert.equal(storageUsage(service,wallet).previous,10);
 app.current='a';app.history.push({deploymentId:'a'});service.deployments.push(publication('a',10));
 const usage=storageUsage(service,wallet);assert.equal(usage.total,40);assert.equal(usage.current,10);assert.equal(usage.previous,30);assert.equal(usage.versions,2);assert.equal(appUsage(app,service.deployments).total,40);
});
test('usage scopes the owner, includes private encrypted sizes and pending content, and identifies unknown sizes',()=>{
 const service={deployments:[publication('public',10),publication('private',20,{mode:'vault'}),publication('pending',30),publication('unknown',undefined),publication('foreign',999,{author_pubkey:'cd'.repeat(32)})],apps:[]};
 const usage=storageUsage(service,wallet);assert.equal(usage.total,60);assert.equal(usage.publicBytes,40);assert.equal(usage.privateBytes,20);assert.equal(usage.other,60);assert.equal(usage.unknown,1);assert.equal(storageUsage(service,null).total,0);assert.equal(storageUsage(service,{...wallet,network:'mainnet'}).total,0);
});
