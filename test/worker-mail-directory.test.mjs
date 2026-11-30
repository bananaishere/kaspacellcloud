import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash, generateKeyPairSync, sign } from 'node:crypto';
import { buildMailDirectory, discoverMailProfiles, MAIL_ORIGIN, verifyMailProfile } from '../worker/mail-directory.mjs';
import { serveMailDirectory } from '../cloudflare-worker.mjs';

const now = 1_800_000_000_000;
const keys = generateKeyPairSync('ed25519');
const publicKey = keys.publicKey.export({ format: 'der', type: 'spki' }).toString('base64');
const id = createHash('sha256').update('Kasmail node identity\n' + publicKey).digest('hex');
const host = 'node.example.org';
const nodeIssue = {
  state: 'open',
  title: '[Testnet node] Test node',
  user: { id: 7 },
  body: '```json\n' + JSON.stringify({
    version: 1, networkId: 'testnet-10', name: 'Test node',
    url: 'wss://' + host + '/peer', nodeId: 'ab'.repeat(32),
  }) + '\n```',
};
const mailIssue = {
  state: 'open',
  title: '[Testnet mail] Test mail',
  user: { id: 7 },
  body: '```json\n' + JSON.stringify({
    version: 1, network: 'testnet-10', name: 'Test mail',
    url: 'https://' + host + '/kasmail/v1/', id, publicKey,
  }) + '\n```',
};

function helloResponse(nonce, privateKey = keys.privateKey, overrides = {}) {
  const data = {
    issuedAt: now, kind: 'public-mail', network: 'testnet-10', nodeId: id,
    nonce, origin: MAIL_ORIGIN, protocol: 'kasmail-node-v1', ...overrides,
  };
  const fields = Object.keys(data).sort();
  const signed = JSON.stringify(Object.fromEntries(fields.map(field => [field, data[field]])));
  const signature = sign(null, Buffer.from(signed), privateKey).toString('base64');
  return new Response(JSON.stringify({ data, signature }), {
    headers: { 'Access-Control-Allow-Origin': MAIL_ORIGIN },
  });
}

function githubFetcher(overrides = {}) {
  return async (url, options = {}) => {
    const parsed = new URL(url);
    if (parsed.hostname === 'api.github.com' && parsed.pathname.endsWith('/issues')) {
      return overrides.issues ?? Response.json([nodeIssue, mailIssue]);
    }
    if (parsed.hostname === 'api.github.com' && parsed.pathname.includes('/contents/')) {
      return overrides.contents ?? new Response(null, { status: 404 });
    }
    if (parsed.hostname === 'raw.githubusercontent.com') {
      return overrides.raw ?? new Response(null, { status: 404 });
    }
    if (parsed.hostname === host && parsed.pathname === '/kasmail/v1/hello') {
      assert.equal(options.headers.Origin, MAIL_ORIGIN);
      return (overrides.hello ?? helloResponse)(parsed.searchParams.get('nonce'));
    }
    return new Response(null, { status: 404 });
  };
}

test('mail directory discovers a registered operator and verifies its signed hello', async () => {
  const directory = await buildMailDirectory({ fetcher: githubFetcher(), now: () => now, seeds: [] });
  assert.deepEqual(directory.currentVerifiedHosts, [host]);
  assert.deepEqual(directory.verified, ['Test mail']);
  assert.deepEqual(directory.verifiedHosts, [host]);
  assert.equal(directory.registryFresh, true);
  assert.equal(directory.operators[0].id, id);
});

test('mail registration requires a public node registration by the same GitHub account', async () => {
  const stranger = { ...mailIssue, user: { id: 8 } };
  assert.deepEqual(await discoverMailProfiles([nodeIssue, stranger]), []);
  assert.equal((await discoverMailProfiles([nodeIssue, mailIssue])).length, 1);
});

test('an invalid hello signature is not counted as verified', async () => {
  const other = generateKeyPairSync('ed25519');
  const directory = await buildMailDirectory({
    fetcher: githubFetcher({ hello: nonce => helloResponse(nonce, other.privateKey) }),
    now: () => now,
    seeds: [],
  });
  assert.deepEqual(directory.currentVerifiedHosts, []);
  assert.deepEqual(directory.verified, []);
});

test('a stale cached directory is re-verified instead of trusted blindly', async () => {
  const stale = {
    network: 'testnet-10', origin: MAIL_ORIGIN, checkedAt: now - 3_600_000,
    operators: [{ name: 'Test mail', id, url: 'https://' + host + '/kasmail/v1/', publicKey }],
    currentVerifiedHosts: [host], verifiedHosts: [host], verified: ['Test mail'],
  };
  const request = new Request('https://kaspacell.cloud/api/mail-operators');
  const response = await serveMailDirectory(request, githubFetcher({
    issues: new Response(null, { status: 503 }),
    contents: Response.json(stale),
  }), now, null);
  assert.equal(response.status, 200);
  const payload = await response.json();
  assert.equal(payload.registryFresh, false);
  assert.deepEqual(payload.currentVerifiedHosts, [host]);
});

test('a forged hello is rejected by the profile verifier', async () => {
  const profile = { id, publicKey, name: 'Test mail', url: 'https://' + host + '/kasmail/v1/', host };
  assert.equal(await verifyMailProfile(profile, {
    fetcher: githubFetcher({ hello: nonce => helloResponse(nonce, keys.privateKey, { network: 'mainnet' }) }),
    now: () => now,
  }), false);
});

test('the last good directory is served when GitHub and the branch fallback are unavailable', async () => {
  const store = new Map();
  const cache = {
    async match(request) {
      const body = store.get(request.url);
      return body ? new Response(body, { headers: { 'Content-Type': 'application/json' } }) : undefined;
    },
    async put(request, response) {
      if (request.url.includes('/last-good/')) store.set(request.url, await response.text());
    },
  };
  const request = new Request('https://kaspacell.cloud/api/mail-operators');
  const first = await serveMailDirectory(request, githubFetcher(), now, cache);
  assert.equal(first.status, 200);
  assert.equal(store.size, 1);
  const offline = githubFetcher({
    issues: new Response(null, { status: 503 }),
    contents: new Response(null, { status: 503 }),
    raw: new Response(null, { status: 503 }),
  });
  const second = await serveMailDirectory(request, offline, now, cache);
  assert.equal(second.status, 200);
  const payload = await second.json();
  assert.equal(payload.registryFresh, false);
  assert.deepEqual(payload.currentVerifiedHosts, [host]);
});

test('the baseline directory still answers when every remote source is unavailable', async () => {
  const response = await serveMailDirectory(new Request('https://kaspacell.cloud/api/mail-operators'), githubFetcher({
    issues: new Response(null, { status: 503 }),
    contents: new Response(null, { status: 503 }),
    raw: new Response(null, { status: 503 }),
  }), now, null);
  assert.equal(response.status, 200);
  const payload = await response.json();
  assert.equal(Array.isArray(payload.currentVerifiedHosts), true);
  assert.equal(payload.registryFresh, false);
});
