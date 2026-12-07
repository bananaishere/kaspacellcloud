import test from 'node:test';
import assert from 'node:assert/strict';
import {sdk as k, prepareDirectPayment, verifyDirectReview, validateDirectPayment} from '../lab/kaspa/payment.mjs';
import {WalletConnection} from '../src/wallets.js';

const key = new k.PrivateKey('01'.repeat(32));
const address = key.toPublicKey().toAddress('testnet').toString();
const merchantAddress = new k.PrivateKey('02'.repeat(32)).toPublicKey().toAddress('testnet').toString();
const payload = 'cellcloud-pay:pay_test';
const utxos = [{
  outpoint: {transactionId: '11'.repeat(32), index: 0},
  amount: '100000000000',
  scriptPublicKey: k.payToAddressScript(address).toJSON(),
  blockDaaScore: '10',
  isCoinbase: false,
}];
const args = {networkId: 'testnet-10', address, merchantAddress, amountSompi: '100000000', payload, virtualDaaScore: '100', utxos};
const expected = {address, merchantAddress, amountSompi: '100000000', payload};

test('direct payment plan pays the merchant exactly and keeps change with the buyer', () => {
  const plan = prepareDirectPayment(args);
  assert.equal(plan.mode, 'DIRECT_TESTNET_DRAFT');
  assert.equal(plan.merchantAddress, merchantAddress);
  assert.equal(plan.amountSompi, '100000000');
  assert.equal(plan.totalSompi, '100000000');
  assert.equal(plan.payloadHex, Buffer.from(payload, 'utf8').toString('hex'));
  assert.ok(BigInt(plan.feeSompi) > 0n);
  assert.ok(BigInt(plan.changeSompi) > 0n);
  assert.deepEqual(verifyDirectReview(plan, expected), {
    verified: true,
    totalSompi: '100000000',
    feeSompi: plan.feeSompi,
  });
  const signed = k.signTransaction(k.Transaction.deserializeFromSafeJSON(plan.unsignedJson), [key], true).serializeToSafeJSON();
  const validated = validateDirectPayment(plan, signed, expected);
  assert.equal(validated.shapeVerified, true);
  assert.equal(validated.cryptographicSignaturesVerified, true);
});

test('direct payment review rejects a changed merchant, amount, payload or address', () => {
  const plan = prepareDirectPayment(args);
  for (const change of [
    {merchantAddress: address},
    {amountSompi: '99999999'},
    {payload: 'cellcloud-pay:other'},
    {address: merchantAddress},
  ]) {
    assert.throws(() => verifyDirectReview(plan, {...expected, ...change}), /DIRECT_PAYMENT_CONTEXT_CHANGED|INVALID/);
  }
});

test('direct payment plan requires a distinct merchant, payload and confirmed funds', () => {
  assert.throws(() => prepareDirectPayment({...args, merchantAddress: address}), /DISTINCT_PAYMENT_ADDRESSES_REQUIRED/);
  assert.throws(() => prepareDirectPayment({...args, payload: ''}), /INVALID_PAYMENT_PAYLOAD/);
  assert.throws(() => prepareDirectPayment({...args, utxos: []}), /INVALID_UTXO_SET/);
  assert.throws(() => prepareDirectPayment({...args, utxos: [{...utxos[0], amount: '1000000'}]}), /MORE_CONFIRMED_TEST_KAS_REQUIRED/);
});

test('Kaspire can sign a direct PSKT and the result validates against the reviewed plan', async () => {
  const provider = {
    isKaspire: true,
    request: async ({method, params}) => {
      switch (method) {
        case 'requestAccounts':
        case 'getAccounts':
          return [address];
        case 'getNetwork':
          return 'testnet-10';
        case 'getPublicKey':
          return key.toPublicKey().toString().slice(-64);
        case 'signPskt':
          assert.equal(params.submitTransaction, false);
          assert.equal(params.psktTransactionJson, plan.unsignedJson);
          return {psktTransactionJson: k.signTransaction(k.Transaction.deserializeFromSafeJSON(params.psktTransactionJson), [key], true).serializeToSafeJSON()};
        default:
          throw Error('UNEXPECTED_KASPIRE_METHOD:' + method);
      }
    },
  };
  const connection = new WalletConnection({kaspire: provider});
  await connection.connect('kaspire');
  const plan = prepareDirectPayment(args);
  assert.doesNotThrow(() => verifyDirectReview(plan, expected));
  const response = await connection.requestSignature(() => provider.request({
    method: 'signPskt',
    params: {psktTransactionJson: plan.unsignedJson, signInputs: plan.signInputs, submitTransaction: false},
  }));
  const signed = response.psktTransactionJson;
  const validated = validateDirectPayment(plan, signed, expected);
  assert.equal(validated.cryptographicSignaturesVerified, true);
  await assert.rejects(() => connection.requestSignature(() => provider.request({
    method: 'signPskt',
    params: {psktTransactionJson: plan.unsignedJson, signInputs: plan.signInputs, submitTransaction: true},
  })), /./);
});
