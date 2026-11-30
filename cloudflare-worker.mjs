import { isCloudflareViewer, serveCloudflareViewer } from './viewer/cloudflare.mjs';
import { serveShortLink, shortPath } from './viewer/short-links.mjs';
import { buildMailDirectory, refreshMailDirectory, MAIL_DIRECTORY_API, MAIL_DIRECTORY_RAW, MAIL_ORIGIN } from './worker/mail-directory.mjs';

const showcaseFeed = 'https://raw.githubusercontent.com/bananaishere/kaspacellcloud/showcase-feed/approved-showcase.json';
const appHosts = new Set(['kaspacell.cloud', 'localhost', '127.0.0.1']);
const mailCacheKey = 'https://mail-directory.cellcloud.internal/kaspacellcloud/v1';
const mailCacheSeconds = 60;

async function fallbackMailDirectory(fetcher, now) {
  for (const url of [MAIL_DIRECTORY_API, MAIL_DIRECTORY_RAW + '?refresh=' + Math.floor(now() / 60_000)]) {
    try {
      const response = await fetcher(url, {
        headers: {
          Accept: url === MAIL_DIRECTORY_API ? 'application/vnd.github.raw' : 'application/json',
          'User-Agent': 'CellCloud mail directory',
        },
        redirect: 'error',
        signal: AbortSignal.timeout(4000),
      });
      if (!response.ok) continue;
      return await response.json();
    } catch {}
  }
  return null;
}

export async function serveMailDirectory(request, fetcher = fetch, now = Date.now, cache = globalThis.caches?.default) {
  const clock = typeof now === 'function' ? now : () => now;
  const headers = { 'Access-Control-Allow-Origin': MAIL_ORIGIN, 'Cache-Control': 'no-store', 'Content-Type': 'application/json; charset=utf-8' };
  if (request.method !== 'GET') {
    return Response.json({}, { status: 405, headers: { ...headers, Allow: 'GET' } });
  }
  const key = new Request(mailCacheKey);
  if (cache) {
    try {
      const hit = await cache.match(key);
      if (hit) return new Response(hit.body, { status: hit.status, headers });
    } catch {}
  }
  let payload;
  try {
    payload = await buildMailDirectory({ fetcher, now: clock });
  } catch {
    payload = null;
  }
  if (!payload) {
    try {
      const fallback = await fallbackMailDirectory(fetcher, clock);
      payload = fallback ? await refreshMailDirectory(fallback, { fetcher, now: clock }) : null;
    } catch { payload = null; }
  }
  if (!payload) return Response.json({}, { status: 502, headers });
  const body = JSON.stringify(payload);
  if (cache) {
    try {
      await cache.put(key, new Response(body, {
        headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=' + mailCacheSeconds },
      }));
    } catch {}
  }
  return new Response(body, { status: 200, headers });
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
  async fetch(request, env) {
    const url = new URL(request.url);
    if (isCloudflareViewer(url)) return serveCloudflareViewer(request, url, env.ASSETS);
    if (!appHosts.has(url.hostname) || url.pathname.startsWith('/viewer/')) {
      return new Response(null, { status: 404 });
    }
    if (url.pathname === '/api/short-links' || shortPath.test(url.pathname)) {
      try { return await serveShortLink(request, url, env.PUBLICATION_LINKS); }
      catch { return new Response(null, { status: 503, headers: { 'Cache-Control': 'no-store' } }); }
    }
    if (url.pathname === '/showcase.json' && request.method === 'GET') return serveShowcase(request, env.ASSETS);
    if (url.pathname === '/api/mail-operators') return serveMailDirectory(request);
    return env.ASSETS.fetch(request);
  },
};
