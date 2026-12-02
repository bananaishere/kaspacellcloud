import {test} from 'node:test';
import assert from 'node:assert/strict';
import {sdk as k,prepareTestnetPayment} from '../lab/kaspa/payment.mjs';
import {analyseFiles} from '../protocol/manifest.js';
import {NETWORKS} from '../protocol/network.js';
import {verifyRecoveredReceipt} from '../src/peer-recovery.js';
const key=new k.PrivateKey('01'.repeat(32)),address=key.toPublicKey().toAddress('testnet').toString(),author=key.toPublicKey().toString().slice(-64);
async function fixture(){
 const publication=await analyseFiles([new File(['Public recovery fixture'],'notes.txt')],{author}),config=NETWORKS['testnet-10'];
 const plan={...prepareTestnetPayment({networkId:'testnet-10',address,treasuryAddress:config.treasury,poolAddress:config.pool,manifestId:publication.id,sizeBytes:publication.sizeBytes,tier:'MICRO',virtualDaaScore:'100',utxos:[{outpoint:{transactionId:'11'.repeat(32),index:0},amount:'100000000000',scriptPublicKey:k.payToAddressScript(address).toJSON(),blockDaaScore:'10',isCoinbase:false}]}),mode:'RPC_TESTNET_DRAFT',chainVerified:true,expiresAt:1,billing:{operation:'PUBLISH',manifestId:publication.id,tier:'MICRO',sizeBytes:publication.sizeBytes}};
 const tx=k.Transaction.deserializeFromSafeJSON(plan.unsignedJson),signed=k.signTransaction(tx,[key],true),signedJson=signed.serializeToSafeJSON();tx.free();signed.free();
 return {restored:{address,manifest:publication.manifest,plan,signedJson,transactionId:plan.transactionId,state:'CONFIRMED',submissionIntentAt:1},record:{address,network:'testnet-10',id:publication.id},wallet:{address,network:'testnet-10',publicKey:author}};
}
test('expired historical payment review remains readable without renewing the stored authority to submit',async()=>{
 const {restored,record,wallet}=await fixture(),before=JSON.stringify(restored);
 const result=verifyRecoveredReceipt(restored,record,wallet);assert.equal(result.expected.manifestId,record.id);assert.equal(JSON.stringify(restored),before);assert.equal(restored.plan.expiresAt,1);
 restored.state='SIGNED';assert.doesNotThrow(()=>verifyRecoveredReceipt(restored,record,wallet));
 delete restored.submissionIntentAt;assert.throws(()=>verifyRecoveredReceipt(restored,record,wallet));
 restored.recoveryReadOnly=true;assert.doesNotThrow(()=>verifyRecoveredReceipt(restored,record,wallet));delete restored.recoveryReadOnly;
 restored.plan.expiresAt=Date.now()+120000;assert.doesNotThrow(()=>verifyRecoveredReceipt(restored,record,wallet));
});
test('historical recovery still rejects changed accounts, unsigned receipts, modified outputs and another transaction ID',async()=>{
 const {restored,record,wallet}=await fixture();assert.throws(()=>verifyRecoveredReceipt(restored,record,{...wallet,address:'kaspatest:other'}),/WALLET_CHANGED/);
 assert.throws(()=>verifyRecoveredReceipt({...restored,transactionId:'ff'.repeat(32)},record,wallet),/TRANSACTION_ID_CHANGED/);
 assert.throws(()=>verifyRecoveredReceipt({...restored,signedJson:null},record,wallet));
 const changed=JSON.parse(restored.signedJson);changed.outputs[0].value='1';assert.throws(()=>verifyRecoveredReceipt({...restored,signedJson:JSON.stringify(changed)},record,wallet));
});
test('historical 95/5 receipts remain readable after the 90/10 change',async()=>{
 const {restored,record,wallet}=await fixture(),plan=restored.plan,total=BigInt(plan.totalSompi);
 plan.split='95/5';plan.treasurySompi=String(total*5n/100n);plan.poolSompi=String(total-BigInt(plan.treasurySompi));
 for(const [target,field] of [[plan,'unsignedJson'],[restored,'signedJson']]){const tx=JSON.parse(target[field]);tx.outputs[0].value=plan.treasurySompi;tx.outputs[1].value=plan.poolSompi;target[field]=JSON.stringify(tx);}
 const result=verifyRecoveredReceipt(restored,record,wallet);
 assert.equal(result.expected.split,'95/5');
});
