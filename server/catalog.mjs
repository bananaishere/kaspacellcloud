// Small catalog + archive + subscription store. Mirrors what the Cloudflare Worker does with D1:
//   - entries keyed by wallet address (so "my cells" and the vault list follow the wallet)
//   - signed transactions kept by txid (so old links stay readable and verifiable against the txid)
//   - monthly plans bound to the wallet address (30 prepaid days, no accounts/emails)
import fs from 'node:fs/promises';
import path from 'node:path';
import {
  OWNER_RE, PER_PUBLICATION_SOMPI, MONTHLY_SOMPI, MONTHLY_DAYS, TREASURY_ADDRESS,
  parseSubscriptionPayload, hexToBytes, subscriptionState,
} from '../js/pricing.js';

const HEX64 = /^[a-f0-9]{64}$/;
const OWNER = OWNER_RE;
const KINDS = new Set(['page', 'file', 'album', 'share', 'vault']);
const DAY_MS = 86400000;

export class CatalogError extends Error {
  constructor(code, message, status = 400) { super(message || code); this.code = code; this.status = status; }
}

export function createCatalog({dataDir, apiBase = 'https://api-tn10.kaspa.org', fetchImpl = fetch, now = () => Date.now()}) {
  const cellsFile = path.join(dataDir, 'cells.json');
  const subsFile = path.join(dataDir, 'subscriptions.json');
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
  async function readSubs() {
    try {
      const data = JSON.parse(await fs.readFile(subsFile, 'utf8'));
      return {subscriptions: data?.subscriptions || {}, payments: data?.payments || {}};
    } catch { return {subscriptions: {}, payments: {}}; }
  }
  async function writeSubs(data) {
    await fs.mkdir(dataDir, {recursive: true});
    const tmp = `${subsFile}.${process.pid}.tmp`;
    await fs.writeFile(tmp, JSON.stringify(data, null, 1));
    await fs.rename(tmp, subsFile);
  }
  async function writeTx(txid, json) {
    await fs.mkdir(txsDir, {recursive: true});
    await fs.writeFile(path.join(txsDir, txid + '.json'), json);
  }
  async function readTx(txid) {
    try { return await fs.readFile(path.join(txsDir, txid + '.json'), 'utf8'); } catch { return null; }
  }
  const serialize = (task) => { const run = queue.then(task, task); queue = run.catch(() => {}); return run; };

  async function fetchTx(txid) {
    let response;
    try {
      response = await fetchImpl(`${apiBase}/transactions/${txid}`, {headers: {Accept: 'application/json'}, signal: AbortSignal.timeout(8000)});
    } catch {
      throw new CatalogError('API_UNAVAILABLE', 'A API pública da Kaspa não respondeu.', 503);
    }
    if (response.status === 404) throw new CatalogError('NOT_INDEXED', 'A transação ainda não está indexada na API pública. Tenta novamente dentro de momentos.', 409);
    if (!response.ok) throw new CatalogError('API_UNAVAILABLE', `A API pública respondeu ${response.status}.`, 503);
    const json = await response.json().catch(() => null);
    const tx = json?.value ?? json;
    if (tx?.is_accepted !== true) throw new CatalogError('NOT_ACCEPTED', 'A transação ainda não foi aceite pela rede.', 409);
    return tx;
  }

  function outputTo(tx, address, minimumSompi = 0n) {
    const outputs = Array.isArray(tx?.outputs) ? tx.outputs : [];
    const minimum = BigInt(minimumSompi);
    return outputs.some((output) => output.script_public_key_address === address && BigInt(output.amount ?? 0) >= minimum);
  }

  async function verifyOwner(rootTxid, owner) {
    const tx = await fetchTx(rootTxid);
    if (!outputTo(tx, owner, 0n)) throw new CatalogError('OWNER_MISMATCH', 'A transação não pertence ao endereço indicado.', 403);
    return tx;
  }

  async function hasActiveSubscription(owner) {
    const data = await readSubs();
    return subscriptionState(owner, data.subscriptions[owner], now()).active;
  }

  async function verifyPublicationFee(firstTxid, rootTxid, rootTx, owner) {
    if (await hasActiveSubscription(owner)) return;
    const firstTx = firstTxid === rootTxid ? rootTx : await fetchTx(firstTxid);
    if (!outputTo(firstTx, TREASURY_ADDRESS, PER_PUBLICATION_SOMPI)) {
      throw new CatalogError('FEE_REQUIRED', 'A primeira transação desta publicação tem de incluir a fee da KaspaCell (0,70 KAS) ou um plano mensal ativo.', 402);
    }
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
    const createdAt = Number.isFinite(Number(record.createdAt)) ? Number(record.createdAt) : now();
    const feeSompi = /^\d+$/.test(String(record.feeSompi ?? '')) ? String(record.feeSompi) : '0';
    return {txid: record.rootTxid, owner: record.owner, kind: record.kind, title, mime, size, cells: record.txs.length, feeSompi, createdAt, txs: record.txs};
  }

  async function register(record) {
    const clean = validateRecord(record);
    const rootTx = await verifyOwner(clean.txid, clean.owner);
    await verifyPublicationFee(clean.txs[0].txid, clean.txid, rootTx, clean.owner);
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

  async function subscription(owner) {
    if (typeof owner !== 'string' || !OWNER.test(owner)) throw new CatalogError('INVALID_OWNER', 'Endereço inválido.');
    const data = await readSubs();
    return subscriptionState(owner, data.subscriptions[owner], now());
  }

  async function activateSubscription({owner, txid} = {}) {
    if (typeof owner !== 'string' || !OWNER.test(owner)) throw new CatalogError('INVALID_OWNER', 'Endereço inválido.');
    if (typeof txid !== 'string' || !HEX64.test(txid)) throw new CatalogError('INVALID_TXID', 'txid inválido.');
    const tx = await fetchTx(txid);
    if (!outputTo(tx, owner, 0n)) throw new CatalogError('OWNER_MISMATCH', 'O pagamento do plano não pertence ao endereço indicado.', 403);
    if (!outputTo(tx, TREASURY_ADDRESS, MONTHLY_SOMPI)) throw new CatalogError('INVALID_PAYMENT', 'O pagamento do plano mensal não chegou à tesouraria da KaspaCell.', 402);
    const bytes = hexToBytes(tx.payload);
    const payload = bytes ? parseSubscriptionPayload(bytes) : null;
    if (!payload || payload.owner !== owner || payload.kind !== 'monthly' || payload.days !== MONTHLY_DAYS || BigInt(payload.priceSompi) < MONTHLY_SOMPI) {
      throw new CatalogError('INVALID_PAYMENT', 'O pagamento não corresponde ao plano mensal da KaspaCell.', 400);
    }
    return serialize(async () => {
      const data = await readSubs();
      const used = data.payments[txid];
      if (used) {
        if (used.owner !== owner) throw new CatalogError('PAYMENT_ALREADY_USED', 'Este pagamento já foi usado por outro endereço.', 409);
        return subscriptionState(owner, data.subscriptions[owner], now());
      }
      const current = data.subscriptions[owner];
      const base = Math.max(now(), Number(current?.expiresAt || 0));
      const expiresAt = base + MONTHLY_DAYS * DAY_MS;
      data.payments[txid] = {owner, kind: 'monthly', amountSompi: MONTHLY_SOMPI.toString(), days: MONTHLY_DAYS, at: now()};
      data.subscriptions[owner] = {expiresAt, lastTxid: txid, updatedAt: now()};
      await writeSubs(data);
      return subscriptionState(owner, data.subscriptions[owner], now());
    });
  }

  async function stats() {
    const entries = await readCells();
    return {cells: entries.length, owners: new Set(entries.map((entry) => entry.owner)).size};
  }

  return {register, list, archive, stats, subscription, activateSubscription};
}
