import test from 'node:test';
import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
import {normalizeSession, publicSession, signWebhook, verifyTransaction} from '../worker/pay-sessions.mjs';

const env = {PAY_MERCHANT_NAME: 'Demo Store'};
const id = 'pay_' + '1'.repeat(24);
const session = {
  id,
  merchant_address: 'kaspatest:merchant',
  amount_sompi: '100000000',
  reference: 'ORDER-1',
  description: 'Digital product',
  delivery_type: 'text',
  delivery_value: 'Delivery',
  payload: 'cellcloud-pay:' + id,
  txid: 'ab'.repeat(32),
  status: 'submitted',
  confirmations: 0,
  paid_sompi: null,
  reason: null,
  watcher: 'api',
  created_at: 1,
  expires_at: 1000000,
  confirmed_at: null,
  checked_at: null,
};

test('pay sessions normalize amounts, references and deliveries', () => {
  const value = normalizeSession({
    amountSompi: '250000000',
    reference: ' ORDER-2 ',
    description: 'Product',
    delivery: {type: 'text', value: 'Thanks'},
    expiresIn: 600,
  });
  assert.deepEqual(value, {
    amountSompi: '250000000',
    reference: 'ORDER-2',
    description: 'Product',
    items: [],
    delivery: {type: 'text', value: 'Thanks'},
    expiresIn: 600,
    webhookUrl: null,
    merchantAddress: null,
  });
  assert.throws(() => normalizeSession({amountSompi: '1', description: 'x', delivery: {type: 'text', value: 'x'}, webhookUrl: 'http://example.com'}), /INVALID_WEBHOOK_URL/);
  assert.throws(() => normalizeSession({amountSompi: '1', description: 'x', delivery: {type: 'text', value: 'x'}, merchantAddress: 'kaspa:not-testnet'}), /INVALID_MERCHANT_ADDRESS/);
  assert.throws(() => normalizeSession({amountSompi: '0', description: 'x', delivery: {type: 'text', value: 'x'}}), /INVALID_AMOUNT/);
  assert.throws(() => normalizeSession({amountSompi: '1', description: '', delivery: {type: 'text', value: 'x'}}), /INVALID_DESCRIPTION/);
  assert.throws(() => normalizeSession({amountSompi: '1', description: 'x', delivery: {type: 'link', value: 'javascript:alert(1)'}}), /INVALID_DELIVERY/);
});

test('pay sessions support multiple items with quantities and totals', () => {
  const value = normalizeSession({
    description: 'Cart',
    items: [
      {name: 'Game A', quantity: 2, unitAmountSompi: '100000000'},
      {name: 'Game B', quantity: 3, unitAmountSompi: '50000000'},
    ],
    delivery: {type: 'text', value: 'Thanks'},
  });
  assert.equal(value.amountSompi, '350000000');
  assert.equal(value.items.length, 2);
  assert.deepEqual(value.items[0], {
    name: 'Game A',
    quantity: 2,
    unitAmountSompi: '100000000',
    amountSompi: '200000000',
  });
  assert.equal(value.items[1].amountSompi, '150000000');
  assert.equal(normalizeSession({
    description: 'Cart',
    amountSompi: '350000000',
    items: value.items,
    delivery: {type: 'text', value: 'Thanks'},
  }).amountSompi, '350000000');
  assert.throws(() => normalizeSession({
    description: 'Cart',
    amountSompi: '1',
    items: value.items,
    delivery: {type: 'text', value: 'Thanks'},
  }), /AMOUNT_ITEMS_MISMATCH/);
  assert.throws(() => normalizeSession({
    description: 'Cart',
    items: [{name: 'Bad', quantity: 0, unitAmountSompi: '1'}],
    delivery: {type: 'text', value: 'Thanks'},
  }), /INVALID_ITEM_QUANTITY/);
  assert.throws(() => normalizeSession({
    description: 'Cart',
    items: new Array(21).fill({name: 'X', quantity: 1, unitAmountSompi: '1'}),
    delivery: {type: 'text', value: 'Thanks'},
  }), /TOO_MANY_ITEMS/);
});

test('pay sessions expose a delivery only after confirmation', () => {  const pending = publicSession(session, env);
  assert.equal(pending.merchantName, 'Demo Store');
  assert.equal(pending.deliveryUrl, null);
  assert.equal(pending.amountTkas, '1 tKAS');
  const confirmed = publicSession({...session, status: 'confirmed', confirmed_at: 5}, env);
  assert.equal(confirmed.deliveryUrl, `/api/pay/delivery/${id}`);
  assert.equal(confirmed.confirmedAt, 5);
});

test('pay session watcher validates payload, merchant, amount and depth', () => {
  const transaction = {
    transaction_id: session.txid,
    is_accepted: true,
    payload: Buffer.from(session.payload, 'utf8').toString('hex'),
    accepting_block_blue_score: 100,
    outputs: [{amount: 100000000, script_public_key_address: session.merchant_address}],
  };
  assert.deepEqual(verifyTransaction({transaction, session, currentBlueScore: 105, requiredConfirmations: 1}), {
    state: 'confirmed', confirmations: 5, paidSompi: '100000000',
  });
  assert.deepEqual(verifyTransaction({transaction: {...transaction, payload: Buffer.from('other').toString('hex')}, session, currentBlueScore: 105, requiredConfirmations: 1}), {
    state: 'invalid', reason: 'PAYLOAD_MISMATCH', confirmations: 0,
  });
  assert.deepEqual(verifyTransaction({transaction: {...transaction, outputs: []}, session, currentBlueScore: 105, requiredConfirmations: 1}), {
    state: 'invalid', reason: 'OUTPUT_MISMATCH', confirmations: 0,
  });
});

test('webhook signatures match the merchant HMAC contract', async () => {
  const body = JSON.stringify({event: 'payment.confirmed', session: {id}});
  const expected = createHmac('sha256', 'merchant-secret').update(body).digest('hex');
  assert.equal(await signWebhook('merchant-secret', body), expected);
});
