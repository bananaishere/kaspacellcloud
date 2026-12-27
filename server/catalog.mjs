// Small catalog + archive store. Mirrors what the Cloudflare Worker will do with D1:
//   - entries keyed by wallet address (so "my cells" and the vault list follow the wallet)
//   - signed transactions kept by txid (so old links stay readable and verifiable against the txid)
import fs from 'node:fs/promises';
import path from 'node:path';

const HEX64 = /^[a-f0-9]{64}$/;
const OWNER = /^kaspatest:[qpzry9x8gf2tvdw0s3jn54khce6mua7l]{40,80}$/;
const KINDS = new Set(['page', 'file', 'album', 'share', 'vault']);

export class CatalogError extends Error {
  constructor(code, message, status = 400) { super(message || code); this.code = code; this.status = status; }
}

export function createCatalog({dataDir, apiBase = 'https://api-tn10.kaspa.org', fetchImpl = fetch}) {
  const cellsFile = path.join(dataDir, 'cells.json');
  const txsDir = path.join(dataDir, 'txs');
  let queue = Promise.resolve();

  async function readCells() {
    try { const list = JSON.parse(await fs.readFile(cellsFile, 'utf8')); return Array.isArray(list) ? list : []; } catch { return []; }
  }
  async function writeCells(list) {
    await fs.mkdir(dataDir, {recursive: true});
    const tmp = `${cellsFile}.${process.pid}.tmp`;
    await fs.writeFile(tmp, JSON.stringify(list, null, 1));
    await fs.rename(tmp, cellsFile);
  }
  async function writeTx(txid, json) {
    await fs.mkdir(txsDir, {recursive: true});
    await fs.writeFile(path.join(txsDir, txid + '.json'), json);
  }
  async function readTx(txid) {
    try { return await fs.readFile(path.join(txsDir, txid + '.json'), 'utf8'); } catch { return null; }
  }
  const serialize = (task) => { const run = queue.then(task, task); queue = run.catch(() => {}); return run; };

  async function verifyOwner(rootTxid, owner) {
    let response;
    try {
      response = await fetchImpl(`${apiBase}/transactions/${rootTxid}`, {headers: {Accept: 'application/json'}, signal: AbortSignal.timeout(8000)});
    } catch {
      throw new CatalogError('API_UNAVAILABLE', 'A API pública da Kaspa não respondeu.', 503);
    }
    if (response.status === 404) throw new CatalogError('NOT_INDEXED', 'A transação ainda não está indexada na API pública. Tenta novamente dentro de momentos.', 409);
    if (!response.ok) throw new CatalogError('API_UNAVAILABLE', `A API pública respondeu ${response.status}.`, 503);
    const json = await response.json().catch(() => null);
    const tx = json?.value ?? json;
    if (tx?.is_accepted !== true) throw new CatalogError('NOT_ACCEPTED', 'A transação ainda não foi aceite pela rede.', 409);
    const outputs = Array.isArray(tx?.outputs) ? tx.outputs : [];
    if (!outputs.some((output) => output.script_public_key_address === owner)) throw new CatalogError('OWNER_MISMATCH', 'A transação não pertence ao endereço indicado.', 403);
  }

  function validateRecord(record) {
    if (!record || typeof record !== 'object') throw new CatalogError('INVALID_RECORD', 'Registo inválido.');
    if (typeof record.owner !== 'string' || !OWNER.test(record.owner)) throw new CatalogError('INVALID_OWNER', 'Endereço inválido.');
    if (!KINDS.has(record.kind)) throw new CatalogError('INVALID_KIND', 'Tipo inválido.');
    if (typeof record.rootTxid !== 'string' || !HEX64.test(record.rootTxid)) throw new CatalogError('INVALID_TXID', 'txid inválido.');
    const title = record.kind === 'vault' ? '' : String(record.title ?? '').slice(0, 160);
    const mime = record.kind === 'vault' ? 'application/x-kaspacell-vault' : String(record.mime ?? 'application/octet-stream').slice(0, 120);
    const size = Number(record.size);
    if (!Number.isSafeInteger(size) || size < 0) throw new CatalogError('INVALID_SIZE', 'Tamanho inválido.');
    if (!Array.isArray(record.txs) || record.txs.length < 1 || record.txs.length > 400) throw new CatalogError('INVALID_TXS', 'Transações em falta.');
    const seen = new Set();
    for (const tx of record.txs) {
      if (!tx || !HEX64.test(tx.txid) || typeof tx.json !== 'string' || tx.json.length > 800000 || seen.has(tx.txid)) throw new CatalogError('INVALID_TXS', 'Transação inválida.');
      seen.add(tx.txid);
    }
    if (!seen.has(record.rootTxid)) throw new CatalogError('INVALID_TXS', 'A transação raiz não está incluída.');
    const createdAt = Number.isFinite(Number(record.createdAt)) ? Number(record.createdAt) : Date.now();
    const feeSompi = /^\d+$/.test(String(record.feeSompi ?? '')) ? String(record.feeSompi) : '0';
    return {txid: record.rootTxid, owner: record.owner, kind: record.kind, title, mime, size, cells: record.txs.length, feeSompi, createdAt, txs: record.txs};
  }

  async function register(record) {
    const clean = validateRecord(record);
    await verifyOwner(clean.txid, clean.owner);
    return serialize(async () => {
      for (const tx of clean.txs) await writeTx(tx.txid, tx.json);
      const entries = await readCells();
      const entry = {txid: clean.txid, owner: clean.owner, kind: clean.kind, title: clean.title, mime: clean.mime, size: clean.size, cells: clean.cells, feeSompi: clean.feeSompi, createdAt: clean.createdAt, archived: true};
      const index = entries.findIndex((item) => item.txid === entry.txid);
      if (index >= 0) entries[index] = entry; else entries.push(entry);
      await writeCells(entries);
      return entry;
    });
  }

  async function list(owner) {
    if (typeof owner !== 'string' || !OWNER.test(owner)) throw new CatalogError('INVALID_OWNER', 'Endereço inválido.');
    const entries = await readCells();
    return entries.filter((entry) => entry.owner === owner).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)).slice(0, 300);
  }

  async function archive(txid) {
    if (typeof txid !== 'string' || !HEX64.test(txid)) throw new CatalogError('INVALID_TXID', 'txid inválido.');
    const json = await readTx(txid);
    return json ? {txid, json} : null;
  }

  async function stats() {
    const entries = await readCells();
    return {cells: entries.length, owners: new Set(entries.map((entry) => entry.owner)).size};
  }

  return {register, list, archive, stats};
}
