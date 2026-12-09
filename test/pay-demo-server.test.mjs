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
const storeTxid = '34'.repeat(32);

function request(url, {method = 'GET', headers = {}, body} = {}) {
  return new Promise((resolve, reject) => {
    const req = http.request(url, {method, headers, agent: false}, response => {
      const chunks = [];
      response.on('data', chunk => chunks.push(chunk));
      response.on('end', () => resolve({
        status: response.statusCode,
        headers: response.headers,
        text: Buffer.concat(chunks).toString('utf8'),
      }));
    });
    req.on('error', reject);
    if (body) req.write(body);
    req.end();
  });
}

async function json(url, options = {}) {
  const response = await request(url, options);
  return {...response, value: JSON.parse(response.text || '{}')};
}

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
      const response = await request(url);
      if (response.status === 200) return;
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
    response.setHeader('Connection', 'close');
    if (pathname.startsWith('/transactions/') && order) {
      const requested = pathname.split('/').pop();
      if (requested !== txid && requested !== storeTxid) {
        response.statusCode = 404;
        return response.end('{}');
      }
      return response.end(JSON.stringify({
        transaction_id: requested,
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
      PAY_RPC_URL: '',
    },
    stdio: 'ignore',
  });
  t.after(async () => {
    child.kill();
    api.closeAllConnections?.();
    await new Promise(resolve => api.close(resolve));
    await fs.rm(dataDir, {recursive: true, force: true});
  });
  const base = 'http://127.0.0.1:' + payPort;
  await waitFor(base + '/api/health');

  const denied = await json(base + '/api/orders', {
    method: 'POST',
    headers: {'Content-Type': 'application/json', Origin: 'https://evil.example'},
    body: '{}',
  });
  assert.equal(denied.status, 403);

  order = (await json(base + '/api/orders', {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: '{}',
  })).value;
  assert.equal(order.status, 'pending');
  const blocked = await request(base + '/delivery/' + order.id);
  assert.equal(blocked.status, 402);

  const bound = (await json(base + '/api/orders/' + order.id + '/tx', {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({txid}),
  })).value;
  assert.equal(bound.status, 'confirmed');
  assert.equal(bound.confirmations, 5);
  assert.equal(bound.deliveryUrl, '/delivery/' + order.id);

  const delivery = await request(base + bound.deliveryUrl);
  assert.equal(delivery.status, 200);
  assert.match(delivery.text, /KaspaCell Pay/);
  assert.equal(delivery.headers['x-order-id'], order.id);

  const merchantPage = await request(base + '/merchant.html');
  assert.equal(merchantPage.status, 200);
  assert.match(merchantPage.text, /Painel do comerciante/);
  const sdk = await request(base + '/kaspa-sdk/kaspa.js');
  assert.equal(sdk.status, 200);
  assert.match(sdk.headers['content-type'], /javascript/);
  assert.ok(sdk.text.length > 1000);
  const listed = (await json(base + '/api/orders')).value;
  assert.equal(listed.orders.find(item => item.id === order.id).status, 'confirmed');
  assert.equal(listed.orders.find(item => item.id === order.id).deliveryUrl, '/delivery/' + order.id);

  const createdStore = await json(base + '/api/stores', {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({
      slug: 'test-store',
      name: 'Test Store',
      merchantAddress: merchant,
      product: {
        name: 'Test product',
        description: 'A test digital product',
        priceSompi: '150000000',
        delivery: {type: 'text', value: 'Test delivery text'},
      },
    }),
  });
  assert.equal(createdStore.status, 201);
  assert.equal(createdStore.value.slug, 'test-store');
  assert.equal(createdStore.value.product.priceTkas, '1.5 tKAS');
  assert.equal(createdStore.value.product.delivery, undefined);

  const publicStore = await json(base + '/api/stores/test-store');
  assert.equal(publicStore.status, 200);
  assert.equal(publicStore.value.product.name, 'Test product');

  const storeOrder = (await json(base + '/api/stores/test-store/orders', {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: '{}',
  })).value;
  assert.equal(storeOrder.storeSlug, 'test-store');
  assert.equal(storeOrder.amountSompi, '150000000');
  order = storeOrder;
  const storeBound = (await json(base + '/api/orders/' + storeOrder.id + '/tx', {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({txid: storeTxid}),
  })).value;
  assert.equal(storeBound.status, 'confirmed');
  assert.equal(storeBound.storeSlug, 'test-store');
  const storeDelivery = await request(base + '/delivery/' + storeOrder.id);
  assert.equal(storeDelivery.status, 200);
  assert.equal(storeDelivery.text, 'Test delivery text');
  const storeOrders = (await json(base + '/api/orders?store=test-store')).value;
  assert.equal(storeOrders.orders.length, 1);
  assert.equal(storeOrders.orders[0].id, storeOrder.id);
});
