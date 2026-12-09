import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {ORDER_TTL_MS, isTxid, newOrderId, orderPayload, publicOrder, tkas, verifyTransaction} from './lib.mjs';
import {KaspaWatcher} from './watcher.mjs';

const root = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.join(root, 'public');
const deliveryDir = path.join(root, 'delivery');
const sdkDir = path.resolve(root, '..', 'vendor', 'kaspa-web');
const dataDir = process.env.PAY_DATA_DIR ? path.resolve(process.env.PAY_DATA_DIR) : path.resolve(root, '..', '.local', 'pay-demo');
const ordersFile = path.join(dataDir, 'orders.json');
const storesFile = path.join(dataDir, 'stores.json');
const merchant = JSON.parse(await fs.readFile(path.join(root, 'merchant.json'), 'utf8'));
const port = Number(process.env.PAY_PORT || 5196);
const host = process.env.PAY_HOST || '127.0.0.1';
const apiBase = String(process.env.PAY_API_BASE || merchant.apiBase || 'https://api-tn10.kaspa.org').replace(/\/+$/, '');
const requiredConfirmations = Math.max(1, Number(process.env.PAY_REQUIRED_CONFIRMATIONS || merchant.requiredConfirmations || 1));
const rpcUrl = process.env.PAY_RPC_URL ?? 'wss://rpc.kaspacell.cloud/kaspa/testnet-10/wrpc/borsh';
const watcher = rpcUrl ? new KaspaWatcher({url: rpcUrl}) : null;
const SLUG = /^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])?$/;

const defaultStore = {
  slug: 'loja-demo',
  name: merchant.storeName || 'Loja Demo CellCloud',
  merchantAddress: process.env.PAY_MERCHANT_ADDRESS || merchant.merchantAddress,
  product: {
    id: merchant.productId || 'template-cellcloud',
    name: merchant.productName || 'Template CellCloud (demo)',
    description: merchant.description || '',
    priceSompi: String(merchant.priceSompi),
    delivery: {type: 'file', value: merchant.deliveryFile || 'delivery/template.txt'},
  },
  createdAt: Date.now(),
};

function isTestnetAddress(value) {
  return typeof value === 'string' && /^kaspatest:[a-z0-9]{40,}$/i.test(value);
}

function normalizeDelivery(value) {
  const delivery = value && typeof value === 'object' ? value : {};
  const type = String(delivery.type || 'text');
  const content = String(delivery.value || '').trim();
  if (!['text', 'file', 'link'].includes(type)) throw Error('INVALID_DELIVERY_TYPE');
  if (!content || content.length > 4096) throw Error('INVALID_DELIVERY_VALUE');
  if (type === 'file') {
    const file = path.resolve(root, content);
    if (!file.startsWith(deliveryDir + path.sep)) throw Error('INVALID_DELIVERY_FILE');
  }
  if (type === 'link') {
    const url = new URL(content);
    if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) throw Error('INVALID_DELIVERY_LINK');
  }
  return {type, value: content};
}

function normalizeStore(input) {
  if (!input || typeof input !== 'object') throw Error('INVALID_STORE');
  const slug = String(input.slug || '').trim().toLowerCase();
  const name = String(input.name || '').trim();
  const merchantAddress = String(input.merchantAddress || '').trim();
  const product = input.product && typeof input.product === 'object' ? input.product : {};
  const productName = String(product.name || '').trim();
  const description = String(product.description || '').trim();
  const priceSompi = BigInt(String(product.priceSompi || '0'));
  if (!SLUG.test(slug)) throw Error('INVALID_STORE_SLUG');
  if (!name || name.length > 80) throw Error('INVALID_STORE_NAME');
  if (!isTestnetAddress(merchantAddress)) throw Error('INVALID_MERCHANT_ADDRESS');
  if (!productName || productName.length > 100) throw Error('INVALID_PRODUCT_NAME');
  if (description.length > 2000) throw Error('INVALID_PRODUCT_DESCRIPTION');
  if (priceSompi <= 0n || priceSompi > 18446744073709551615n) throw Error('INVALID_PRODUCT_PRICE');
  return {
    slug,
    name,
    merchantAddress,
    product: {
      id: String(product.id || 'main').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40) || 'main',
      name: productName,
      description,
      priceSompi: priceSompi.toString(),
      delivery: normalizeDelivery(product.delivery),
    },
    createdAt: Date.now(),
  };
}

normalizeStore(defaultStore);

function publicStore(store) {
  return {
    slug: store.slug,
    name: store.name,
    merchantAddress: store.merchantAddress,
    product: {
      id: store.product.id,
      name: store.product.name,
      description: store.product.description,
      priceSompi: store.product.priceSompi,
      priceTkas: tkas(store.product.priceSompi),
    },
    requiredConfirmations,
    createdAt: store.createdAt,
  };
}

await fs.mkdir(dataDir, {recursive: true});
let stores = [];
try {
  const saved = JSON.parse(await fs.readFile(storesFile, 'utf8'));
  if (Array.isArray(saved)) stores = saved.map(store => normalizeStore(store)).slice(0, 50);
} catch {}
if (!stores.some(store => store.slug === defaultStore.slug)) stores.unshift(defaultStore);

let orders = [];
try {
  const saved = JSON.parse(await fs.readFile(ordersFile, 'utf8'));
  if (Array.isArray(saved)) orders = saved.slice(0, 500);
} catch {}

let savingOrders = Promise.resolve();
function saveOrders() {
  savingOrders = savingOrders.then(async () => {
    const temporary = ordersFile + '.tmp';
    await fs.writeFile(temporary, JSON.stringify(orders, null, 2));
    await fs.rename(temporary, ordersFile);
  });
  return savingOrders;
}

let savingStores = Promise.resolve();
function saveStores() {
  savingStores = savingStores.then(async () => {
    const temporary = storesFile + '.tmp';
    await fs.writeFile(temporary, JSON.stringify(stores, null, 2));
    await fs.rename(temporary, storesFile);
  });
  return savingStores;
}

function json(response, status, value) {
  const body = JSON.stringify(value);
  response.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Content-Length': Buffer.byteLength(body),
    'X-Content-Type-Options': 'nosniff',
  });
  response.end(body);
}

async function readJson(request, limit = 32768) {
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > limit) throw Error('REQUEST_TOO_LARGE');
    chunks.push(chunk);
  }
  if (!size) return {};
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

async function fetchJson(url) {
  const response = await fetch(url, {
    headers: {Accept: 'application/json'},
    signal: AbortSignal.timeout(8000),
  });
  if (response.status === 404) return {status: 404, ok: false, value: null};
  if (!response.ok) throw Error('PAY_API_' + response.status);
  return {status: response.status, ok: true, value: await response.json()};
}

function findOrder(id) {
  return orders.find(order => order.id === id);
}
function findStore(slug) {
  return stores.find(store => store.slug === String(slug).toLowerCase());
}

function applyResult(order, result) {
  if (order.status === 'confirmed' && result.state !== 'confirmed') order.confirmedAt = null;
  order.status = result.state;
  order.confirmations = result.confirmations || 0;
  order.reason = result.reason || null;
  if (result.paidSompi) order.paidSompi = result.paidSompi;
  if (result.state === 'confirmed' && !order.confirmedAt) order.confirmedAt = Date.now();
  order.checkedAt = Date.now();
}

async function verifyWithApi(order) {
  const transaction = await fetchJson(apiBase + '/transactions/' + order.txid);
  if (transaction.status === 404) {
    order.status = 'submitted';
    order.reason = 'TX_NOT_FOUND';
    order.confirmations = 0;
    order.watcher = 'api';
    order.checkedAt = Date.now();
    return order;
  }
  const blueScore = await fetchJson(apiBase + '/info/virtual-chain-blue-score');
  const result = verifyTransaction({
    transaction: transaction.value,
    order,
    currentBlueScore: blueScore.value.blueScore,
    requiredConfirmations,
  });
  applyResult(order, result);
  order.watcher = 'api';
  return order;
}

async function verifyOrder(order) {
  if (!order.txid) return order;
  order.verificationAt = Date.now();
  if (watcher && order.anchor) {
    try {
      const found = await watcher.verify(order.anchor, order.txid);
      if (found.found) {
        if (found.removed) {
          order.status = 'reorged';
          order.reason = 'REORGED';
          order.confirmations = 0;
          order.confirmedAt = null;
          order.watcher = 'rpc';
          order.checkedAt = Date.now();
          return order;
        }
        const result = verifyTransaction({
          transaction: found.transaction,
          order,
          confirmations: found.confirmations,
          requiredConfirmations,
        });
        applyResult(order, result);
        order.watcher = 'rpc';
        return order;
      }
      order.status = 'submitted';
      order.reason = 'TX_NOT_FOUND';
      order.confirmations = 0;
      order.watcher = 'rpc';
      order.checkedAt = Date.now();
      return order;
    } catch (error) {
      console.error('pay-rpc-watcher-failed', error.message || String(error));
    }
  }
  try {
    return await verifyWithApi(order);
  } catch {
    order.reason = 'WATCHER_UNAVAILABLE';
    order.checkedAt = Date.now();
    if (!['confirmed', 'invalid'].includes(order.status)) order.status = 'submitted';
    return order;
  }
}

async function createOrder(store) {
  const now = Date.now();
  let anchor = null;
  if (watcher) {
    try { anchor = await watcher.checkpoint(); }
    catch (error) { console.error('pay-checkpoint-failed', error.message || String(error)); }
  }
  const order = {
    id: newOrderId(),
    storeSlug: store.slug,
    storeName: store.name,
    productId: store.product.id,
    productName: store.product.name,
    amountSompi: store.product.priceSompi,
    merchantAddress: store.merchantAddress,
    payload: '',
    delivery: {...store.product.delivery},
    status: 'pending',
    txid: null,
    confirmations: 0,
    anchor,
    watcher: anchor ? 'rpc' : 'api',
    createdAt: now,
    expiresAt: now + ORDER_TTL_MS,
  };
  order.payload = orderPayload(order.id);
  orders.unshift(order);
  orders = orders.slice(0, 500);
  await saveOrders();
  return order;
}

function configView(store = findStore('loja-demo') || defaultStore) {
  return {
    storeSlug: store.slug,
    storeName: store.name,
    productId: store.product.id,
    productName: store.product.name,
    description: store.product.description,
    priceSompi: store.product.priceSompi,
    priceTkas: tkas(store.product.priceSompi),
    merchantAddress: store.merchantAddress,
    network: 'testnet-10',
    requiredConfirmations,
  };
}

function staticFile(pathname) {
  const relative = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
  const file = path.resolve(publicDir, relative);
  if (!file.startsWith(publicDir + path.sep)) return null;
  return file;
}

async function serveDelivery(response, order) {
  if (order.status !== 'confirmed') return json(response, 402, {error: 'PAYMENT_NOT_CONFIRMED'});
  const delivery = order.delivery || defaultStore.product.delivery;
  if (delivery.type === 'link') {
    response.writeHead(302, {Location: delivery.value, 'Cache-Control': 'no-store', 'X-Order-Id': order.id});
    return response.end();
  }
  if (delivery.type === 'file') {
    const file = path.resolve(root, delivery.value);
    if (!file.startsWith(deliveryDir + path.sep)) return json(response, 500, {error: 'INVALID_DELIVERY_FILE'});
    const body = await fs.readFile(file);
    response.writeHead(200, {
      'Content-Type': 'text/plain; charset=utf-8',
      'Content-Disposition': 'attachment; filename="' + path.basename(file) + '"',
      'Cache-Control': 'no-store',
      'X-Order-Id': order.id,
    });
    return response.end(body);
  }
  response.writeHead(200, {'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', 'X-Order-Id': order.id});
  return response.end(String(delivery.value || ''));
}

const server = http.createServer(async (request, response) => {
  try {
    const url = new URL(request.url, 'http://127.0.0.1');
    const pathname = url.pathname;
    const origin = request.headers.origin;
    if (request.method === 'POST' && origin && !['http://127.0.0.1:' + port, 'http://localhost:' + port].includes(origin)) {
      return json(response, 403, {error: 'ORIGIN_DENIED'});
    }

    if (pathname === '/api/config' && request.method === 'GET') return json(response, 200, configView());
    if (pathname === '/api/health' && request.method === 'GET') {
      return json(response, 200, {ok: true, network: 'testnet-10', apiBase, stores: stores.length, orders: orders.length, watcher: watcher ? 'rpc' : 'api', rpcUrl: watcher?.url || null});
    }

    if (pathname === '/api/stores' && request.method === 'GET') return json(response, 200, {stores: stores.map(publicStore)});
    if (pathname === '/api/stores' && request.method === 'POST') {
      const store = normalizeStore(await readJson(request));
      const index = stores.findIndex(item => item.slug === store.slug);
      if (index >= 0) {
        store.createdAt = stores[index].createdAt || store.createdAt;
        stores[index] = store;
      } else {
        stores.unshift(store);
        stores = stores.slice(0, 50);
      }
      await saveStores();
      return json(response, index >= 0 ? 200 : 201, publicStore(store));
    }
    const storeMatch = pathname.match(/^\/api\/stores\/([a-z0-9-]{3,40})$/);
    if (storeMatch && request.method === 'GET') {
      const store = findStore(storeMatch[1]);
      if (!store) return json(response, 404, {error: 'STORE_NOT_FOUND'});
      return json(response, 200, publicStore(store));
    }
    const storeOrderMatch = pathname.match(/^\/api\/stores\/([a-z0-9-]{3,40})\/orders$/);
    if (storeOrderMatch && request.method === 'POST') {
      const store = findStore(storeOrderMatch[1]);
      if (!store) return json(response, 404, {error: 'STORE_NOT_FOUND'});
      return json(response, 201, publicOrder(await createOrder(store)));
    }

    if (pathname === '/api/orders' && request.method === 'GET') {
      const filter = url.searchParams.get('store');
      const list = filter ? orders.filter(order => order.storeSlug === filter) : orders;
      return json(response, 200, {orders: list.map(publicOrder)});
    }
    if (pathname === '/api/orders' && request.method === 'POST') {
      const store = findStore('loja-demo') || defaultStore;
      return json(response, 201, publicOrder(await createOrder(store)));
    }

    const orderMatch = pathname.match(/^\/api\/orders\/(pay_[a-f0-9]{24})(?:\/(tx))?$/);
    if (orderMatch) {
      const order = findOrder(orderMatch[1]);
      if (!order) return json(response, 404, {error: 'ORDER_NOT_FOUND'});
      if (request.method === 'GET' && !orderMatch[2]) {
        if (!order.txid && Date.now() > order.expiresAt) order.status = 'expired';
        await verifyOrder(order);
        await saveOrders();
        return json(response, 200, publicOrder(order));
      }
      if (request.method === 'POST' && orderMatch[2] === 'tx') {
        const body = await readJson(request);
        const txid = String(body.txid || '').toLowerCase();
        if (!isTxid(txid)) return json(response, 400, {error: 'INVALID_TXID'});
        if (order.txid && order.txid !== txid) return json(response, 409, {error: 'ORDER_ALREADY_BOUND'});
        if (orders.some(other => other.id !== order.id && other.txid === txid)) return json(response, 409, {error: 'TXID_ALREADY_USED'});
        order.txid = txid;
        order.status = 'submitted';
        order.reason = null;
        await verifyOrder(order);
        await saveOrders();
        return json(response, 200, publicOrder(order));
      }
      return json(response, 405, {error: 'METHOD_NOT_ALLOWED'});
    }

    if (pathname.startsWith('/kaspa-sdk/')) {
      const relative = pathname.slice('/kaspa-sdk/'.length);
      const file = path.resolve(sdkDir, relative);
      if (!file.startsWith(sdkDir + path.sep)) return json(response, 404, {error: 'NOT_FOUND'});
      const sdkTypes = {'.js': 'text/javascript; charset=utf-8', '.wasm': 'application/wasm', '.json': 'application/json; charset=utf-8'};
      const body = await fs.readFile(file);
      response.writeHead(200, {'Content-Type': sdkTypes[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'public, max-age=3600'});
      return response.end(body);
    }

    const deliveryMatch = pathname.match(/^\/delivery\/(pay_[a-f0-9]{24})$/);
    if (deliveryMatch && request.method === 'GET') {
      const order = findOrder(deliveryMatch[1]);
      if (!order) return json(response, 404, {error: 'ORDER_NOT_FOUND'});
      return serveDelivery(response, order);
    }

    const file = staticFile(pathname);
    if (!file) return json(response, 404, {error: 'NOT_FOUND'});
    const types = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8'};
    const body = await fs.readFile(file);
    response.writeHead(200, {'Content-Type': types[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store'});
    return response.end(body);
  } catch (error) {
    if (error.message === 'REQUEST_TOO_LARGE' || error instanceof SyntaxError) return json(response, 400, {error: 'INVALID_REQUEST'});
    if (/INVALID_(STORE|MERCHANT|PRODUCT|DELIVERY)/.test(error.message)) return json(response, 400, {error: error.message});
    return json(response, 500, {error: 'PAY_DEMO_ERROR', detail: error.message});
  }
});

server.listen(port, host, () => {
  const demo = findStore('loja-demo') || defaultStore;
  console.log('KaspaCell Pay demo: http://' + host + ':' + port);
  console.log('Stores: ' + stores.map(store => store.slug).join(', '));
  console.log('Default: ' + demo.slug + ' · ' + demo.product.name + ' · ' + tkas(demo.product.priceSompi));
  console.log('Watcher: ' + (watcher ? 'RPC ' + watcher.url : 'API ' + apiBase) + ' · ' + requiredConfirmations + ' confirmation(s)');
});
