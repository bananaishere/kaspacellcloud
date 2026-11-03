import test from 'node:test';
import assert from 'node:assert/strict';
import {walletView,walletReceipts} from '../src/wallet-view.js';
test('wallet personal view isolates author, public library, verified aliases and payer receipts without changing network status',()=>{
 const alice='ab'.repeat(32),bob='cd'.repeat(32),nodes=[{online:true}],service={nodes,deployments:[{id:'a',author_pubkey:alice},{id:'v',author_pubkey:alice,mode:'vault'},{id:'b',author_pubkey:bob},{id:'old'}],apps:[{current:'a',author_pubkey:alice,ownershipVerified:true},{current:'v',author_pubkey:alice,ownershipVerified:true},{current:'b',author_pubkey:bob,ownershipVerified:true},{current:'a',author_pubkey:bob,ownershipVerified:true},{current:'a',author_pubkey:alice}]};
 const wallet={publicKey:alice,address:'alice',network:'testnet-10'},view=walletView(service,wallet,{publicOnly:true});assert.deepEqual(view.deployments.map(d=>d.id),['a']);assert.equal(view.apps.length,1);assert.equal(view.nodes,nodes);
 assert.deepEqual(walletView(service,{...wallet,publicKey:bob}).deployments.map(d=>d.id),['b']);assert.deepEqual(walletView(service,wallet).deployments.map(d=>d.id),['a','v']);
 for(const account of [null,{...wallet,network:'mainnet'},{...wallet,publicKey:null}]){assert.equal(walletView(service,account).deployments.length,0);assert.equal(walletView(service,account).apps.length,0);}
 const receipts=[{address:'alice',transactionId:'first'},{address:'bob',transactionId:'other'}];assert.deepEqual(walletReceipts(receipts,wallet).map(r=>r.transactionId),['first']);assert.deepEqual(walletReceipts(receipts,null),[]);assert.equal(service.deployments.length,4);
});
