// Cloudflare Worker: static app + /api/* catalog, archive and monthly subscription backed by D1 (CELLS_DB).
// Same API contract as server.mjs + server/catalog.mjs, so the browser code does not change.
import {
  OWNER_RE, PER_PUBLICATION_SOMPI, MONTHLY_SOMPI, MONTHLY_DAYS, TREASURY_ADDRESS,
  parseSubscriptionPayload, hexToBytes, subscriptionState,
} from '../js/pricing.js';

const OWNER = OWNER_RE;
const HEX64 = /^[a-f0-9]{64}$/;
const KINDS = new Set(['page', 'file', 'album', 'share', 'vault']);
const APP_ROUTES = new Set(['/', '/criar', '/celulas', '/cofre', '/abrir', '/como-funciona', '/privacidade', '/seguranca', '/termos']);
const API_BASE = 'https://api-tn10.kaspa.org';
const QUOTE_URL = 'https://api.coingecko.com/api/v3/simple/price?ids=kaspa&vs_currencies=usd%2Ceur&include_last_updated_at=true';
const QUOTE_FALLBACK_URL = 'https://api.coinpaprika.com/v1/tickers/kas-kaspa?quotes=USD,EUR';
const QUOTE_HEADERS = {Accept: 'application/json', 'User-Agent': 'KaspaCellCloud/1.0 (+https://kaspacell.cloud)'};
const QUOTE_TTL_SECONDS = 300;
const DAY_MS = 86400000;

class HttpError extends Error {
  constructor(code, message, status = 400) { super(message || code); this.code = code; this.status = status; }
}
const json = (payload, status = 200) => new Response(JSON.stringify(payload), {status, headers: {'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store'}});

function validateRecord(record) {
  if (!record || typeof record !== 'object') throw new HttpError('INVALID_RECORD', 'Registo inválido.');
  if (typeof record.owner !== 'string' || !OWNER.test(record.owner)) throw new HttpError('INVALID_OWNER', 'Endereço inválido.');
  if (!KINDS.has(record.kind)) throw new HttpError('INVALID_KIND', 'Tipo inválido.');
  if (typeof record.rootTxid !== 'string' || !HEX64.test(record.rootTxid)) throw new HttpError('INVALID_TXID', 'txid inválido.');
  const title = record.kind === 'vault' ? '' : String(record.title ?? '').slice(0, 160);
  const mime = record.kind === 'vault' ? 'application/x-kaspacell-vault' : String(record.mime ?? 'application/octet-stream').slice(0, 120);
  const size = Number(record.size);
  if (!Number.isSafeInteger(size) || size < 0) throw new HttpError('INVALID_SIZE', 'Tamanho inválido.');
  if (!Array.isArray(record.txs) || record.txs.length < 1 || record.txs.length > 400) throw new HttpError('INVALID_TXS', 'Transações em falta.');
  const seen = new Set();
  for (const tx of record.txs) {
    if (!tx || !HEX64.test(tx.txid) || typeof tx.json !== 'string' || tx.json.length > 800000 || seen.has(tx.txid)) throw new HttpError('INVALID_TXS', 'Transação inválida.');
    seen.add(tx.txid);
  }
  if (!seen.has(record.rootTxid)) throw new HttpError('INVALID_TXS', 'A transação raiz não está incluída.');
  return {
    txid: record.rootTxid, owner: record.owner, kind: record.kind, title, mime, size, cells: record.txs.length,
    feeSompi: /^\d+$/.test(String(record.feeSompi ?? '')) ? String(record.feeSompi) : '0',
    createdAt: Number.isFinite(Number(record.createdAt)) ? Number(record.createdAt) : Date.now(), txs: record.txs,
  };
}

async function fetchTx(txid) {
  let response;
  try {
    response = await fetch(`${API_BASE}/transactions/${txid}`, {headers: {Accept: 'application/json'}});
  } catch {
    throw new HttpError('API_UNAVAILABLE', 'A API pública da Kaspa não respondeu.', 503);
  }
  if (response.status === 404) throw new HttpError('NOT_INDEXED', 'A transação ainda não está indexada na API pública. Tenta novamente dentro de momentos.', 409);
  if (!response.ok) throw new HttpError('API_UNAVAILABLE', `A API pública respondeu ${response.status}.`, 503);
  const payload = await response.json().catch(() => null);
  const tx = payload?.value ?? payload;
  if (tx?.is_accepted !== true) throw new HttpError('NOT_ACCEPTED', 'A transação ainda não foi aceite pela rede.', 409);
  return tx;
}

function outputTo(tx, address, minimumSompi = 0n) {
  const outputs = Array.isArray(tx?.outputs) ? tx.outputs : [];
  const minimum = BigInt(minimumSompi);
  return outputs.some((output) => output.script_public_key_address === address && BigInt(output.amount ?? 0) >= minimum);
}

async function verifyOwner(rootTxid, owner) {
  const tx = await fetchTx(rootTxid);
  if (!outputTo(tx, owner, 0n)) throw new HttpError('OWNER_MISMATCH', 'A transação não pertence ao endereço indicado.', 403);
  return tx;
}

async function activeSubscription(db, owner) {
  const row = await db.prepare('SELECT expires_at FROM subscriptions WHERE owner = ?').bind(owner).first();
  return row && Number(row.expires_at) > Date.now() ? row : null;
}

async function subscriptionPayload(db, owner) {
  const row = await db.prepare('SELECT expires_at, last_txid FROM subscriptions WHERE owner = ?').bind(owner).first();
  return subscriptionState(owner, row ? {expiresAt: Number(row.expires_at), lastTxid: row.last_txid} : null, Date.now());
}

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

async function handleQuote(url) {
  const cache = caches.default;
  const cacheKey = new Request(new URL('/api/quote', url).toString(), {method: 'GET'});
  const hit = await cache.match(cacheKey);
  if (hit) return hit;
  const payload = (await fetchCoinGeckoQuote()) || (await fetchCoinPaprikaQuote()) || {ok: false};
  const response = new Response(JSON.stringify(payload), {
    status: 200,
    headers: {'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': payload.ok ? `public, max-age=${QUOTE_TTL_SECONDS}` : 'no-store'},
  });
  if (payload.ok) { try { await cache.put(cacheKey, response.clone()); } catch {} }
  return response;
}

async function handleApi(request, env, url) {
  const method = request.method || 'GET';
  if (url.pathname === '/api/quote' && method === 'GET') return await handleQuote(url);
  const db = env.CELLS_DB;
  if (!db) throw new HttpError('NO_DATABASE', 'Falta o binding D1 CELLS_DB.', 500);

  if (url.pathname === '/api/health' && method === 'GET') {
    const row = await db.prepare('SELECT COUNT(*) AS cells, COUNT(DISTINCT owner) AS owners FROM cells').first();
    return json({ok: true, network: 'testnet-10', archive: true, cells: Number(row?.cells || 0), owners: Number(row?.owners || 0)});
  }

  if (url.pathname === '/api/cells' && method === 'GET') {
    const owner = url.searchParams.get('owner') || '';
    if (!OWNER.test(owner)) throw new HttpError('INVALID_OWNER', 'Endereço inválido.');
    const {results} = await db.prepare('SELECT txid, owner, kind, title, mime, size, cells, fee_sompi AS feeSompi, created_at AS createdAt FROM cells WHERE owner = ? ORDER BY created_at DESC LIMIT 300').bind(owner).all();
    return json({cells: (results || []).map((row) => ({...row, archived: true}))});
  }

  if (url.pathname === '/api/cells' && method === 'POST') {
    let record;
    try { record = validateRecord(await request.json()); } catch (error) { if (error instanceof HttpError) throw error; throw new HttpError('INVALID_JSON', 'JSON inválido.'); }
    const rootTx = await verifyOwner(record.txid, record.owner);
    if (!(await activeSubscription(db, record.owner))) {
      const firstTxid = record.txs[0].txid;
      const firstTx = firstTxid === record.txid ? rootTx : await fetchTx(firstTxid);
      if (!outputTo(firstTx, TREASURY_ADDRESS, PER_PUBLICATION_SOMPI)) {
        throw new HttpError('FEE_REQUIRED', 'A primeira transação desta publicação tem de incluir a fee da KaspaCell (0,30 KAS) ou um plano mensal ativo.', 402);
      }
    }
    const statements = record.txs.map((tx) => db.prepare('INSERT INTO txs (txid, json, created_at) VALUES (?, ?, ?) ON CONFLICT(txid) DO UPDATE SET json = excluded.json').bind(tx.txid, tx.json, record.createdAt));
    statements.push(db.prepare('INSERT INTO cells (txid, owner, kind, title, mime, size, cells, fee_sompi, created_at, archived) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1) ON CONFLICT(txid) DO UPDATE SET owner = excluded.owner, kind = excluded.kind, title = excluded.title, mime = excluded.mime, size = excluded.size, cells = excluded.cells, fee_sompi = excluded.fee_sompi, created_at = excluded.created_at, archived = 1').bind(record.txid, record.owner, record.kind, record.title, record.mime, record.size, record.cells, record.feeSompi, record.createdAt));
    await db.batch(statements);
    return json({cell: {txid: record.txid, owner: record.owner, kind: record.kind, title: record.title, mime: record.mime, size: record.size, cells: record.cells, feeSompi: record.feeSompi, createdAt: record.createdAt, archived: true}}, 201);
  }

  if (url.pathname === '/api/subscription' && method === 'GET') {
    const owner = url.searchParams.get('owner') || '';
    if (!OWNER.test(owner)) throw new HttpError('INVALID_OWNER', 'Endereço inválido.');
    return json(await subscriptionPayload(db, owner));
  }

  if (url.pathname === '/api/subscription' && method === 'POST') {
    let body;
    try { body = await request.json(); } catch { throw new HttpError('INVALID_JSON', 'JSON inválido.'); }
    const owner = body?.owner;
    const txid = body?.txid;
    if (typeof owner !== 'string' || !OWNER.test(owner)) throw new HttpError('INVALID_OWNER', 'Endereço inválido.');
    if (typeof txid !== 'string' || !HEX64.test(txid)) throw new HttpError('INVALID_TXID', 'txid inválido.');
    const tx = await fetchTx(txid);
    if (!outputTo(tx, owner, 0n)) throw new HttpError('OWNER_MISMATCH', 'O pagamento do plano não pertence ao endereço indicado.', 403);
    if (!outputTo(tx, TREASURY_ADDRESS, MONTHLY_SOMPI)) throw new HttpError('INVALID_PAYMENT', 'O pagamento do plano mensal não chegou à tesouraria da KaspaCell.', 402);
    const payloadBytes = hexToBytes(tx.payload);
    const payload = payloadBytes ? parseSubscriptionPayload(payloadBytes) : null;
    if (!payload || payload.owner !== owner || payload.kind !== 'monthly' || payload.days !== MONTHLY_DAYS || BigInt(payload.priceSompi) < MONTHLY_SOMPI) {
      throw new HttpError('INVALID_PAYMENT', 'O pagamento não corresponde ao plano mensal da KaspaCell.', 400);
    }
    const used = await db.prepare('SELECT owner FROM payments WHERE txid = ?').bind(txid).first();
    if (used) {
      if (used.owner !== owner) throw new HttpError('PAYMENT_ALREADY_USED', 'Este pagamento já foi usado por outro endereço.', 409);
      return json(await subscriptionPayload(db, owner));
    }
    const current = await db.prepare('SELECT expires_at FROM subscriptions WHERE owner = ?').bind(owner).first();
    const base = Math.max(Date.now(), Number(current?.expires_at || 0));
    const expiresAt = base + MONTHLY_DAYS * DAY_MS;
    const now = Date.now();
    await db.batch([
      db.prepare('INSERT INTO payments (txid, owner, kind, amount_sompi, days, created_at) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(txid) DO NOTHING').bind(txid, owner, 'monthly', MONTHLY_SOMPI.toString(), MONTHLY_DAYS, now),
      db.prepare('INSERT INTO subscriptions (owner, expires_at, last_txid, updated_at) VALUES (?, ?, ?, ?) ON CONFLICT(owner) DO UPDATE SET expires_at = excluded.expires_at, last_txid = excluded.last_txid, updated_at = excluded.updated_at').bind(owner, expiresAt, txid, now),
    ]);
    return json(await subscriptionPayload(db, owner));
  }

  if (url.pathname.startsWith('/api/archive/') && method === 'GET') {
    const txid = url.pathname.slice('/api/archive/'.length);
    if (!HEX64.test(txid)) throw new HttpError('INVALID_TXID', 'txid inválido.');
    const row = await db.prepare('SELECT json FROM txs WHERE txid = ?').bind(txid).first();
    if (!row?.json) return json({error: 'Not found', code: 'NOT_FOUND'}, 404);
    return json({txid, json: row.json});
  }

  return json({error: 'Not found', code: 'NOT_FOUND'}, 404);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    try {
      if (url.pathname.startsWith('/api/')) return await handleApi(request, env, url);
      const route = url.pathname.replace(/\/+$/, '') || '/';
      if (APP_ROUTES.has(route) || /^\/c\/[a-f0-9]{64}$/i.test(route)) {
        const asset = await env.ASSETS.fetch(new URL('/index.html', url).toString());
        return new Response(asset.body, {status: asset.status, headers: {'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store'}});
      }
      return env.ASSETS.fetch(request);
    } catch (error) {
      const status = error instanceof HttpError ? error.status : 500;
      return json({error: error?.message || 'Erro interno', code: error?.code || 'ERROR'}, status);
    }
  },
};
