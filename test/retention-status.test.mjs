import test from 'node:test';
import assert from 'node:assert/strict';
import {ed25519} from '@noble/curves/ed25519.js';
import {bytesToHex,hexToBytes} from '@noble/hashes/utils.js';
import {hash} from '../protocol/integrity.js';
import {signRetentionReceipt} from '../protocol/retention-receipt.js';
import {checkRetention,retentionEvidence} from '../src/retention-status.js';

const secret=hexToBytes('21'.repeat(32));
const publicKey=bytesToHex(ed25519.getPublicKey(secret));
const nodeId=hash(hexToBytes(publicKey));
const now=Date.now();
const record={id:'ab'.repeat(32),transactionId:'cd'.repeat(32),network:'testnet-10',url:'ws://127.0.0.1:6251/peer',nodeId};
const metadata={merkleRoot:'ef'.repeat(32)};

function factoryFor({complete=true,node=nodeId,error}={}){
 return ({url,pin})=>({
  async connect(){},
  async request(operation,args){
   assert.equal(operation,'retentionReceipt');
   assert.equal(args.manifestId,record.id);
   if(error)throw Error(error);
   return signRetentionReceipt({network:'testnet-10',nodeId:node,publicKey,secret,now:()=>now},{
    manifestId:record.id,transactionId:record.transactionId,merkleRoot:metadata.merkleRoot,
    checkedAt:now,nonce:args.nonce,cells:3,complete,
   });
  },
  close(){},
 });
}

test('a valid retention proof is verified and kept for export',async()=>{
 const report=await checkRetention(record,metadata,{clientFactory:factoryFor({complete:true})});
 assert.equal(report.verified,1);
 assert.equal(report.complete,1);
 assert.equal(report.partial,0);
 assert.equal(report.manifestId,record.id);
 assert.equal(report.merkleRoot,metadata.merkleRoot);
 assert.equal(report.nodes[0].cells,3);
 assert.equal(report.nodes[0].receipt.body.complete,true);
});

test('a placement proof is reported as partial',async()=>{
 const report=await checkRetention(record,metadata,{clientFactory:factoryFor({complete:false})});
 assert.equal(report.verified,1);
 assert.equal(report.complete,0);
 assert.equal(report.partial,1);
});

test('a receipt from another node is rejected',async()=>{
 const report=await checkRetention(record,metadata,{clientFactory:factoryFor({node:'12'.repeat(32)})});
 assert.equal(report.verified,0);
 assert.equal(report.nodes[0].error,'INVALID_RETENTION_RECEIPT');
});

test('a node error leaves the report without a proof',async()=>{
 const report=await checkRetention(record,metadata,{clientFactory:factoryFor({error:'RETENTION_RATE_LIMIT'})});
 assert.equal(report.verified,0);
 assert.equal(report.nodes[0].error,'RETENTION_RATE_LIMIT');
});

test('evidence contains only verified signed receipts',async()=>{
 const report=await checkRetention(record,metadata,{clientFactory:factoryFor()});
 report.nodes.push({url:'ws://other',nodeId:'34'.repeat(32),verified:false,error:'TIMEOUT'});
 const evidence=retentionEvidence(report,{network:record.network,manifestId:record.id,transactionId:record.transactionId,merkleRoot:metadata.merkleRoot});
 assert.equal(evidence.protocol,'cellcloud-retention-evidence');
 assert.equal(evidence.version,1);
 assert.equal(evidence.nodes.length,1);
 assert.equal(evidence.nodes[0].nodeId,nodeId);
 assert.match(evidence.note,/Not a payment/);
});

test('retention needs a transaction and a Merkle root',async()=>{
 await assert.rejects(()=>checkRetention(record,{}, {clientFactory:factoryFor()}),/RETENTION_RECEIPT_REQUIRED/);
});
