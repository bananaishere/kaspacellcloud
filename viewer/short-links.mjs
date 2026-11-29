import { parseViewerLink, viewerLink } from './policy.js';
import { publicPeerUrl } from '../src/public-testnet.js';
import { hash, utf8 } from '../protocol/integrity.js';
import { cloudflareViewerBase } from './cloudflare.mjs';
import { fileViewerLink, parseFileViewerLink } from './file-policy.js';

const origin = 'https://kaspacell.cloud';
export const shortPath = /^\/([a-z0-9]+(?:-[a-z0-9]+)*)\/([a-f0-9]{18})$/;
const headers = { 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' };
const json = (body, status = 200) => Response.json(body, { status, headers });

export function publicationShareTarget(value) {
  if (typeof value !== 'string' || value.length > 6500) throw Error('INVALID_SHARE_TARGET');
  const url = new URL(value);
  if (url.protocol !== 'https:' || url.search || url.username || url.password) {
    throw Error('INVALID_SHARE_TARGET');
  }
  const file = url.origin === origin && url.pathname === '/files.html';
  if (!file && url.pathname !== '/_viewer/') throw Error('INVALID_SHARE_TARGET');
  const { id, application, network, peers, path, name, language } = file ? parseFileViewerLink(url) : parseViewerLink(url);
  if ((!file && !application) || network !== 'testnet-10' || path !== '/') throw Error('INVALID_SHARE_TARGET');
  for (const peer of peers) publicPeerUrl(peer.url);
  peers.sort((a, b) => a.url.localeCompare(b.url) || a.nodeId.localeCompare(b.nodeId));
  const makeLink = file ? fileViewerLink : viewerLink;
  const publication = { base: cloudflareViewerBase, appOrigin: origin, network, id, application, peers };
  const target = makeLink({ ...publication, name, language });
  if (new URL(target).origin !== url.origin) throw Error('INVALID_SHARE_TARGET');
  const slug = name.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').slice(0, 48).replace(/^-+|-+$/g, '') || (file ? 'ficheiro' : 'app');
  return { target, slug, key: makeLink(publication) };
}

async function readTarget(request) {
  const reader = request.body?.getReader();
  if (!reader) throw Error('INVALID_SHARE_TARGET');
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let body = '', size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 8192) {
        await reader.cancel();
        throw Error('INVALID_SHARE_TARGET');
      }
      body += decoder.decode(value, { stream: true });
    }
    return publicationShareTarget(body + decoder.decode());
  } finally {
    reader.releaseLock();
  }
}

export async function serveShortLink(request, url, db) {
  if (url.origin !== origin) return json({}, 404);
  const [, slug, code] = shortPath.exec(url.pathname) || [];
  const create = url.pathname === '/api/short-links';
  if (!code && !create) return json({}, 404);
  if (create ? request.method !== 'POST' : !['GET', 'HEAD'].includes(request.method)) {
    return new Response(null, { status: 405, headers: { ...headers, Allow: create ? 'POST' : 'GET, HEAD' } });
  }
  if (create && request.headers.get('Origin') !== origin) return json({}, 403);
  if (!db) return json({}, 503);

  if (create) {
    let link;
    try { link = await readTarget(request); }
    catch { return json({}, 400); }
    const id = hash(utf8(link.key)).slice(0, 18);
    await db.prepare('INSERT INTO publication_links (code, slug, target, publication_key) VALUES (?, ?, ?, ?) ON CONFLICT(code) DO NOTHING')
      .bind(id, link.slug, link.target, link.key).run();
    const stored = await db.prepare('SELECT slug, publication_key FROM publication_links WHERE code = ?').bind(id).first();
    if (stored?.publication_key !== link.key) return json({}, 409);
    return json({ url: origin + '/' + stored.slug + '/' + id });
  }

  const target = await db.prepare('SELECT target FROM publication_links WHERE code = ? AND slug = ?').bind(code, slug).first('target');
  if (!target) return json({}, 404);
  let destination;
  try { destination = publicationShareTarget(target).target; }
  catch { return json({}, 404); }
  return new Response(null, { status: 302, headers: { ...headers, Location: destination } });
}
