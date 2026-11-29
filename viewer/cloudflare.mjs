const appOrigin = 'https://kaspacell.cloud';
export const cloudflareViewerBase = 'https://{site}.kaspacell.cloud';
const hostPattern = /^tn10-(?:a-)?[a-f0-9]{32}\.kaspacell\.cloud$/;
const assets = new Map([
  ['/_viewer/', '/_viewer/index.html'],
  ...['index.html', 'viewer.js', 'peer-worker.js', 'style.css', 'cellcloud-symbol.png', 'cellcloud-logo.jpg']
    .map(name => ['/_viewer/' + name, '/_viewer/' + name]),
  ['/viewer-sw.js', '/viewer-sw.js'],
]);
const pdfAsset = /^\/_viewer\/pdfjs\/(?:pdf(?:\.worker)?\.min\.mjs|LICENSE|(?:standard_fonts|cmaps)\/[A-Za-z0-9_-][A-Za-z0-9_.-]*\.(?:bcmap|pfb|ttf|LICENSE))$/;

export function isCloudflareViewer(url) {
  return url.protocol === 'https:' && hostPattern.test(url.hostname);
}

export async function serveCloudflareViewer(request, url, binding) {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return new Response(null, { status: 405, headers: { Allow: 'GET, HEAD' } });
  }
  const navigation = request.headers.get('Sec-Fetch-Mode') === 'navigate' &&
    request.headers.get('Sec-Fetch-Dest') === 'document' &&
    request.headers.get('Accept')?.includes('text/html');
  const asset = assets.get(url.pathname) ?? (pdfAsset.test(url.pathname) ? url.pathname :
    navigation && !url.pathname.startsWith('/_viewer/') ? '/_viewer/index.html' : null);
  if (!asset) return new Response('Viewer resource unavailable', { status: 404 });

  const original = await binding.fetch(new Request(new URL('/viewer' + asset, appOrigin), {
    method: request.method,
  }));
  if (!original.ok) return new Response('Viewer resource unavailable', { status: 404 });
  const headers = new Headers(original.headers);
  headers.set('Content-Security-Policy', "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self' wss:; worker-src 'self'; img-src 'self' data: blob:; media-src blob:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'");
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('Referrer-Policy', 'no-referrer');
  headers.set('Cross-Origin-Resource-Policy', 'same-origin');
  headers.set('Cache-Control', 'no-store');
  if (asset === '/viewer-sw.js') headers.set('Service-Worker-Allowed', '/');
  return new Response(original.body, { headers });
}
