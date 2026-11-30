import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import worker, { serveMailDirectory, serveShowcase } from '../cloudflare-worker.mjs';
import { viewerLink, parseViewerLink } from '../viewer/policy.js';
import { publicationLink, parseFileViewerLink } from '../viewer/file-policy.js';

const origin = 'https://kaspacell.cloud';
const base = 'https://{site}.kaspacell.cloud';
const root = 'ab'.repeat(32);
const author = 'cd'.repeat(32);

test('Cloudflare reads the verified mail directory without Cloudflare and rejects stale checks', async () => {
  const now = 1_800_000_000_000;
  const mailOrigin = 'https://kasmail.ramalholab.workers.dev';
  const request = new Request(origin + '/api/mail-operators');
  const directory = {
    network: 'testnet-10', origin: mailOrigin, checkedAt: now,
    operators: [{ name: 'Banana' }], currentVerifiedHosts: [], verifiedHosts: [],
  };
  const response = await serveMailDirectory(request, async url => {
    assert.equal(new URL(url).hostname, 'raw.githubusercontent.com');
    return Response.json(directory);
  }, now);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('Access-Control-Allow-Origin'), mailOrigin);
  assert.deepEqual(await response.json(), directory);
  const stale = await serveMailDirectory(request,
    async () => Response.json({ ...directory, checkedAt: now - 31 * 60_000 }), now);
  assert.equal(stale.status, 502);
  const denied = await serveMailDirectory(new Request(request, { method: 'POST' }));
  assert.equal(denied.status, 405);
});

test('Showcase merges approved entries without duplicating curated publications', async () => {
  const curated = { rootManifestId: root, name: 'Curated' };
  const approved = { rootManifestId: author, name: 'Approved' };
  const request = new Request(origin + '/showcase.json');
  const assets = { fetch: async () => Response.json([curated]) };
  const response = await serveShowcase(request, assets,
    async () => Response.json([{ ...curated, name: 'Duplicate' }, approved]));
  assert.deepEqual(await response.json(), [curated, approved]);
  const fallback = await serveShowcase(request, assets, async () => new Response(null, { status: 404 }));
  assert.deepEqual(await fallback.json(), [curated]);
});
const args = {
  base, appOrigin: origin, network: 'testnet-10', id: root, name: 'Álbum de férias',
  application: { rootManifestId: root, author },
  peers: [{ url: 'wss://one.example.org/peer', nodeId: '12'.repeat(32) }],
};

test('short links preserve file and application targets, reject external URLs and survive a signed root continuing to a new version', async () => {
  const sql = new DatabaseSync(':memory:');
  sql.exec(readFileSync(new URL('../cloudflare/short-links.sql', import.meta.url), 'utf8'));
  const db = { prepare: query => ({ bind: (...parameters) => ({
    run: () => sql.prepare(query).run(...parameters),
    first: column => {
      const row = sql.prepare(query).get(...parameters);
      return column ? row?.[column] : row;
    },
  }) }) };
  const request = (path, options) => worker.fetch(new Request(origin + path, options), { PUBLICATION_LINKS: db });
  const create = (body, referer = origin) => request('/api/short-links', { method: 'POST', headers: { Origin: referer }, body });
  try {
    const response = await create(viewerLink(args));
    assert.equal(response.status, 200);
    const short = new URL((await response.json()).url);
    assert.match(short.pathname, /^\/album-de-ferias\/[a-f0-9]{18}$/);
    const renamed = await create(viewerLink({ ...args, id: 'fe'.repeat(32), name: 'Renamed' }));
    assert.equal((await renamed.json()).url, short.href);
    const open = await request(short.pathname);
    assert.equal(open.status, 302);
    const destination = new URL(open.headers.get('Location'));
    assert.equal(destination.hostname, 'tn10-a-' + root.slice(0, 32) + '.kaspacell.cloud');
    assert.deepEqual(parseViewerLink(destination).application, args.application);
    assert.equal((await request(short.pathname.replace('album-de-ferias', 'other'))).status, 404);
    assert.equal((await create(viewerLink(args), 'https://evil.example')).status, 403);
    assert.equal((await create(viewerLink({ ...args, base: 'https://{site}.evil.example' }))).status, 400);
    assert.equal((await create('x'.repeat(8193))).status, 400);
    const fullFile = publicationLink({ ...args, kind: 'files', application: undefined });
    const file = await create(fullFile);
    assert.equal(file.status, 200);
    const openFile = await request(new URL((await file.json()).url).pathname);
    const fileDestination = new URL(openFile.headers.get('Location'));
    assert.equal(fileDestination.origin, origin);
    assert.equal(parseFileViewerLink(fileDestination).id, root);
  } finally { sql.close(); }
});

test('Cloudflare keeps each viewer on its own origin with a read-only bootstrap asset allowlist', async () => {
  const url = new URL(viewerLink(args));
  const reads = [];
  const env = { ASSETS: { fetch: request => {
    reads.push(new URL(request.url).pathname);
    return new Response(request.method === 'HEAD' ? null : 'asset');
  } } };
  const bootstrap = await worker.fetch(new Request(url), env);
  assert.equal(bootstrap.status, 200);
  assert.match(bootstrap.headers.get('Content-Security-Policy'), /wss:/);
  const resource = new URL('/viewer-sw.js', url);
  assert.equal((await worker.fetch(new Request(resource), env)).headers.get('Service-Worker-Allowed'), '/');
  assert.equal((await worker.fetch(new Request(new URL('/runtime.js', url)), env)).status, 404);
  assert.equal((await worker.fetch(new Request(origin + '/viewer/_viewer/index.html'), env)).status, 404);
  assert.equal((await worker.fetch(new Request('https://unknown.kaspacell.cloud/'), env)).status, 404);
  assert.deepEqual(reads, ['/viewer/_viewer/index.html', '/viewer/viewer-sw.js']);
});
