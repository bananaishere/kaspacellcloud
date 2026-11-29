import { isCloudflareViewer, serveCloudflareViewer } from './viewer/cloudflare.mjs';
import { serveShortLink, shortPath } from './viewer/short-links.mjs';

const mailDirectory = 'https://kaspacellcloud.vercel.app/api/mail-operators';
const mailOrigin = 'https://kasmail.ramalholab.workers.dev';
const appHosts = new Set(['kaspacell.cloud', 'kaspacellcloud.ramalholab.workers.dev', 'localhost', '127.0.0.1']);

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
