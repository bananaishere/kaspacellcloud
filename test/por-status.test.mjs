import test from 'node:test';
import assert from 'node:assert/strict';
import {ed25519} from '@noble/curves/ed25519.js';
import {bytesToHex,hexToBytes} from '@noble/hashes/utils.js';
import {N} from '../protocol/codec.js';
import {hash,merkle,utf8} from '../protocol/integrity.js';
import {porPositions,signPorReceipt} from '../protocol/por.js';
import {checkPor,porEvidence} from '../src/por-status.js';

const secret=hexToBytes('51'.repeat(32));
const publicKey=bytesToHex(ed25519.getPublicKey(secret));
const nodeId=hash(hexToBytes(publicKey));
const now=Date.now();
const record={id:'ab'.repeat(32),transactionId:'cd'.repeat(32),network:'testnet-10',url:'ws://127.0.0.1:6251/peer',nodeId};
const bytes=new Map(),stripes=[];
for(let stripeIndex=0;stripeIndex<2;stripeIndex++){
 const digests=[];
 for(let shard=0;shard<N;shard++){
  const value=utf8('cell-'+stripeIndex+'-'+shard);
  digests.push(hash(value));bytes.set(stripeIndex*N+shard,value);
 }
 stripes.push({digests,root:merkle(digests)});
}
const metadata={entries:[{stripes}],merkleRoot:merkle(stripes.map(stripe=>stripe.root)),sizeBytes:1};
const store={network:'testnet-10',nodeId,publicKey,secret,now:()=>now};

function factoryFor({corrupt=false,error}={}){
 return () => ({
  async connect(){},
  async request(operation,args){
   assert.equal(operation,'por');
   if(error)throw Error(error);
   const positions=porPositions(metadata,record.id,args.nonce);
   const samples=positions.map(({index,digest,root,proof,stripeProof})=>({index,digest,root,proof,stripeProof}));
   const receipt=signPorReceipt(store,{manifestId:record.id,transactionId:record.transactionId,merkleRoot:metadata.merkleRoot,checkedAt:now,nonce:args.nonce,cells:N*2,samples});
   const cells=positions.map(position=>({index:position.index,bytes:Buffer.from(corrupt?utf8('wrong'):bytes.get(position.index)).toString('base64')}));
   return {receipt,cells};
  },
  close(){},
 });
}

test('a valid sampled proof is verified and kept for export',async()=>{
 const report=await checkPor(record,metadata,{clientFactory:factoryFor()});
 assert.equal(report.verified,1);
 assert.equal(report.cells,N*2);
 assert.equal(report.samples,4);
 assert.equal(report.nodes[0].receipt.body.protocol,'cellcloud-por-receipt');
});

test('corrupted cell bytes are rejected',async()=>{
 const report=await checkPor(record,metadata,{clientFactory:factoryFor({corrupt:true})});
 assert.equal(report.verified,0);
 assert.equal(report.nodes[0].error,'INVALID_POR_RECEIPT');
});

test('an older node without the PoR operation reports its error',async()=>{
 const report=await checkPor(record,metadata,{clientFactory:factoryFor({error:'UNKNOWN_PEER_OPERATION'})});
 assert.equal(report.verified,0);
 assert.equal(report.nodes[0].error,'UNKNOWN_PEER_OPERATION');
});

test('PoR evidence uses the v2 retention-evidence envelope',async()=>{
 const report=await checkPor(record,metadata,{clientFactory:factoryFor()});
 const evidence=porEvidence(report,{network:record.network,manifestId:record.id,transactionId:record.transactionId,merkleRoot:metadata.merkleRoot});
 assert.equal(evidence.protocol,'cellcloud-retention-evidence');
 assert.equal(evidence.version,2);
 assert.equal(evidence.retention.length,0);
 assert.equal(evidence.por.length,1);
 assert.equal(evidence.por[0].nodeId,nodeId);
 assert.equal(evidence.cells,N*2);
});

test('PoR needs a transaction and a Merkle root',async()=>{
 await assert.rejects(()=>checkPor(record,{}, {clientFactory:factoryFor()}),/POR_RECEIPT_REQUIRED/);
});
