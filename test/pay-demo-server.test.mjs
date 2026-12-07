import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {spawn} from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {hexPayload} from '../pay-demo/lib.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const merchant = 'kaspatest:qrcr94cg97wttesqe666c0tedchgsla8v0t0xtz36h0kq4c9sra7sg874r00y';
const txid = '12'.repeat(32);

async function freePort() {
  const server = http.createServer();
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;
  await new Promise(resolve => server.close(resolve));
  return port;
}

async function waitFor(url) {
  for (let attempt = 0; attempt < 60; attempt++) {
    try {
      const response = await fetch(url);
      if (response.ok) return;
    } catch {}
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  throw Error('PAY_DEMO_SERVER_TIMEOUT');
}

test('pay demo verifies a matching transaction and only then releases delivery', async t => {
  const [payPort, apiPort] = [await freePort(), await freePort()];
  let order = null;
  const api = http.createServer((request, response) => {
    const pathname = new URL(request.url, 'http://127.0.0.1').pathname;
    response.setHeader('Content-Type', 'application/json');
    if (pathname === '/transactions/' + txid && order) {
      return response.end(JSON.stringify({
        transaction_id: txid,
        is_accepted: true,
        payload: hexPayload(order.payload),
        accepting_block_blue_score: 100,
        outputs: [{amount: Number(order.amountSompi), script_public_key_address: order.merchantAddress}],
      }));
    }
    if (pathname === '/info/virtual-chain-blue-score') return response.end(JSON.stringify({blueScore: 105}));
    response.statusCode = 404;
    response.end('{}');
  });
  await new Promise(resolve => api.listen(apiPort, '127.0.0.1', resolve));
  const dataDir = await fs.mkdtemp(path.join(os.tmpdir(), 'pay-demo-test-'));
  const child = spawn(process.execPath, ['pay-demo/server.mjs'], {
    cwd: root,
    env: {
      ...process.env,
      PAY_PORT: String(payPort),
      PAY_API_BASE: 'http://127.0.0.1:' + apiPort,
      PAY_MERCHANT_ADDRESS: merchant,
      PAY_DATA_DIR: dataDir,
      PAY_REQUIRED_CONFIRMATIONS: '1',
    },
    stdio: 'ignore',
  });
  t.after(async () => {
    child.kill();
    await new Promise(resolve => api.close(resolve));
    await fs.rm(dataDir, {recursive: true, force: true});
  });
  const base = 'http://127.0.0.1:' + payPort;
  await waitFor(base + '/api/health');

  const denied = await fetch(base + '/api/orders', {method: 'POST', headers: {'Content-Type': 'application/json', Origin: 'https://evil.example'}, body: '{}'});
  assert.equal(denied.status, 403);

  order = await (await fetch(base + '/api/orders', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: '{}'})).json();
  assert.equal(order.status, 'pending');
  const blocked = await fetch(base + '/delivery/' + order.id);
  assert.equal(blocked.status, 402);

  const bound = await (await fetch(base + '/api/orders/' + order.id + '/tx', {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({txid}),
  })).json();
  assert.equal(bound.status, 'confirmed');
  assert.equal(bound.confirmations, 5);
  assert.equal(bound.deliveryUrl, '/delivery/' + order.id);

  const delivery = await fetch(base + bound.deliveryUrl);
  assert.equal(delivery.status, 200);
  assert.match(await delivery.text(), /KaspaCell Pay/);
  assert.equal(delivery.headers.get('x-order-id'), order.id);
});
