import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {mkdtemp, rm} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {PER_PUBLICATION_SOMPI, MONTHLY_SOMPI, TREASURY_ADDRESS, encodeSubscriptionPayload} from '../js/pricing.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OWNER = 'kaspatest:qqrlyjmkdgpn9fy2j2e8re0ljepctel89uf4e4adclslj0jcd7wexnlsewd5v';
const OTHER = 'kaspatest:qq4rqeh3dfex69687lcyddad0cltns97y920z0een9gsn6d8vn89zwj63wtmg';
const txid = (c) => c.repeat(64);
const out = (address, amount) => ({script_public_key_address: address, amount: String(amount)});

test('dev server: static app, SPA routes, catalog API, fees, monthly plan and archive', async () => {
  const dataDir = await mkdtemp(path.join(os.tmpdir(), 'cells-server-'));
  const monthlyPayload = encodeSubscriptionPayload({owner: OWNER, nonce: 'abcd1234'});
  const monthlyPayloadHex = [...monthlyPayload].map((b) => b.toString(16).padStart(2, '0')).join('');
  const txs = {
    [txid('a')]: {outputs: [out(OWNER, 1), out(TREASURY_ADDRESS, PER_PUBLICATION_SOMPI)]},
    [txid('b')]: {outputs: [out(OTHER, 1)]},
    [txid('9')]: {outputs: [out(OWNER, 5)]}, // accepted tx without the KaspaCell fee
    [txid('7')]: {outputs: [out(OWNER, 90000000000n), out(TREASURY_ADDRESS, MONTHLY_SOMPI)], payload: monthlyPayloadHex},
  };
  const api = http.createServer((request, response) => {
    const id = (request.url || '').split('/transactions/')[1];
    const tx = txs[id];
    if (!tx) { response.writeHead(404, {'Content-Type': 'application/json'}); response.end('{"detail":"Transaction not found"}'); return; }
    response.writeHead(200, {'Content-Type': 'application/json'});
    response.end(JSON.stringify({value: {transaction_id: id, is_accepted: true, ...tx}}));
  });
  api.listen(0, '127.0.0.1'); await once(api, 'listening');
  const apiPort = api.address().port;
  const probe = http.createServer(); probe.listen(0, '127.0.0.1'); await once(probe, 'listening');
  const port = probe.address().port; await new Promise((resolve) => probe.close(resolve));
  const child = spawn(process.execPath, ['server.mjs'], {cwd: root, env: {...process.env, PORT: String(port), CELL_DATA_DIR: dataDir, KASPA_API_BASE: `http://127.0.0.1:${apiPort}`}, stdio: ['ignore', 'pipe', 'inherit']});
  await once(child.stdout, 'data');
  const base = `http://127.0.0.1:${port}`;
  try {
    const home = await fetch(base + '/');
    assert.equal(home.status, 200); assert.match(home.headers.get('content-type'), /text\/html/); assert.match(await home.text(), /Kaspa CellCloud/);
    const spa = await fetch(base + '/celulas'); assert.equal(spa.status, 200); assert.match(await spa.text(), /Kaspa CellCloud/);
    const viewer = await fetch(base + '/c/' + txid('a')); assert.equal(viewer.status, 200); assert.match(await viewer.text(), /Kaspa CellCloud/);
    for (const route of ['/criar', '/privacidade', '/seguranca', '/termos', '/abrir', '/como-funciona']) { const response = await fetch(base + route); assert.equal(response.status, 200, route); assert.match(await response.text(), /Kaspa CellCloud/); }
    assert.equal((await fetch(base + '/app.js')).status, 200);
    assert.equal((await fetch(base + '/js/cell.js')).status, 200);
    assert.equal((await fetch(base + '/sdk/kaspa.js')).status, 200);
    assert.equal((await fetch(base + '/sdk/kaspa_bg.wasm')).status, 200);
    assert.equal((await fetch(base + '/vendor/qrcode.cjs')).status, 200);
    assert.equal((await fetch(base + '/concept.css')).status, 200);
    assert.equal((await fetch(base + '/brand/cellcloud-nova-sidebar.png')).status, 200);
    assert.equal((await fetch(base + '/examples/documento.pdf')).status, 200);
    assert.equal((await fetch(base + '/nope.txt')).status, 404);
    assert.equal((await fetch(base + '/api/health')).status, 200);

    const record = {owner: OWNER, kind: 'page', title: 'Café', mime: 'text/html', size: 100, feeSompi: '1500', createdAt: 1234, rootTxid: txid('a'), txs: [{txid: txid('a'), json: '{"payload":"aa"}'}]};
    const created = await fetch(base + '/api/cells', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(record)});
    assert.equal(created.status, 201);
    const createdJson = await created.json();
    assert.equal(createdJson.cell.txid, txid('a'));
    const list = await (await fetch(base + '/api/cells?owner=' + encodeURIComponent(OWNER))).json();
    assert.equal(list.cells.length, 1); assert.equal(list.cells[0].title, 'Café');
    const archived = await (await fetch(base + '/api/archive/' + txid('a'))).json();
    assert.equal(archived.json, '{"payload":"aa"}');
    assert.equal((await fetch(base + '/api/archive/' + txid('b'))).status, 404);

    // Fee per publication: a tx without the treasury output is rejected until a monthly plan is active.
    const unfunded = {...record, title: 'Sem fee', rootTxid: txid('9'), txs: [{txid: txid('9'), json: '{}'}]};
    const feeRequired = await fetch(base + '/api/cells', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(unfunded)});
    assert.equal(feeRequired.status, 402);
    assert.equal((await feeRequired.json()).code, 'FEE_REQUIRED');

    const subBefore = await (await fetch(base + '/api/subscription?owner=' + encodeURIComponent(OWNER))).json();
    assert.equal(subBefore.active, false); assert.equal(subBefore.monthlySompi, MONTHLY_SOMPI.toString()); assert.equal(subBefore.perPublicationSompi, PER_PUBLICATION_SOMPI.toString()); assert.equal(subBefore.treasury, TREASURY_ADDRESS);
    const activated = await fetch(base + '/api/subscription', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({owner: OWNER, txid: txid('7')})});
    assert.equal(activated.status, 200);
    const sub = await activated.json();
    assert.equal(sub.active, true); assert.ok(sub.expiresAt > Date.now());
    const replay = await (await fetch(base + '/api/subscription', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({owner: OWNER, txid: txid('7')})})).json();
    assert.equal(replay.expiresAt, sub.expiresAt);
    const afterPlan = await fetch(base + '/api/cells', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(unfunded)});
    assert.equal(afterPlan.status, 201);
    const invalidSub = await fetch(base + '/api/subscription', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({owner: OTHER, txid: txid('7')})});
    assert.equal(invalidSub.status, 403);
    assert.equal((await fetch(base + '/api/subscription?owner=bad')).status, 400);

    const spoof = await fetch(base + '/api/cells', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({...record, owner: OWNER, rootTxid: txid('b'), txs: [{txid: txid('b'), json: '{}'}]})});
    assert.equal(spoof.status, 403);
    assert.equal((await spoof.json()).code, 'OWNER_MISMATCH');
    const missing = await fetch(base + '/api/cells', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({...record, rootTxid: txid('f'), txs: [{txid: txid('f'), json: '{}'}]})});
    assert.equal(missing.status, 409);
    assert.equal((await fetch(base + '/api/cells?owner=bad')).status, 400);
  } finally {
    child.kill();
    await new Promise((resolve) => api.close(resolve));
    await rm(dataDir, {recursive: true, force: true});
  }
});
