import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PER_PUBLICATION_SOMPI, MONTHLY_SOMPI, MONTHLY_DAYS, TREASURY_ADDRESS, OWNER_RE,
  sompiToKas, pricingConfig, encodeSubscriptionPayload, parseSubscriptionPayload, hexToBytes,
  isSubscriptionActive, subscriptionState,
} from '../js/pricing.js';

const OWNER = 'kaspatest:qqrlyjmkdgpn9fy2j2e8re0ljepctel89uf4e4adclslj0jcd7wexnlsewd5v';

test('pricing constants: 0.70 KAS per publication, 19.90 KAS / 30 days promo and a valid testnet treasury', () => {
  assert.equal(sompiToKas(PER_PUBLICATION_SOMPI), '0.7');
  assert.equal(sompiToKas(MONTHLY_SOMPI), '19.9');
  assert.equal(MONTHLY_DAYS, 30);
  assert.ok(OWNER_RE.test(TREASURY_ADDRESS));
  assert.ok(OWNER_RE.test(OWNER));
  assert.deepEqual(pricingConfig(), {
    network: 'testnet-10', currency: 'tKAS', perPublicationSompi: '70000000', monthlySompi: '1990000000',
    monthlyDays: 30, monthlyPromo: true, treasury: TREASURY_ADDRESS,
  });
});

test('monthly payment payload binds the owner, days and price and rejects tampering', () => {
  const bytes = encodeSubscriptionPayload({owner: OWNER, nonce: 'abcd1234'});
  const parsed = parseSubscriptionPayload(bytes);
  assert.deepEqual(parsed, {kind: 'monthly', owner: OWNER, days: 30, priceSompi: '1990000000', nonce: 'abcd1234'});
  assert.equal(parseSubscriptionPayload(new TextEncoder().encode('KCP1|monthly|kaspatest:bad|30|1|abcd')), null);
  assert.equal(parseSubscriptionPayload(new TextEncoder().encode('KCL1|monthly|' + OWNER + '|30|1990000000|abcd1234')), null);
  assert.equal(parseSubscriptionPayload(new Uint8Array()), null);
  assert.throws(() => encodeSubscriptionPayload({owner: 'kaspa:invalid'}), /INVALID_OWNER/);
  assert.deepEqual(hexToBytes('4b435031'), new TextEncoder().encode('KCP1'));
  assert.equal(hexToBytes('zz'), null);
});

test('subscription state is active only while expiresAt is in the future', () => {
  const now = 1700000000000;
  assert.equal(isSubscriptionActive(null, now), false);
  assert.equal(isSubscriptionActive({expiresAt: now - 1}, now), false);
  assert.equal(isSubscriptionActive({expiresAt: now + 1}, now), true);
  assert.equal(isSubscriptionActive({expiresAt: now + 1000, active: false}, now), false);
  const active = subscriptionState(OWNER, {expiresAt: now + 5000, lastTxid: 'a'.repeat(64)}, now);
  assert.equal(active.active, true); assert.equal(active.plan, 'monthly'); assert.equal(active.expiresAt, now + 5000);
  assert.equal(active.treasury, TREASURY_ADDRESS); assert.equal(active.currency, 'tKAS');
  const expired = subscriptionState(OWNER, {expiresAt: now - 5000}, now);
  assert.equal(expired.active, false); assert.equal(expired.plan, null);
  assert.equal(subscriptionState(OWNER, null, now).active, false);
});
