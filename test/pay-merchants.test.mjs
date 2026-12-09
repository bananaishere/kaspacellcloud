import test from 'node:test';
import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
import {
  derivedWebhookSecret,
  merchantAddressPublicKey,
  merchantLoginMessage,
  merchantName,
  verifyMerchantSignature,
} from '../worker/pay-merchants.mjs';

// KIP-5 test vector 0: a real Schnorr signature over "Hello Kaspa!".
const publicKey = 'f9308a019258c31049344f85f89d5229b531c845836f99b08601f113bce036f9';
const signature = '40b9bb2be0ae02607279eda64015a8d86e3763279170340b8243f7ce5344d77aff1191598baf2fd26149cac3b4b12c2c433261c00834db6098cb172aa48ef522';

test('merchant login verifies a KIP-5 message signature', () => {
  assert.equal(verifyMerchantSignature({message: 'Hello Kaspa!', signature, publicKey}), true);
  assert.equal(verifyMerchantSignature({message: 'Hello Kaspa?', signature, publicKey}), false);
  assert.equal(verifyMerchantSignature({message: 'Hello Kaspa!', signature: '00'.repeat(64), publicKey}), false);
  assert.equal(verifyMerchantSignature({message: 'Hello Kaspa!', signature, publicKey: '00'.repeat(32)}), false);
});

test('merchant login message is deterministic and binds wallet, origin and expiry', () => {
  const body = {
    origin: 'https://kaspacell.cloud',
    address: 'kaspatest:qrcr94cg97wttesqe666c0tedchgsla8v0t0xtz36h0kq4c9sra7sg874r00y',
    publicKey,
    nonce: 'ab'.repeat(16),
    issuedAt: 1000,
    expiresAt: 2000,
  };
  assert.equal(merchantLoginMessage(body), [
    'KaspaCell Pay merchant login',
    'origin: https://kaspacell.cloud',
    'address: kaspatest:qrcr94cg97wttesqe666c0tedchgsla8v0t0xtz36h0kq4c9sra7sg874r00y',
    'publicKey: ' + publicKey,
    'nonce: ' + 'ab'.repeat(16),
    'issuedAt: 1000',
    'expiresAt: 2000',
  ].join('\n'));
  assert.equal(merchantLoginMessage({...body, expiresAt: 3000}).includes('expiresAt: 3000'), true);
});

test('merchant wallet must be a testnet address with that public key', () => {
  assert.equal(merchantAddressPublicKey('', publicKey), false);
  assert.equal(merchantAddressPublicKey('kaspa:qrcr94cg97wttesqe666c0tedchgsla8v0t0xtz36h0kq4c9sra7sg874r00y', publicKey), false);
  assert.equal(merchantAddressPublicKey('kaspatest:not-an-address', publicKey), false);
  assert.equal(merchantAddressPublicKey('kaspatest:qrcr94cg97wttesqe666c0tedchgsla8v0t0xtz36h0kq4c9sra7sg874r00y', '00'.repeat(32)), false);
});

test('merchant name is trimmed and bounded', () => {
  assert.equal(merchantName('  Loja   da   Maria  '), 'Loja da Maria');
  assert.equal(merchantName('', 'Comerciante'), 'Comerciante');
  assert.throws(() => merchantName('x'.repeat(81)), /INVALID_MERCHANT_NAME/);
});

test('each merchant gets a stable derived webhook secret', async () => {
  const expected = createHmac('sha256', 'master-secret').update('kaspacell-pay-webhook:mch_abc').digest('hex');
  assert.equal(await derivedWebhookSecret('master-secret', 'mch_abc'), expected);
  assert.equal(await derivedWebhookSecret('master-secret', 'mch_abc'), expected);
  assert.notEqual(await derivedWebhookSecret('master-secret', 'mch_other'), expected);
});
