import test from 'node:test';
import assert from 'node:assert/strict';
import {hexPayload, isTxid, newOrderId, orderPayload, publicOrder, verifyTransaction} from '../pay-demo/lib.mjs';

const txid='ab'.repeat(32);
const order={id:'pay_'+'1'.repeat(24),txid,payload:orderPayload('pay_'+'1'.repeat(24)),amountSompi:'100000000',merchantAddress:'kaspatest:merchant'};
const transaction={transaction_id:txid,is_accepted:true,payload:hexPayload(order.payload),accepting_block_blue_score:100,outputs:[{amount:100000000,script_public_key_address:order.merchantAddress}]};

test('pay demo creates deterministic order payloads and validates txids',()=>{
 const id=newOrderId();
 assert.match(id,/^pay_[a-f0-9]{24}$/);
 assert.equal(orderPayload(id),'cellcloud-pay:'+id);
 assert.equal(isTxid(txid),true);
 assert.equal(isTxid('nope'),false);
 assert.equal(hexPayload('cellcloud-pay:test'),Buffer.from('cellcloud-pay:test').toString('hex'));
});

test('pay demo confirms only a matching accepted payment with enough depth',()=>{
 assert.deepEqual(verifyTransaction({transaction,order,currentBlueScore:100,requiredConfirmations:1}),{state:'accepted',confirmations:0,paidSompi:'100000000'});
 assert.deepEqual(verifyTransaction({transaction,order,currentBlueScore:100,requiredConfirmations:0}),{state:'confirmed',confirmations:0,paidSompi:'100000000'});
 assert.deepEqual(verifyTransaction({transaction,order,currentBlueScore:103,requiredConfirmations:2}),{state:'confirmed',confirmations:3,paidSompi:'100000000'});
 assert.deepEqual(verifyTransaction({transaction,order,confirmations:4,requiredConfirmations:2}),{state:'confirmed',confirmations:4,paidSompi:'100000000'});
});

test('pay demo rejects wrong payload, wrong merchant and underpayment',()=>{
 const wrongPayload={...transaction,payload:hexPayload('cellcloud-pay:other')};
 assert.deepEqual(verifyTransaction({transaction:wrongPayload,order,currentBlueScore:103,requiredConfirmations:1}),{state:'invalid',reason:'PAYLOAD_MISMATCH',confirmations:0});
 const wrongMerchant={...transaction,outputs:[{amount:100000000,script_public_key_address:'kaspatest:other'}]};
 assert.deepEqual(verifyTransaction({transaction:wrongMerchant,order,currentBlueScore:103,requiredConfirmations:1}),{state:'invalid',reason:'OUTPUT_MISMATCH',confirmations:0});
 const underpaid={...transaction,outputs:[{amount:99999999,script_public_key_address:order.merchantAddress}]};
 assert.deepEqual(verifyTransaction({transaction:underpaid,order,currentBlueScore:103,requiredConfirmations:1}),{state:'invalid',reason:'OUTPUT_MISMATCH',confirmations:0});
 const overpaid={...transaction,outputs:[{amount:150000000,script_public_key_address:order.merchantAddress}]};
 assert.equal(verifyTransaction({transaction:overpaid,order,currentBlueScore:103,requiredConfirmations:1}).state,'confirmed');
});

test('pay demo treats unaccepted transactions as submitted',()=>{
 assert.deepEqual(verifyTransaction({transaction:{...transaction,is_accepted:false},order,currentBlueScore:103,requiredConfirmations:1}),{state:'submitted',reason:'NOT_ACCEPTED',confirmations:0});
 assert.deepEqual(verifyTransaction({transaction:null,order,currentBlueScore:103,requiredConfirmations:1}),{state:'submitted',reason:'TX_NOT_FOUND',confirmations:0});
});

test('pay demo public order hides watcher internals and only links delivery when confirmed',()=>{
 const base={...order,productId:'p',productName:'Product',status:'accepted',confirmations:2,createdAt:1,expiresAt:2,verificationAt:3,checkedAt:4};
 const accepted=publicOrder(base);
 assert.equal(accepted.deliveryUrl,null);
 assert.equal(accepted.verificationAt,undefined);
 assert.equal(accepted.checkedAt,undefined);
 const confirmed=publicOrder({...base,status:'confirmed',confirmedAt:5});
 assert.equal(confirmed.deliveryUrl,'/delivery/'+order.id);
 assert.equal(confirmed.confirmedAt,5);
});
