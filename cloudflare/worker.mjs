// Cloudflare Worker: static app + /api/* catalog and archive backed by D1 (binding CELLS_DB).
// Same API contract as server.mjs + server/catalog.mjs, so the browser code does not change.
const OWNER = /^kaspatest:[qpzry9x8gf2tvdw0s3jn54khce6mua7l]{40,80}$/;
const HEX64 = /^[a-f0-9]{64}$/;
const KINDS = new Set(['page', 'file', 'album', 'share', 'vault']);
const APP_ROUTES = new Set(['/', '/criar', '/celulas', '/cofre', '/abrir', '/como-funciona', '/privacidade', '/seguranca', '/termos']);
const API_BASE = 'https://api-tn10.kaspa.org';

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

async function verifyOwner(rootTxid, owner) {
  let response;
  try {
    response = await fetch(`${API_BASE}/transactions/${rootTxid}`, {headers: {Accept: 'application/json'}});
  } catch {
    throw new HttpError('API_UNAVAILABLE', 'A API pública da Kaspa não respondeu.', 503);
  }
  if (response.status === 404) throw new HttpError('NOT_INDEXED', 'A transação ainda não está indexada na API pública. Tenta novamente dentro de momentos.', 409);
  if (!response.ok) throw new HttpError('API_UNAVAILABLE', `A API pública respondeu ${response.status}.`, 503);
  const payload = await response.json().catch(() => null);
  const tx = payload?.value ?? payload;
  if (tx?.is_accepted !== true) throw new HttpError('NOT_ACCEPTED', 'A transação ainda não foi aceite pela rede.', 409);
  const outputs = Array.isArray(tx?.outputs) ? tx.outputs : [];
  if (!outputs.some((output) => output.script_public_key_address === owner)) throw new HttpError('OWNER_MISMATCH', 'A transação não pertence ao endereço indicado.', 403);
}

async function handleApi(request, env, url) {
  const db = env.CELLS_DB;
  if (!db) throw new HttpError('NO_DATABASE', 'Falta o binding D1 CELLS_DB.', 500);
  const method = request.method || 'GET';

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
    await verifyOwner(record.txid, record.owner);
    const statements = record.txs.map((tx) => db.prepare('INSERT INTO txs (txid, json, created_at) VALUES (?, ?, ?) ON CONFLICT(txid) DO UPDATE SET json = excluded.json').bind(tx.txid, tx.json, record.createdAt));
    statements.push(db.prepare('INSERT INTO cells (txid, owner, kind, title, mime, size, cells, fee_sompi, created_at, archived) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1) ON CONFLICT(txid) DO UPDATE SET owner = excluded.owner, kind = excluded.kind, title = excluded.title, mime = excluded.mime, size = excluded.size, cells = excluded.cells, fee_sompi = excluded.fee_sompi, created_at = excluded.created_at, archived = 1').bind(record.txid, record.owner, record.kind, record.title, record.mime, record.size, record.cells, record.feeSompi, record.createdAt));
    await db.batch(statements);
    return json({cell: {txid: record.txid, owner: record.owner, kind: record.kind, title: record.title, mime: record.mime, size: record.size, cells: record.cells, feeSompi: record.feeSompi, createdAt: record.createdAt, archived: true}}, 201);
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
