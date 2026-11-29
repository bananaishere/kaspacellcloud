const mailDirectory = 'https://kaspacellcloud.vercel.app/api/mail-operators';
const mailOrigin = 'https://kasmail.ramalholab.workers.dev';

export default {
  async fetch(request, env) {
    if (new URL(request.url).pathname !== '/api/mail-operators') return env.ASSETS.fetch(request);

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
