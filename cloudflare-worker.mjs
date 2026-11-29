import { isCloudflareViewer, serveCloudflareViewer } from './viewer/cloudflare.mjs';
import { serveShortLink, shortPath } from './viewer/short-links.mjs';

const mailDirectory = 'https://kaspacellcloud.vercel.app/api/mail-operators';
const mailOrigin = 'https://kasmail.ramalholab.workers.dev';
const showcaseFeed = 'https://raw.githubusercontent.com/bananaishere/kaspacellcloud/showcase-feed/approved-showcase.json';
const appHosts = new Set(['kaspacell.cloud', 'kaspacellcloud.ramalholab.workers.dev', 'localhost', '127.0.0.1']);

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
    if (url.pathname !== '/api/mail-operators') return env.ASSETS.fetch(request);

    const headers = {
      'Access-Control-Allow-Origin': mailOrigin,
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    };
    if (request.method !== 'GET') {
      headers.Allow = 'GET';
      return new Response('{}', { status: 405, headers });
    }
    try {
      const upstream = await fetch(mailDirectory, {
        headers: { Accept: 'application/json' },
        redirect: 'manual',
        signal: AbortSignal.timeout(8000),
      });
      if (!upstream.ok || !upstream.headers.get('Content-Type')?.startsWith('application/json')) {
        await upstream.body?.cancel();
        return new Response('{}', { status: 502, headers });
      }
      return new Response(upstream.body, { headers });
    } catch {
      return new Response('{}', { status: 502, headers });
    }
  },
};
