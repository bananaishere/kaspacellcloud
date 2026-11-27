import { createHash, generateKeyPairSync, sign } from 'node:crypto';
import assert from 'node:assert/strict';
import test from 'node:test';
import { checkOperator, createMailStatus } from '../api/mail-operators.mjs';
import { createMailRegistrationCache, currentMailOrigin, discoverMailProfiles, isPublicAddress } from '../scripts/mail-operator-registry.mjs';

const { publicKey, privateKey } = generateKeyPairSync('ed25519');
const publicKeyText = publicKey.export({ type: 'spki', format: 'der' }).toString('base64');
const profile = {
  version: 1, network: 'testnet-10', name: 'Example',
  url: 'https://mail.example.net/kasmail/v1/',
  id: createHash('sha256').update('Kasmail node identity\n' + publicKeyText).digest('hex'),
  publicKey: publicKeyText,
};
const issue = (kind, user, body) => ({
  state: 'open', title: `[Testnet ${kind}] Example`, user: { id: user },
  body: '```json\n' + JSON.stringify(body) + '\n```',
});
const file = issue('node', 42, {
  version: 1, networkId: 'testnet-10', name: 'Example',
  url: 'wss://mail.example.net/peer', nodeId: '12'.repeat(32),
});
const mail = issue('mail', 42, profile);

test('discovers matching open registrations, and preserves a last good GitHub read', async () => {
  const { version, network, ...expected } = profile;
  const candidates = [{ ...expected, host: 'mail.example.net' }];
  assert.deepEqual(discoverMailProfiles([file, mail]), candidates);
  assert.deepEqual(discoverMailProfiles([file, issue('mail', 7, profile)]), []);
  assert.deepEqual(discoverMailProfiles([file, issue('mail', 42, { ...profile, url: profile.url + '?x=1' })]), []);
  let now = 1000, requests = 0;
  const load = createMailRegistrationCache({
    now: () => now,
    fetcher: () => ++requests === 1 ? Response.json([file, mail]) : new Response('', { status: 403 }),
  });
  assert.deepEqual(await load(), { profiles: candidates, fresh: true });
  now += 120001;
  assert.deepEqual(await load(), { profiles: candidates, fresh: false });
  assert.deepEqual(await load(), { profiles: candidates, fresh: false });
  assert.equal(requests, 2);
});

test('requires a fresh signed response for the current origin and preserves known offline profiles', async () => {
  const profiles = discoverMailProfiles([file, mail]);
  let online = true, now = Date.now(), registered = true;
  const check = (operator, origin) => {
    if (!online || origin !== currentMailOrigin) return false;
    return checkOperator(operator, origin, (url, requestOrigin) => {
      const data = {
        issuedAt: Date.now(), kind: 'public-mail', network: 'testnet-10',
        nodeId: profile.id, nonce: url.searchParams.get('nonce'),
        origin: requestOrigin, protocol: 'kasmail-node-v1',
      };
      return { data, signature: sign(null, Buffer.from(JSON.stringify(data)), privateKey).toString('base64') };
    });
  };
  const status = createMailStatus({ load: async () => ({ profiles: registered ? profiles : [], fresh: true }),
    check, now: () => now, seeds: [] });
  assert.deepEqual((await status()).currentVerifiedHosts, ['mail.example.net']);
  online = false;
  now += 25001;
  assert.deepEqual((await status()).currentVerifiedHosts, []);
  assert.equal((await status()).operators[0].id, profile.id);
  registered = false;
  now += 25001;
  assert.deepEqual((await status()).operators, []);
});

test('rejects local, mapped, private and special-use addresses', () => {
  for (const [address, family] of [['127.0.0.1',4], ['169.254.169.254',4], ['10.0.1.1',4], ['::1',6], ['::ffff:8.8.8.8',6], ['2001:db8::1',6], ['fd00::1',6]]) {
    assert.equal(isPublicAddress({ address, family }), false, address);
  }
  assert.equal(isPublicAddress({ address: '8.8.8.8', family: 4 }), true);
  assert.equal(isPublicAddress({ address: '2606:4700::1111', family: 6 }), true);
});
