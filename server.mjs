// Local dev server: static app + SPA routes + catalog/archive API (/api/*).
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createCatalog, CatalogError} from './server/catalog.mjs';

const root = path.dirname(fileURLToPath(import.meta.url));
const port = Number(process.env.PORT || process.env.CELLCLOUD_PORT || 5188);
const host = process.env.HOST || '127.0.0.1';
const dataDir = process.env.CELL_DATA_DIR || path.join(root, '.local', 'cells-server');
const apiBase = process.env.KASPA_API_BASE || 'https://api-tn10.kaspa.org';
const catalog = createCatalog({dataDir, apiBase});
const QUOTE_URL = 'https://api.coingecko.com/api/v3/simple/price?ids=kaspa&vs_currencies=usd%2Ceur&include_last_updated_at=true';
const QUOTE_FALLBACK_URL = 'https://api.coinpaprika.com/v1/tickers/kas-kaspa?quotes=USD,EUR';
const QUOTE_HEADERS = {Accept: 'application/json', 'User-Agent': 'KaspaCellCloud/1.0 (+https://kaspacell.cloud)'};
const QUOTE_TTL_MS = 5 * 60 * 1000;
let quoteCache = {at: 0, payload: null};

function validQuote(usd, eur, lastUpdatedAt, source) {
  const u = Number(usd);
  const e = Number(eur);
  if (!Number.isFinite(u) || !Number.isFinite(e) || u <= 0 || e <= 0) return null;
  return {ok: true, usd: u, eur: e, lastUpdatedAt: Number(lastUpdatedAt) || 0, source};
}

async function fetchCoinGeckoQuote() {
  try {
    const upstream = await fetch(QUOTE_URL, {headers: QUOTE_HEADERS, signal: AbortSignal.timeout(7000)});
    if (!upstream.ok) return null;
    const kaspa = (await upstream.json())?.kaspa;
    return validQuote(kaspa?.usd, kaspa?.eur, kaspa?.last_updated_at, 'coingecko');
  } catch { return null; }
}

async function fetchCoinPaprikaQuote() {
  try {
    const upstream = await fetch(QUOTE_FALLBACK_URL, {headers: QUOTE_HEADERS, signal: AbortSignal.timeout(7000)});
    if (!upstream.ok) return null;
    const data = await upstream.json();
    const parsed = Date.parse(data?.last_updated || '');
    return validQuote(data?.quotes?.USD?.price, data?.quotes?.EUR?.price, Number.isFinite(parsed) ? Math.floor(parsed / 1000) : 0, 'coinpaprika');
  } catch { return null; }
}

async function getKasQuote() {
  if (quoteCache.payload && Date.now() - quoteCache.at < QUOTE_TTL_MS) return quoteCache.payload;
  const payload = (await fetchCoinGeckoQuote()) || (await fetchCoinPaprikaQuote());
  if (payload) { quoteCache = {at: Date.now(), payload}; return payload; }
  return {ok: false};
}

const types = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.wasm': 'application/wasm',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml', '.pdf': 'application/pdf',
  '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8', '.cjs': 'text/javascript; charset=utf-8',
};
const appRoutes = new Set(['/', '/criar', '/celulas', '/cofre', '/abrir', '/como-funciona', '/privacidade', '/seguranca', '/termos']);

function isInside(base, file) { return file === base || file.startsWith(base + path.sep); }

function resolveStatic(pathname) {
  const rel = decodeURIComponent(pathname);
  if (rel === '/' || rel === '') return null;
  if (rel === '/sdk/kaspa.js') return path.join(root, 'vendor', 'kaspa-web', 'kaspa.js');
  if (rel === '/sdk/kaspa_bg.wasm') return path.join(root, 'vendor', 'kaspa-web', 'kaspa_bg.wasm');
  if (rel === '/app.js' || rel === '/app.css') return path.join(root, rel.slice(1));
  if (/^\/js\/[\w.-]+\.js$/.test(rel)) return path.join(root, rel.slice(1));
  const publicFile = path.join(root, 'public', rel);
  if (isInside(path.join(root, 'public'), publicFile)) return publicFile;
  return null;
}

function sendJson(response, status, payload) {
  const body = JSON.stringify(payload);
  response.writeHead(status, {'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'Content-Length': Buffer.byteLength(body)});
  response.end(body);
}

async function readJsonBody(request, limit = 90 * 1024 * 1024) {
  const chunks = [];
  let total = 0;
  for await (const chunk of request) {
    total += chunk.length;
    if (total > limit) { const error = new Error('BODY_TOO_LARGE'); error.status = 413; throw error; }
    chunks.push(chunk);
  }
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { const error = new Error('INVALID_JSON'); error.status = 400; throw error; }
}

async function handleApi(request, response, url) {
  const method = request.method || 'GET';
  if (url.pathname === '/api/quote' && method === 'GET') {
    return sendJson(response, 200, await getKasQuote());
  }
  if (url.pathname === '/api/health' && method === 'GET') {
    let stats = {cells: 0, owners: 0};
    try { stats = await catalog.stats(); } catch {}
    return sendJson(response, 200, {ok: true, network: 'testnet-10', archive: true, ...stats});
  }
  if (url.pathname === '/api/cells' && method === 'GET') {
    const owner = url.searchParams.get('owner') || '';
    const cells = await catalog.list(owner);
    return sendJson(response, 200, {cells});
  }
  if (url.pathname === '/api/cells' && method === 'POST') {
    const record = await readJsonBody(request);
    const cell = await catalog.register(record);
    return sendJson(response, 201, {cell});
  }
  if (url.pathname === '/api/subscription' && method === 'GET') {
    const owner = url.searchParams.get('owner') || '';
    const subscription = await catalog.subscription(owner);
    return sendJson(response, 200, subscription);
  }
  if (url.pathname === '/api/subscription' && method === 'POST') {
    const body = await readJsonBody(request, 64 * 1024);
    const subscription = await catalog.activateSubscription(body);
    return sendJson(response, 200, subscription);
  }
  if (url.pathname.startsWith('/api/archive/') && method === 'GET') {
    const txid = url.pathname.slice('/api/archive/'.length);
    const found = await catalog.archive(txid);
    if (!found) return sendJson(response, 404, {error: 'Not found', code: 'NOT_FOUND'});
    return sendJson(response, 200, found);
  }
  return sendJson(response, 404, {error: 'Not found', code: 'NOT_FOUND'});
}

async function serveStatic(request, response, url) {
  const method = request.method || 'GET';
  if (method !== 'GET' && method !== 'HEAD') { response.writeHead(405, {'Content-Type': 'text/plain; charset=utf-8'}); response.end('Method not allowed'); return; }
  let pathname = url.pathname;
  if (pathname === '/favicon.ico') {
    const favicon = path.join(root, 'public', 'favicon.ico');
    try {
      const data = await fs.readFile(favicon);
      response.writeHead(200, {'Content-Type': 'image/x-icon', 'Content-Length': data.length, 'Cache-Control': 'no-store'});
      response.end(method === 'HEAD' ? undefined : data);
      return;
    } catch {}
  }
  let file = resolveStatic(pathname);
  const routed = appRoutes.has(pathname.replace(/\/+$/, '') || '/') || /^\/c\/[a-f0-9]{64}\/?$/i.test(pathname);
  let data = null;
  if (file) {
    try { data = await fs.readFile(file); } catch (error) { if (!routed || (error?.code !== 'ENOENT' && error?.code !== 'EISDIR')) file = null; }
  }
  if (!data && routed) {
    file = path.join(root, 'index.html');
    try { data = await fs.readFile(file); } catch {}
  }
  if (!data) { response.writeHead(404, {'Content-Type': 'text/plain; charset=utf-8'}); response.end('Not found'); return; }
  response.writeHead(200, {
    'Content-Type': types[path.extname(file).toLowerCase()] || 'application/octet-stream',
    'Content-Length': data.length,
    'Cache-Control': 'no-store',
  });
  response.end(method === 'HEAD' ? undefined : data);
}

const server = http.createServer(async (request, response) => {
  try {
    const url = new URL(request.url || '/', 'http://localhost');
    if (url.pathname.startsWith('/api/')) return await handleApi(request, response, url);
    return await serveStatic(request, response, url);
  } catch (error) {
    if (response.headersSent) { try { response.end(); } catch {} return; }
    const status = error instanceof CatalogError ? error.status : (error?.status || 500);
    sendJson(response, status, {error: error?.message || 'Erro interno', code: error?.code || 'ERROR'});
  }
});

server.listen(port, host, () => {
  console.log(`KaspaCell Cloud: http://localhost:${port}/`);
  console.log(`Catalog/archive: ${path.relative(root, dataDir)}`);
});
