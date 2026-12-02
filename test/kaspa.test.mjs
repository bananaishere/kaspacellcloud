import {test} from 'node:test';
import assert from 'node:assert/strict';
import {sdk as k,prepareTestnetPayment,validateSignedPaymentShape,validateSignedPaymentSignatures,requiredFeeForReview} from '../lab/kaspa/payment.mjs';
// Public deterministic test keys, fake outpoints. NEVER fund these addresses.
const key=new k.PrivateKey('01'.repeat(32)),address=key.toPublicKey().toAddress('testnet').toString();
const treasuryAddress=new k.PrivateKey('02'.repeat(32)).toPublicKey().toAddress('testnet').toString(),poolAddress=new k.PrivateKey('03'.repeat(32)).toPublicKey().toAddress('testnet').toString();
const args={networkId:'testnet-10',address,treasuryAddress,poolAddress,manifestId:'ab'.repeat(32),tier:'STANDARD',virtualDaaScore:'100',utxos:[{outpoint:{transactionId:'11'.repeat(32),index:0},amount:'100000000000',scriptPublicKey:k.payToAddressScript(address).toJSON(),blockDaaScore:'10',isCoinbase:false}]};
test('Kaspa WASM: all four tiers, exact 10/90 outputs, content commitment and integer accounting',()=>{
  for(const [tier,total] of Object.entries({MICRO:50,STANDARD:100,HEAVY:250,UPDATE:10})){
    const plan=prepareTestnetPayment({...args,tier}),tx=k.Transaction.deserializeFromSafeJSON(plan.unsignedJson);
    assert.equal(plan.totalSompi,String(BigInt(total)*100000000n));assert.equal(BigInt(plan.treasurySompi)+BigInt(plan.poolSompi),BigInt(plan.totalSompi));
    assert.equal(BigInt(plan.treasurySompi),BigInt(total)*10000000n);assert.equal(BigInt(plan.poolSompi),BigInt(total)*90000000n);
    assert.equal(tx.outputs[0].value,BigInt(plan.treasurySompi));assert.equal(tx.outputs[1].value,BigInt(plan.poolSompi));assert.equal(tx.outputs[2].value,BigInt(plan.changeSompi));
    assert.equal(tx.outputs.reduce((n,o)=>n+o.value,0n)+BigInt(plan.feeSompi),100000000000n);
    assert.equal(JSON.parse(Buffer.from(tx.payload,'hex').toString()).manifest,args.manifestId);assert.ok(BigInt(plan.mass)>0n);assert.equal(plan.chainVerified,false);assert.equal(plan.broadcastEnabled,false);
    const signed=k.signTransaction(tx,[key],true).serializeToSafeJSON();assert.equal(validateSignedPaymentShape(plan,signed).shapeVerified,true);
    const tampered=JSON.parse(signed);tampered.outputs[0].value='1';assert.throws(()=>validateSignedPaymentShape(plan,JSON.stringify(tampered)),/TRANSACTION_CHANGED/);
    assert.throws(()=>validateSignedPaymentShape(plan,plan.unsignedJson),/SIGNATURE_REQUIRED/);
  }
});
test('RPC fee is sompi per mass unit, preserves the SDK floor and still enforces the fee cap',()=>{
  const floor=prepareTestnetPayment({...args,feeRate:1});
  for(const feeRate of [2,100,200]){
    const plan=prepareTestnetPayment({...args,feeRate}),mass=BigInt(plan.mass),expected=mass*BigInt(feeRate)>BigInt(floor.feeSompi)?mass*BigInt(feeRate):BigInt(floor.feeSompi);
    assert.equal(BigInt(plan.feeSompi),expected);assert.equal(requiredFeeForReview(plan.unsignedJson,feeRate),expected);
  }
  const many=Array.from({length:32},(_,index)=>({...args.utxos[0],outpoint:{transactionId:'11'.repeat(32),index},amount:'500000000'}));
  assert.throws(()=>prepareTestnetPayment({...args,utxos:many,feeRate:1000}),/FEE_CAP_EXCEEDED/);
});
test('native Schnorr verification rejects forged, altered and replayed signatures and verifies every input',()=>{
  const sign=plan=>k.signTransaction(k.Transaction.deserializeFromSafeJSON(plan.unsignedJson),[key],true).serializeToSafeJSON();
  for(const tier of ['MICRO','STANDARD','HEAVY','UPDATE']){
    const plan=prepareTestnetPayment({...args,tier}),signed=sign(plan);
    assert.equal(validateSignedPaymentSignatures(plan,signed).cryptographicSignaturesVerified,true);
    for(const signature of ['00'.repeat(64),'ff'.repeat(64)]){
      const forged=JSON.parse(signed);forged.inputs[0].signatureScript='41'+signature+'01';
      assert.equal(validateSignedPaymentShape(plan,JSON.stringify(forged)).shapeVerified,true);
      assert.throws(()=>validateSignedPaymentSignatures(plan,JSON.stringify(forged)),/CRYPTOGRAPHIC_SIGNATURE_INVALID/);
    }
    const changed=JSON.parse(signed),sig=changed.inputs[0].signatureScript;
    changed.inputs[0].signatureScript=sig.slice(0,2)+(sig.slice(2,4)==='00'?'01':'00')+sig.slice(4);
    assert.throws(()=>validateSignedPaymentSignatures(plan,JSON.stringify(changed)),/CRYPTOGRAPHIC_SIGNATURE_INVALID/);
    const other=prepareTestnetPayment({...args,tier,manifestId:'cd'.repeat(32)}),replayed=JSON.parse(signed);
    replayed.inputs[0].signatureScript=JSON.parse(sign(other)).inputs[0].signatureScript;
    assert.throws(()=>validateSignedPaymentSignatures(plan,JSON.stringify(replayed)),/CRYPTOGRAPHIC_SIGNATURE_INVALID/);
  }
  const multi=prepareTestnetPayment({...args,utxos:[0,1].map(index=>({...args.utxos[0],outpoint:{...args.utxos[0].outpoint,index},amount:'6000000000'}))});
  const signed=sign(multi),result=validateSignedPaymentSignatures(multi,signed);assert.equal(result.verifiedInputCount,2);assert.equal(result.broadcastEnabled,false);
  const swapped=JSON.parse(signed);[swapped.inputs[0].signatureScript,swapped.inputs[1].signatureScript]=[swapped.inputs[1].signatureScript,swapped.inputs[0].signatureScript];
  assert.throws(()=>validateSignedPaymentSignatures(multi,JSON.stringify(swapped)),/CRYPTOGRAPHIC_SIGNATURE_INVALID/);
  const forgedSecond=JSON.parse(signed);forgedSecond.inputs[1].signatureScript='41'+'00'.repeat(64)+'01';
  assert.throws(()=>validateSignedPaymentSignatures(multi,JSON.stringify(forgedSecond)),/CRYPTOGRAPHIC_SIGNATURE_INVALID/);
});
test('Kaspa drafts reject mainnet, mainnet treasury, duplicate/unconfirmed UTXOs and insufficient funds',()=>{
  assert.throws(()=>prepareTestnetPayment({...args,networkId:'mainnet'}),/TESTNET_ONLY/);
  const mainnet=key.toPublicKey().toAddress('mainnet').toString();assert.throws(()=>prepareTestnetPayment({...args,treasuryAddress:mainnet}),/TESTNET/);
  assert.throws(()=>prepareTestnetPayment({...args,utxos:[args.utxos[0],args.utxos[0]]}),/DUPLICATE/);
  assert.throws(()=>prepareTestnetPayment({...args,utxos:[{...args.utxos[0],blockDaaScore:'101'}]}),/UNCONFIRMED/);
  assert.throws(()=>prepareTestnetPayment({...args,utxos:[{...args.utxos[0],amount:'1'}]}),/MORE_CONFIRMED/);
  assert.throws(()=>prepareTestnetPayment({...args,manifestId:'abcd'}),/INVALID_MANIFEST/);
  assert.throws(()=>prepareTestnetPayment({...args,feeRate:0}),/INVALID_FEE/);
});
