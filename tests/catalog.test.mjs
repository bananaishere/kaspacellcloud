import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp, rm} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {createCatalog, CatalogError} from '../server/catalog.mjs';

const OWNER = 'kaspatest:qqrlyjmkdgpn9fy2j2e8re0ljepctel89uf4e4adclslj0jcd7wexnlsewd5v';
const OTHER = 'kaspatest:qq4rqeh3dfex69687lcyddad0cltns97y920z0een9gsn6d8vn89zwj63wtmg';
const txid = (c) => c.repeat(64);

function mockApi(owners) {
  return async (url) => {
    const id = String(url).split('/transactions/')[1];
    if (!owners[id]) return {status: 404, ok: false, json: async () => ({detail: 'not found'})};
    return {status: 200, ok: true, json: async () => ({value: {transaction_id: id, is_accepted: true, outputs: [{script_public_key_address: owners[id], amount: '1'}]}})};
  };
}

test('catalog registers cells by owner, lists them and archives signed transactions', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'cells-catalog-'));
  try {
    const owners = {[txid('a')]: OWNER, [txid('b')]: OWNER, [txid('c')]: OTHER, [txid('d')]: OWNER};
    const catalog = createCatalog({dataDir: dir, apiBase: 'https://api.test', fetchImpl: mockApi(owners)});
    const base = {owner: OWNER, kind: 'page', title: 'Café', mime: 'text/html', size: 100, feeSompi: '1500', createdAt: 1000, rootTxid: txid('a'), txs: [{txid: txid('a'), json: '{"payload":"aa"}'}]};
    const entry = await catalog.register(base);
    assert.equal(entry.txid, txid('a')); assert.equal(entry.cells, 1); assert.equal(entry.archived, true);
    await catalog.register({...base, kind: 'file', title: 'foto.jpg', mime: 'image/jpeg', createdAt: 2000, rootTxid: txid('b'), txs: [{txid: txid('1'), json: '{"payload":"01"}'}, {txid: txid('b'), json: '{"payload":"bb"}'}]});
    await catalog.register({...base, owner: OWNER, kind: 'vault', title: 'ignored', mime: 'x', size: 50, createdAt: 3000, rootTxid: txid('d'), txs: [{txid: txid('d'), json: '{"payload":"dd"}'}]});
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

test('catalog rejects owner mismatches, unindexed transactions and malformed records', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'cells-catalog-'));
  try {
    const owners = {[txid('a')]: OTHER};
    const catalog = createCatalog({dataDir: dir, apiBase: 'https://api.test', fetchImpl: mockApi(owners)});
    const valid = {owner: OWNER, kind: 'page', title: 'x', mime: 'text/html', size: 10, feeSompi: '1', createdAt: 1, rootTxid: txid('a'), txs: [{txid: txid('a'), json: '{}'}]};
    await assert.rejects(catalog.register(valid), (e) => e instanceof CatalogError && e.code === 'OWNER_MISMATCH' && e.status === 403);
    await assert.rejects(catalog.register({...valid, rootTxid: txid('f'), txs: [{txid: txid('f'), json: '{}'}]}), (e) => e.code === 'NOT_INDEXED' && e.status === 409);
    await assert.rejects(catalog.register({...valid, kind: 'other'}), (e) => e.code === 'INVALID_KIND');
    await assert.rejects(catalog.register({...valid, rootTxid: txid('a'), txs: [{txid: txid('9'), json: '{}'}]}), (e) => e.code === 'INVALID_TXS');
    await assert.rejects(catalog.register({...valid, owner: 'kaspa:qqrlyjmkdgpn9fy2j2e8re0ljepctel89uf4e4adclslj0jcd7wexnlsewd5v'}), (e) => e.code === 'INVALID_OWNER');
    await assert.rejects(catalog.list('kaspatest:short'), (e) => e.code === 'INVALID_OWNER');
    await assert.rejects(catalog.archive('nope'), (e) => e.code === 'INVALID_TXID');
    const failing = createCatalog({dataDir: dir, apiBase: 'https://api.test', fetchImpl: async () => { throw Error('offline'); }});
    await assert.rejects(failing.register({...valid, rootTxid: txid('e'), txs: [{txid: txid('e'), json: '{}'}]}), (e) => e.code === 'API_UNAVAILABLE' && e.status === 503);
  } finally { await rm(dir, {recursive: true, force: true}); }
});
