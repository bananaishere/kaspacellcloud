import { isCloudflareViewer, serveCloudflareViewer } from './viewer/cloudflare.mjs';
import { serveShortLink, shortPath } from './viewer/short-links.mjs';

const mailDirectory = 'https://raw.githubusercontent.com/bananaishere/Kaspa-CellCloud-Storage-Node/mail-directory/mail-directory.json';
const mailOrigin = 'https://kasmail.ramalholab.workers.dev';
const showcaseFeed = 'https://raw.githubusercontent.com/bananaishere/kaspacellcloud/showcase-feed/approved-showcase.json';
const appHosts = new Set(['kaspacell.cloud', 'kaspacellcloud.ramalholab.workers.dev', 'localhost', '127.0.0.1']);

export async function serveMailDirectory(request, fetcher = fetch, now = Date.now()) {
  const headers = { 'Access-Control-Allow-Origin': mailOrigin, 'Cache-Control': 'no-store' };
  if (request.method !== 'GET') {
    return Response.json({}, { status: 405, headers: { ...headers, Allow: 'GET' } });
  }
  try {
    const refresh = Math.floor(now / 60_000);
    const upstream = await fetcher(mailDirectory + '?refresh=' + refresh, {
      redirect: 'manual',
      signal: AbortSignal.timeout(6000),
    });
    if (!upstream.ok) throw Error('MAIL_DIRECTORY_UNAVAILABLE');
    const payload = await upstream.json();
    if (payload?.network !== 'testnet-10' || payload.origin !== mailOrigin ||
        !Array.isArray(payload.operators) || !Array.isArray(payload.currentVerifiedHosts) ||
        !Array.isArray(payload.verifiedHosts) || !Number.isSafeInteger(payload.checkedAt) ||
        payload.checkedAt > now + 60_000 || now - payload.checkedAt > 30 * 60_000) {
      throw Error('MAIL_DIRECTORY_STALE_OR_INVALID');
    }
    return Response.json(payload, { headers });
  } catch {
    return Response.json({}, { status: 502, headers });
  }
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
    const preview = /^[a-z0-9-]+-kaspacellcloud\.ramalholab\.workers\.dev$/.test(url.hostname);
    if ((!appHosts.has(url.hostname) && !preview) || url.pathname.startsWith('/viewer/')) {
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
