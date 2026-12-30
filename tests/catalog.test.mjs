import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp, rm} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {createCatalog, CatalogError} from '../server/catalog.mjs';
import {PER_PUBLICATION_SOMPI, MONTHLY_SOMPI, MONTHLY_DAYS, TREASURY_ADDRESS, encodeSubscriptionPayload, hexToBytes} from '../js/pricing.js';

const OWNER = 'kaspatest:qqrlyjmkdgpn9fy2j2e8re0ljepctel89uf4e4adclslj0jcd7wexnlsewd5v';
const OTHER = 'kaspatest:qq4rqeh3dfex69687lcyddad0cltns97y920z0een9gsn6d8vn89zwj63wtmg';
const txid = (c) => c.repeat(64);
const out = (address, amount) => ({script_public_key_address: address, amount: String(amount)});
const paidTx = (owner) => ({outputs: [out(owner, 1), out(TREASURY_ADDRESS, PER_PUBLICATION_SOMPI)]});
const hex = (bytes) => [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');

// Minimal public API mock: txid -> {outputs, payload?}.
function mockApi(txs) {
  return async (url) => {
    const id = String(url).split('/transactions/')[1];
    if (!txs[id]) return {status: 404, ok: false, json: async () => ({detail: 'not found'})};
    return {status: 200, ok: true, json: async () => ({value: {transaction_id: id, is_accepted: true, ...txs[id]}})};
  };
}

test('catalog registers cells by owner, lists them and archives signed transactions', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'cells-catalog-'));
  try {
    const txs = {
      [txid('a')]: paidTx(OWNER),
      [txid('1')]: paidTx(OWNER), // first transaction of the multi-tx file carries the fee
      [txid('b')]: {outputs: [out(OWNER, 1)]}, // root manifest
      [txid('c')]: {outputs: [out(OTHER, 1)]},
      [txid('d')]: paidTx(OWNER),
    };
    const catalog = createCatalog({dataDir: dir, apiBase: 'https://api.test', fetchImpl: mockApi(txs)});
    const base = {owner: OWNER, kind: 'page', title: 'Café', mime: 'text/html', size: 100, feeSompi: '1500', createdAt: 1000, rootTxid: txid('a'), txs: [{txid: txid('a'), json: '{"payload":"aa"}'}]};
    const entry = await catalog.register(base);
    assert.equal(entry.txid, txid('a')); assert.equal(entry.cells, 1); assert.equal(entry.archived, true);
    await catalog.register({...base, kind: 'file', title: 'foto.jpg', mime: 'image/jpeg', createdAt: 2000, rootTxid: txid('b'), txs: [{txid: txid('1'), json: '{"payload":"01"}'}, {txid: txid('b'), json: '{"payload":"bb"}'}]});
    await catalog.register({...base, kind: 'vault', title: 'ignored', mime: 'x', size: 50, createdAt: 3000, rootTxid: txid('d'), txs: [{txid: txid('d'), json: '{"payload":"dd"}'}]});
    const list = await catalog.list(OWNER);
    assert.equal(list.length, 3);
    assert.equal(list[0].txid, txid('d')); // newest first
    assert.equal(list[0].title, ''); // vault titles are never stored
    assert.equal(list[0].mime, 'application/x-kaspacell-vault');
    assert.equal(list[1].cells, 2);
    const archived = await catalog.archive(txid('b'));
    assert.equal(archived.txid, txid('b')); assert.equal(archived.json, '{"payload":"bb"}');
    assert.equal(await catalog.archive(txid('c')), null);
    assert.deepEqual(await catalog.stats(), {cells: 3, owners: 1});
  } finally { await rm(dir, {recursive: true, force: true}); }
});

test('catalog rejects publications without the KaspaCell fee unless the wallet has an active monthly plan', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'cells-catalog-'));
  const now = 1700000000000;
  try {
    const payload = encodeSubscriptionPayload({owner: OWNER, days: MONTHLY_DAYS, priceSompi: MONTHLY_SOMPI.toString(), nonce: 'abcd1234'});
    const txs = {
      [txid('e')]: {outputs: [out(OWNER, 5)]}, // no fee output
      [txid('f')]: {outputs: [out(OWNER, 90000000000n), out(TREASURY_ADDRESS, MONTHLY_SOMPI)], payload: hex(payload)},
      [txid('8')]: {outputs: [out(OWNER, 90000000000n), out(TREASURY_ADDRESS, MONTHLY_SOMPI)], payload: hex(encodeSubscriptionPayload({owner: OWNER, nonce: 'beef5678'}))},
      [txid('7')]: {outputs: [out(OTHER, 5)]},
    };
    const catalog = createCatalog({dataDir: dir, apiBase: 'https://api.test', fetchImpl: mockApi(txs), now: () => now});
    const record = {owner: OWNER, kind: 'page', title: 'Sem fee', mime: 'text/html', size: 10, feeSompi: '1', createdAt: now, rootTxid: txid('e'), txs: [{txid: txid('e'), json: '{}'}]};
    await assert.rejects(catalog.register(record), (e) => e instanceof CatalogError && e.code === 'FEE_REQUIRED' && e.status === 402);

    const before = await catalog.subscription(OWNER);
    assert.equal(before.active, false); assert.equal(before.monthlySompi, MONTHLY_SOMPI.toString()); assert.equal(before.perPublicationSompi, PER_PUBLICATION_SOMPI.toString()); assert.equal(before.treasury, TREASURY_ADDRESS);

    const activated = await catalog.activateSubscription({owner: OWNER, txid: txid('f')});
    assert.equal(activated.active, true);
    assert.equal(activated.expiresAt, now + MONTHLY_DAYS * 86400000);
    // Replaying the same payment for the same owner is idempotent and does not add days.
    const replay = await catalog.activateSubscription({owner: OWNER, txid: txid('f')});
    assert.equal(replay.expiresAt, activated.expiresAt);
    // Renewing before expiry stacks another 30 days from the current expiry.
    const renewed = await catalog.activateSubscription({owner: OWNER, txid: txid('8')});
    assert.equal(renewed.expiresAt, activated.expiresAt + MONTHLY_DAYS * 86400000);

    const entry = await catalog.register(record);
    assert.equal(entry.txid, txid('e'));
    assert.equal((await catalog.subscription(OWNER)).active, true);
    assert.equal((await catalog.subscription(OTHER)).active, false);
    // Another wallet is still required to pay the fee or buy its own plan.
    await assert.rejects(catalog.register({...record, owner: OTHER, rootTxid: txid('7'), txs: [{txid: txid('7'), json: '{}'}]}), (e) => e.code === 'FEE_REQUIRED');
    // A plan payment needs the right payload owner and a treasury output >= 14.90 KAS.
    await assert.rejects(catalog.activateSubscription({owner: OTHER, txid: txid('f')}), (e) => ['OWNER_MISMATCH', 'INVALID_PAYMENT'].includes(e.code));
    await assert.rejects(catalog.activateSubscription({owner: OWNER, txid: txid('e')}), (e) => e.code === 'INVALID_PAYMENT');
    assert.deepEqual(hexToBytes(hex(payload)), payload);
  } finally { await rm(dir, {recursive: true, force: true}); }
});

test('catalog rejects owner mismatches, unindexed transactions and malformed records', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'cells-catalog-'));
  try {
    const txs = {[txid('a')]: {outputs: [out(OTHER, 1), out(TREASURY_ADDRESS, PER_PUBLICATION_SOMPI)]}};
    const catalog = createCatalog({dataDir: dir, apiBase: 'https://api.test', fetchImpl: mockApi(txs)});
    const valid = {owner: OWNER, kind: 'page', title: 'x', mime: 'text/html', size: 10, feeSompi: '1', createdAt: 1, rootTxid: txid('a'), txs: [{txid: txid('a'), json: '{}'}]};
    await assert.rejects(catalog.register(valid), (e) => e instanceof CatalogError && e.code === 'OWNER_MISMATCH' && e.status === 403);
    await assert.rejects(catalog.register({...valid, rootTxid: txid('f'), txs: [{txid: txid('f'), json: '{}'}]}), (e) => e.code === 'NOT_INDEXED' && e.status === 409);
    await assert.rejects(catalog.register({...valid, kind: 'other'}), (e) => e.code === 'INVALID_KIND');
    await assert.rejects(catalog.register({...valid, rootTxid: txid('a'), txs: [{txid: txid('9'), json: '{}'}]}), (e) => e.code === 'INVALID_TXS');
    await assert.rejects(catalog.register({...valid, owner: 'kaspa:qqrlyjmkdgpn9fy2j2e8re0ljepctel89uf4e4adclslj0jcd7wexnlsewd5v'}), (e) => e.code === 'INVALID_OWNER');
    await assert.rejects(catalog.list('kaspatest:short'), (e) => e.code === 'INVALID_OWNER');
    await assert.rejects(catalog.archive('nope'), (e) => e.code === 'INVALID_TXID');
    await assert.rejects(catalog.subscription('bad'), (e) => e.code === 'INVALID_OWNER');
    await assert.rejects(catalog.activateSubscription({owner: OWNER, txid: 'nope'}), (e) => e.code === 'INVALID_TXID');
    const failing = createCatalog({dataDir: dir, apiBase: 'https://api.test', fetchImpl: async () => { throw Error('offline'); }});
    await assert.rejects(failing.register({...valid, rootTxid: txid('e'), txs: [{txid: txid('e'), json: '{}'}]}), (e) => e.code === 'API_UNAVAILABLE' && e.status === 503);
  } finally { await rm(dir, {recursive: true, force: true}); }
});
