import { isCloudflareViewer, serveCloudflareViewer } from './viewer/cloudflare.mjs';
import { serveShortLink, shortPath } from './viewer/short-links.mjs';
import { buildMailDirectoryFromIssues, refreshMailDirectory, MAIL_DIRECTORY_API, MAIL_DIRECTORY_GITHUB, MAIL_DIRECTORY_JSDELIVR, MAIL_DIRECTORY_RAW, MAIL_DIRECTORY_STATICALLY, MAIL_ORIGIN, MAIL_REGISTRATIONS_URL } from './worker/mail-directory.mjs';
import {servePayApi,sweepPaySessions} from './worker/pay-sessions.mjs';
import {PAY_SHELL_PATH} from './worker/pay-shell.mjs';

const showcaseFeed = 'https://raw.githubusercontent.com/bananaishere/kaspacellcloud/showcase-feed/approved-showcase.json';
const appHosts = new Set(['kaspacell.cloud', 'localhost', '127.0.0.1']);
const appPaths = new Set(['home', 'overview', 'nodes', 'deploy', 'applications', 'apps', 'vaults', 'receipts', 'showcase', 'orbit', 'guide', 'documentation', 'kasorbit', 'wallet', 'files', 'cellpay']);
const mailCacheKey = 'https://mail-directory.cellcloud.internal/kaspacellcloud/directory/v2';
const mailIssuesKey = 'https://mail-directory.cellcloud.internal/kaspacellcloud/issues/v2';
const mailLastGoodKey = 'https://mail-directory.cellcloud.internal/kaspacellcloud/last-good/v2';
const mailCacheSeconds = 60;
const mailIssuesSeconds = 120;
const mailLastGoodSeconds = 86400;

async function cachedJson(cache, key) {
  if (!cache) return null;
  try {
    const hit = await cache.match(new Request(key));
    return hit ? await hit.json() : null;
  } catch { return null; }
}

async function cacheJson(cache, key, value, seconds) {
  if (!cache) return;
  try {
    await cache.put(new Request(key), new Response(JSON.stringify(value), {
      headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=' + seconds },
    }));
  } catch {}
}

async function loadIssues(fetcher, cache, token) {
  const cached = await cachedJson(cache, mailIssuesKey);
  if (cached) return cached;
  const response = await fetcher(MAIL_REGISTRATIONS_URL, {
    headers: {
      Accept: 'application/vnd.github+json',
      'User-Agent': 'CellCloud mail directory',
      ...(token ? { Authorization: 'Bearer ' + token } : {}),
    },
    redirect: 'manual',
    signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) throw Error('MAIL_REGISTRY_UNAVAILABLE');
  const issues = await response.json();
  await cacheJson(cache, mailIssuesKey, issues, mailIssuesSeconds);
  return issues;
}

async function fallbackMailDirectory(fetcher, now, token) {
  for (const url of [MAIL_DIRECTORY_GITHUB, MAIL_DIRECTORY_STATICALLY, MAIL_DIRECTORY_RAW + '?refresh=' + Math.floor(now() / 60_000), MAIL_DIRECTORY_JSDELIVR, MAIL_DIRECTORY_API]) {
    try {
      const api = url === MAIL_DIRECTORY_API;
      const response = await fetcher(url, {
        headers: {
          Accept: api ? 'application/vnd.github.raw' : 'application/json',
          'User-Agent': 'CellCloud mail directory',
          ...(api && token ? { Authorization: 'Bearer ' + token } : {}),
        },
        redirect: 'follow',
        signal: AbortSignal.timeout(4000),
      });
      if (!response.ok) continue;
      return await response.json();
    } catch {}
  }
  return null;
}

export async function serveMailDirectory(request, fetcher = fetch, now = Date.now, cache = globalThis.caches?.default, token = '') {
  const clock = typeof now === 'function' ? now : () => now;
  const headers = { 'Access-Control-Allow-Origin': MAIL_ORIGIN, 'Cache-Control': 'no-store', 'Content-Type': 'application/json; charset=utf-8' };
  if (request.method !== 'GET') {
    return Response.json({}, { status: 405, headers: { ...headers, Allow: 'GET' } });
  }
  if (cache) {
    try {
      const hit = await cache.match(new Request(mailCacheKey));
      if (hit) return new Response(hit.body, { status: hit.status, headers });
    } catch {}
  }
  let payload = null;
  try {
    const branch = await fallbackMailDirectory(fetcher, clock, token);
    payload = branch ? await refreshMailDirectory(branch, { fetcher, now: clock }) : null;
  } catch { payload = null; }
  if (!payload) {
    try {
      const issues = await loadIssues(fetcher, cache, token);
      payload = await buildMailDirectoryFromIssues(issues, { fetcher, now: clock });
    } catch { payload = null; }
  }
  if (!payload) {
    const lastGood = await cachedJson(cache, mailLastGoodKey);
    if (lastGood) {
      try { payload = await refreshMailDirectory(lastGood, { fetcher, now: clock }); }
      catch { payload = lastGood; }
    }
  }
  if (!payload) {
    try { payload = await buildMailDirectoryFromIssues([], { fetcher, now: clock, registryFresh: false }); }
    catch { payload = null; }
  }
  if (!payload) return Response.json({}, { status: 502, headers });
  const body = JSON.stringify(payload);
  await cacheJson(cache, mailCacheKey, payload, mailCacheSeconds);
  if (payload.registryFresh) await cacheJson(cache, mailLastGoodKey, payload, mailLastGoodSeconds);
  return new Response(body, { status: 200, headers });
}

const nodeRegistrationsUrl = 'https://api.github.com/repos/bananaishere/Kaspa-CellCloud-Storage-Node/issues?state=open&per_page=100&sort=updated&direction=desc';
const nodeRegistrationsKey = 'https://node-registrations.cellcloud.internal/kaspacellcloud/issues/v1';
const nodeRegistrationsLastGoodKey = 'https://node-registrations.cellcloud.internal/kaspacellcloud/last-good/v1';
const nodeRegistrationsSeconds = 60;
const nodeRegistrationsLastGoodSeconds = 86400;

// Serve the public node registrations from the app origin so strict browser
// privacy modes do not have to reach api.github.com directly.
export async function serveNodeRegistrations(request, fetcher = fetch, cache = globalThis.caches?.default, token = '') {
  const headers = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=' + nodeRegistrationsSeconds, 'X-Content-Type-Options': 'nosniff' };
  if (request.method !== 'GET') return new Response(null, { status: 405, headers: { ...headers, Allow: 'GET', 'Cache-Control': 'no-store' } });
  if (cache) {
    try {
      const hit = await cache.match(new Request(nodeRegistrationsKey));
      if (hit) return new Response(hit.body, { status: 200, headers });
    } catch {}
  }
  try {
    const response = await fetcher(nodeRegistrationsUrl, {
      headers: {
        Accept: 'application/vnd.github+json',
        'User-Agent': 'CellCloud node directory',
        ...(token ? { Authorization: 'Bearer ' + token } : {}),
      },
      redirect: 'manual',
      signal: AbortSignal.timeout(5000),
    });
    if (response.ok) {
      const text = await response.text();
      if (text.length > 2 * 1024 ** 2) throw Error('REGISTRATION_FEED_LIMIT');
      const value = JSON.parse(text);
      if (!Array.isArray(value)) throw Error('INVALID_NODE_REGISTRATIONS');
      await cacheJson(cache, nodeRegistrationsKey, value, nodeRegistrationsSeconds);
      await cacheJson(cache, nodeRegistrationsLastGoodKey, value, nodeRegistrationsLastGoodSeconds);
      return new Response(text, { status: 200, headers });
    }
  } catch {}
  const lastGood = await cachedJson(cache, nodeRegistrationsLastGoodKey);
  if (lastGood) return new Response(JSON.stringify(lastGood), { status: 200, headers: { ...headers, 'Cache-Control': 'no-store' } });
  return new Response(null, { status: 502, headers: { ...headers, 'Cache-Control': 'no-store' } });
}

const nodeRelayTargets = new Map([
  ['banana.kaspacell.cloud', 'https://cellcloud-banana.duckdns.org/peer'],
  ['kakaroto.kaspacell.cloud', 'https://kaspanode.duckdns.org/peer'],
]);
const rpcRelayTarget = 'https://vector-10.kaspa.green/kaspa/testnet-10/wrpc/borsh';

// Same-site WebSocket relay for browsers that block cross-site WSS (Brave
// Shields, strict tracking protection). The node still verifies the signed
// hello and the app origin; this Worker only forwards frames.
export async function serveNodeRelay(request, target, fetcher = fetch, pairFactory = () => new WebSocketPair(), origin = 'https://kaspacell.cloud') {
  if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') {
    return new Response('Expected WebSocket', { status: 426, headers: { Allow: 'GET', 'Cache-Control': 'no-store' } });
  }
  let upstreamResponse;
  try {
    const headers = { Upgrade: 'websocket', Connection: 'Upgrade' };
    if (origin) headers.Origin = origin;
    upstreamResponse = await fetcher(target, { headers });
  } catch {
    return new Response('Node unavailable', { status: 502, headers: { 'Cache-Control': 'no-store' } });
  }
  if (upstreamResponse.status !== 101 || !upstreamResponse.webSocket) {
    return new Response('Node refused the WebSocket', { status: 502, headers: { 'Cache-Control': 'no-store' } });
  }
  const upstream = upstreamResponse.webSocket;
  upstream.accept();
  const pair = pairFactory();
  const [client, server] = Object.values(pair);
  server.accept();
  server.addEventListener('message', event => {
    try { upstream.send(event.data); } catch { try { server.close(1011, 'relay write failed'); } catch {} }
  });
  upstream.addEventListener('message', event => {
    try { server.send(event.data); } catch { try { upstream.close(1011, 'relay write failed'); } catch {} }
  });
  server.addEventListener('close', event => {
    try { upstream.close(event.code, event.reason); } catch {}
  });
  upstream.addEventListener('close', event => {
    try { server.close(event.code, event.reason); } catch {}
  });
  server.addEventListener('error', () => { try { upstream.close(1011, 'relay error'); } catch {} });
  upstream.addEventListener('error', () => { try { server.close(1011, 'relay error'); } catch {} });
  return new Response(null, { status: 101, webSocket: client });
}

export async function serveShowcase(request, assets, fetcher = fetch) {
  const base = await assets.fetch(request);
  if (!base.ok) return base;
  const curated = await base.clone().json();
  try {
    const refresh = Math.floor(Date.now() / 60_000);
    const upstream = await fetcher(showcaseFeed + '?refresh=' + refresh, {
      redirect: 'manual',
      signal: AbortSignal.timeout(4000),
    });
    if (!upstream.ok) return base;
    const approved = await upstream.json();
    if (!Array.isArray(approved)) return base;
    const seen = new Set(curated.map(entry => entry.rootManifestId));
    for (const entry of approved) {
      if (!entry || !/^[a-f0-9]{64}$/.test(entry.rootManifestId) || seen.has(entry.rootManifestId)) continue;
      curated.push(entry);
      seen.add(entry.rootManifestId);
    }
    return Response.json(curated, { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return base;
  }
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const relayTarget = nodeRelayTargets.get(url.hostname);
    if (relayTarget) {
      if (url.pathname !== '/peer') return new Response(null, { status: 404, headers: { 'Cache-Control': 'no-store' } });
      return serveNodeRelay(request, relayTarget);
    }
    if (url.hostname === 'rpc.kaspacell.cloud') {
      if (url.pathname !== '/kaspa/testnet-10/wrpc/borsh') return new Response(null, { status: 404, headers: { 'Cache-Control': 'no-store' } });
      return serveNodeRelay(request, rpcRelayTarget, fetch, undefined, '');
    }
    if (isCloudflareViewer(url)) return serveCloudflareViewer(request, url, env.ASSETS);
    if (!appHosts.has(url.hostname) || url.pathname.startsWith('/viewer/')) {
      return new Response(null, { status: 404 });
    }
    if (url.pathname === '/api/pay' || url.pathname.startsWith('/api/pay/')) return servePayApi(request, env, url, ctx);
    if (url.pathname.startsWith('/kaspa-sdk/')) {
      const asset = await env.ASSETS.fetch(request);
      return new Response(asset.body, {
        status: asset.status,
        headers: {
          ...Object.fromEntries(asset.headers),
          'Access-Control-Allow-Origin': '*',
          'Cross-Origin-Resource-Policy': 'cross-origin',
        },
      });
    }
    if (url.pathname === '/checkout' || url.pathname.startsWith('/checkout/')) {
      const embed = url.searchParams.get('embed') === '1';
      const shell = await env.ASSETS.fetch(new URL(embed ? '/embed.html' : PAY_SHELL_PATH, request.url));
      return new Response(shell.body, {status: shell.status, headers: {...Object.fromEntries(shell.headers), 'Cache-Control': 'no-store'}});
    }
    if (url.pathname === '/merchant' || url.pathname === '/cellpay' || url.pathname === '/pay' || url.pathname.startsWith('/pay/')) {
      const shell = await env.ASSETS.fetch(new URL(PAY_SHELL_PATH, request.url));
      return new Response(shell.body, {status: shell.status, headers: {...Object.fromEntries(shell.headers), 'Cache-Control': 'no-store'}});
    }
    if (url.pathname === '/api/testnet-nodes' && request.method === 'GET') {
      return serveNodeRegistrations(request, fetch, globalThis.caches?.default, env.GITHUB_TOKEN);
    }
    if (url.pathname === '/api/short-links' || shortPath.test(url.pathname)) {
      try { return await serveShortLink(request, url, env.PUBLICATION_LINKS); }
      catch { return new Response(null, { status: 503, headers: { 'Cache-Control': 'no-store' } }); }
    }
    if (url.pathname === '/showcase.json' && request.method === 'GET') return serveShowcase(request, env.ASSETS);
    if (url.pathname === '/api/mail-operators') return serveMailDirectory(request, fetch, Date.now, globalThis.caches?.default, env.GITHUB_TOKEN);
    const route = url.pathname.replace(/^\/+|\/+$/g, '');
    if ((request.method === 'GET' || request.method === 'HEAD') && appPaths.has(route)) {
      return env.ASSETS.fetch(new URL('/index.html', request.url));
    }
    return env.ASSETS.fetch(request);
  },
  async scheduled(event, env, ctx) {
    ctx.waitUntil(sweepPaySessions(env, ctx));
  },
};
