import test from 'node:test';
import assert from 'node:assert/strict';
import {sdk as k} from '../lab/kaspa/payment.mjs';
import {paymentEngine} from '../protocol/payment-engine.js';
import {verifyOrbitReview} from '../src/wallet-verifier.js';
import {NETWORKS} from '../protocol/network.js';

const key=new k.PrivateKey('05'.repeat(32)),address=key.toPublicKey().toAddress('testnet').toString();
const projectId='ab'.repeat(16),treasury=NETWORKS['testnet-10'].treasury,engine=paymentEngine(k);
const plan=()=>{
 const value=engine.prepareOrbitPayment({networkId:'testnet-10',address,treasuryAddress:treasury,projectId,utxos:[{outpoint:{transactionId:'33'.repeat(32),index:0},amount:'30000000000',scriptPublicKey:k.payToAddressScript(new k.Address(address)).toJSON(),blockDaaScore:'10',isCoinbase:false}],virtualDaaScore:100,feeRate:1});
 return {...value,anchor:'aa'.repeat(32),chainVerified:true,expiresAt:Date.now()+120000};
};
test('the browser verifies the Orbit payment before the wallet signs it',()=>{
 const value=plan(),expected={projectId,address,treasuryAddress:treasury,totalSompi:'25000000000'};
 assert.equal(verifyOrbitReview(value,expected).totalSompi,'25000000000');
 assert.throws(()=>verifyOrbitReview({...value,totalSompi:'24900000000'},expected),/ORBIT_PAYMENT_CONTEXT_CHANGED/);
 assert.throws(()=>verifyOrbitReview({...value,treasuryAddress:'kaspatest:qqdcf32k0vfxgsyet5ldt246q4jaw8scx3sysx0lnstlt6w4m5rc7tsx6em34'},expected),/ORBIT_PAYMENT_CONTEXT_CHANGED/);
 assert.throws(()=>verifyOrbitReview({...value,expiresAt:Date.now()-1},expected),/ORBIT_REVIEW_EXPIRED/);
});
