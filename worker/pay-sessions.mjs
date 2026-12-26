import {
  MERCHANT_CHALLENGE_TTL_MS,
  MERCHANT_SESSION_TTL_MS,
  merchantAddressPublicKey,
  merchantLoginMessage,
  merchantName,
  publicMerchant,
  randomHex,
  derivedWebhookSecret,
  secretHash,
  verifyMerchantSignature,
} from './pay-merchants.mjs';

const BASE = '/api/pay';
const DIGEST = /^[a-f0-9]{64}$/;
const headers = {
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  'Access-Control-Allow-Methods': 'GET, POST, PATCH, OPTIONS',
};

function json(value, status = 200) {
  return Response.json(value, {status, headers});
}

function tkas(value) {
  const n = BigInt(String(value));
  const whole = n / 100000000n;
  const fraction = (n % 100000000n).toString().padStart(8, '0').replace(/0+$/, '');
  return whole + (fraction ? '.' + fraction : '') + ' tKAS';
}

function isTestnetAddress(value) {
  return typeof value === 'string' && /^kaspatest:[a-z0-9]{40,}$/i.test(value);
}

function newSessionId() {
  const bytes = crypto.getRandomValues(new Uint8Array(12));
  return 'pay_' + [...bytes].map(byte => byte.toString(16).padStart(2, '0')).join('');
}

function hexToText(value) {
  const text = String(value || '');
  if (text.length % 2 || !/^[a-f0-9]*$/i.test(text)) return '';
  const bytes = new Uint8Array(text.length / 2);
  for (let index = 0; index < bytes.length; index++) bytes[index] = parseInt(text.slice(index * 2, index * 2 + 2), 16);
  return new TextDecoder().decode(bytes);
}

async function readJson(request, limit = 16384) {
  const text = await request.text();
  if (text.length > limit) throw Error('REQUEST_TOO_LARGE');
  if (!text) return {};
  return JSON.parse(text);
}

export function normalizeDelivery(value) {
  const delivery = value && typeof value === 'object' ? value : {};
  const type = String(delivery.type || 'text');
  const content = String(delivery.value || '').trim();
  if (!['redirect', 'link', 'text'].includes(type)) throw Error('INVALID_DELIVERY_TYPE');
  if (!content || content.length > 4096) throw Error('INVALID_DELIVERY_VALUE');
  if (type !== 'text') {
    const url = new URL(content);
    if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) throw Error('INVALID_DELIVERY_LINK');
  }
  return {type, value: content};
}

function normalizeItems(value) {
  if (value === undefined || value === null) return {items: [], total: 0n};
  if (!Array.isArray(value)) throw Error('INVALID_ITEMS');
  if (value.length > 20) throw Error('TOO_MANY_ITEMS');
  let total = 0n;
  const items = value.map(item => {
    const name = String(item?.name || '').trim();
    const quantity = Number(item?.quantity);
    const unitAmount = BigInt(String(item?.unitAmountSompi ?? ''));
    if (!name || name.length > 120) throw Error('INVALID_ITEM_NAME');
    if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > 999) throw Error('INVALID_ITEM_QUANTITY');
    if (unitAmount <= 0n || unitAmount > 18446744073709551615n) throw Error('INVALID_ITEM_AMOUNT');
    const amount = unitAmount * BigInt(quantity);
    if (amount > 18446744073709551615n) throw Error('INVALID_ITEM_AMOUNT');
    total += amount;
    if (total > 18446744073709551615n) throw Error('INVALID_AMOUNT');
    return {
      name,
      quantity,
      unitAmountSompi: unitAmount.toString(),
      amountSompi: amount.toString(),
    };
  });
  return {items, total};
}

export function normalizeSession(input) {
  const reference = String(input?.reference || '').trim();
  const description = String(input?.description || '').trim();
  const expiresIn = Number(input?.expiresIn ?? 900);
  const webhookUrl = String(input?.webhookUrl || '').trim();
  const merchantAddress = String(input?.merchantAddress || '').trim().toLowerCase();
  const {items, total: itemsTotal} = normalizeItems(input?.items);
  const rawAmount = input?.amountSompi === undefined || input?.amountSompi === null || input?.amountSompi === ''
    ? null
    : BigInt(String(input.amountSompi));
  if (items.length) {
    if (rawAmount !== null && rawAmount !== itemsTotal) throw Error('AMOUNT_ITEMS_MISMATCH');
  } else if (rawAmount === null) {
    throw Error('INVALID_AMOUNT');
  }
  const amount = items.length ? itemsTotal : rawAmount;
  if (amount <= 0n || amount > 18446744073709551615n) throw Error('INVALID_AMOUNT');
  if (reference.length > 100) throw Error('INVALID_REFERENCE');
  if (!description || description.length > 200) throw Error('INVALID_DESCRIPTION');
  if (!Number.isSafeInteger(expiresIn) || expiresIn < 60 || expiresIn > 3600) throw Error('INVALID_EXPIRY');
  if (merchantAddress && !isTestnetAddress(merchantAddress)) throw Error('INVALID_MERCHANT_ADDRESS');
  if (webhookUrl) {
    const url = new URL(webhookUrl);
    if (url.protocol !== 'https:' || url.username || url.password) throw Error('INVALID_WEBHOOK_URL');
  }
  return {
    amountSompi: amount.toString(),
    reference,
    description,
    items,
    delivery: normalizeDelivery(input?.delivery),
    expiresIn,
    webhookUrl: webhookUrl || null,
    merchantAddress: merchantAddress || null,
  };
}

function parseItems(value) {
  if (!value) return [];
  try {
    const items = JSON.parse(value);
    if (!Array.isArray(items)) return [];
    return items.map(item => ({
      ...item,
      unitAmountTkas: tkas(item.unitAmountSompi),
      amountTkas: tkas(item.amountSompi),
    }));
  } catch {
    return [];
  }
}

export function publicSession(row, env) {
  return {
    id: row.id,
    merchantAddress: row.merchant_address,
    merchantName: row.merchant_name || env.PAY_MERCHANT_NAME || 'KaspaCell Pay',
    amountSompi: row.amount_sompi,
    amountTkas: tkas(row.amount_sompi),
    reference: row.reference,
    description: row.description,
    items: parseItems(row.items_json),
    status: row.status,
    txid: row.txid,
    confirmations: row.confirmations || 0,
    paidSompi: row.paid_sompi || null,
    reason: row.reason || null,
    watcher: row.watcher || null,
    createdAt: row.created_at,
    expiresAt: row.expires_at,
    confirmedAt: row.confirmed_at || null,
    deliveryUrl: row.status === 'confirmed' ? `${BASE}/delivery/${row.id}` : null,
  };
}

export function verifyTransaction({transaction, session, currentBlueScore, requiredConfirmations}) {
  if (!transaction || transaction.transaction_id !== session.txid) return {state: 'submitted', reason: 'TX_NOT_FOUND', confirmations: 0};
  if (transaction.is_accepted !== true) return {state: 'submitted', reason: 'NOT_ACCEPTED', confirmations: 0};
  if (hexToText(transaction.payload) !== session.payload) return {state: 'invalid', reason: 'PAYLOAD_MISMATCH', confirmations: 0};
  const amount = BigInt(session.amount_sompi);
  const output = (Array.isArray(transaction.outputs) ? transaction.outputs : []).find(item =>
    item?.script_public_key_address === session.merchant_address && BigInt(String(item.amount)) >= amount
  );
  if (!output) return {state: 'invalid', reason: 'OUTPUT_MISMATCH', confirmations: 0};
  const accepting = transaction.accepting_block_blue_score;
  const confirmations = accepting === null || accepting === undefined
    ? 0
    : Math.max(0, Number(BigInt(currentBlueScore) - BigInt(accepting)));
  return {
    state: confirmations >= requiredConfirmations ? 'confirmed' : 'accepted',
    confirmations,
    paidSompi: String(output.amount),
  };
}

async function fetchJson(url) {
  const response = await fetch(url, {headers: {Accept: 'application/json'}, signal: AbortSignal.timeout(8000)});
  if (response.status === 404) return {status: 404, ok: false, value: null};
  if (!response.ok) throw Error('PAY_API_' + response.status);
  return {status: response.status, ok: true, value: await response.json()};
}

function apiBase(env) {
  return String(env.PAY_API_BASE || 'https://api-tn10.kaspa.org').replace(/\/+$/, '');
}

export async function signWebhook(secret, body) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), {name: 'HMAC', hash: 'SHA-256'}, false, ['sign']);
  const signature = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(body));
  return [...new Uint8Array(signature)].map(byte => byte.toString(16).padStart(2, '0')).join('');
}

async function sendWebhook(env, row, ctx) {
  if (!row.webhook_url || !env.PAY_WEBHOOK_SECRET) return;
  const payload = {event: 'payment.confirmed', session: publicSession({...row, status: 'confirmed'}, env)};
  const body = JSON.stringify(payload);
  const secret = row.merchant_id
    ? await derivedWebhookSecret(env.PAY_WEBHOOK_SECRET, row.merchant_id)
    : env.PAY_WEBHOOK_SECRET;
  const signature = await signWebhook(secret, body);
  const send = async () => {
    try {
      const response = await fetch(row.webhook_url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': 'KaspaCell Pay webhook',
          'X-KaspaCell-Signature': 'sha256=' + signature,
        },
        body,
        signal: AbortSignal.timeout(8000),
      });
      if (!response.ok) throw Error('WEBHOOK_' + response.status);
      await env.PAY_DB.prepare('UPDATE pay_sessions SET webhook_sent_at = ?, webhook_attempts = webhook_attempts + 1 WHERE id = ?')
        .bind(Date.now(), row.id).run();
    } catch (error) {
      console.error('pay-webhook-failed', row.id, error.message || String(error));
      await env.PAY_DB.prepare('UPDATE pay_sessions SET webhook_attempts = webhook_attempts + 1 WHERE id = ?').bind(row.id).run();
    }
  };
  if (ctx?.waitUntil) ctx.waitUntil(send());
  else await send();
}

async function verifySession(env, row, ctx) {
  if (!row) return row;
  const now = Date.now();
  if (!row.txid) {
    if (now > row.expires_at) {
      await env.PAY_DB.prepare('UPDATE pay_sessions SET status = ?, checked_at = ? WHERE id = ?').bind('expired', now, row.id).run();
      return {...row, status: 'expired', checked_at: now};
    }
    return row;
  }
  let transaction;
  try {
    transaction = await fetchJson(apiBase(env) + '/transactions/' + row.txid);
  } catch {
    await env.PAY_DB.prepare('UPDATE pay_sessions SET reason = ?, checked_at = ? WHERE id = ?').bind('WATCHER_UNAVAILABLE', now, row.id).run();
    return {...row, reason: 'WATCHER_UNAVAILABLE', checked_at: now};
  }
  if (transaction.status === 404) {
    const status = row.status === 'confirmed' ? 'reorged' : 'submitted';
    await env.PAY_DB.prepare('UPDATE pay_sessions SET status = ?, reason = ?, confirmations = 0, confirmed_at = NULL, watcher = ?, checked_at = ? WHERE id = ?')
      .bind(status, status === 'reorged' ? 'REORGED' : 'TX_NOT_FOUND', 'api', now, row.id).run();
    return {...row, status, reason: status === 'reorged' ? 'REORGED' : 'TX_NOT_FOUND', confirmations: 0, confirmed_at: null, watcher: 'api', checked_at: now};
  }
  let blueScore;
  try {
    blueScore = await fetchJson(apiBase(env) + '/info/virtual-chain-blue-score');
  } catch {
    await env.PAY_DB.prepare('UPDATE pay_sessions SET reason = ?, checked_at = ? WHERE id = ?').bind('WATCHER_UNAVAILABLE', now, row.id).run();
    return {...row, reason: 'WATCHER_UNAVAILABLE', checked_at: now};
  }
  const requiredConfirmations = Math.max(1, Number(env.PAY_REQUIRED_CONFIRMATIONS || 1));
  const result = verifyTransaction({
    transaction: transaction.value,
    session: row,
    currentBlueScore: blueScore.value.blueScore,
    requiredConfirmations,
  });
  let status = result.state;
  let reason = result.reason || null;
  let confirmedAt = row.confirmed_at || null;
  if (row.status === 'confirmed' && status !== 'confirmed') {
    status = 'reorged';
    reason = 'REORGED';
    confirmedAt = null;
  }
  if (status === 'confirmed' && !confirmedAt) confirmedAt = now;
  const paidSompi = result.paidSompi || row.paid_sompi || null;
  await env.PAY_DB.prepare('UPDATE pay_sessions SET status = ?, confirmations = ?, paid_sompi = ?, reason = ?, watcher = ?, confirmed_at = ?, checked_at = ? WHERE id = ?')
    .bind(status, result.confirmations || 0, paidSompi, reason, 'api', confirmedAt, now, row.id).run();
  const updated = {
    ...row,
    status,
    confirmations: result.confirmations || 0,
    paid_sompi: paidSompi,
    reason,
    watcher: 'api',
    confirmed_at: confirmedAt,
    checked_at: now,
  };
  if (status === 'confirmed' && !row.webhook_sent_at) await sendWebhook(env, updated, ctx);
  return updated;
}

function bearer(request) {
  const header = request.headers.get('authorization') || '';
  return header.startsWith('Bearer ') ? header.slice(7).trim() : '';
}

function staticMerchant(env) {
  if (!env.PAY_MERCHANT_API_KEY || !env.PAY_MERCHANT_ADDRESS) return null;
  return {
    id: null,
    address: env.PAY_MERCHANT_ADDRESS,
    name: merchantName(env.PAY_MERCHANT_NAME, 'KaspaCell Pay'),
    static: true,
  };
}

async function apiMerchant(request, env) {
  const token = bearer(request);
  if (!token) return null;
  if (env.PAY_MERCHANT_API_KEY && token === env.PAY_MERCHANT_API_KEY) return staticMerchant(env);
  if (!token.startsWith('pk_')) return null;
  const hash = await secretHash(token);
  const row = await env.PAY_DB.prepare('SELECT * FROM pay_merchants WHERE api_key_hash = ?').bind(hash).first();
  if (!row) return null;
  return {id: row.id, address: row.address, name: row.name, static: false, row};
}

async function sessionMerchant(request, env) {
  const token = bearer(request);
  if (!token.startsWith('mt_')) return null;
  const hash = await secretHash(token);
  const row = await env.PAY_DB.prepare(`SELECT m.* FROM pay_merchant_tokens t
    JOIN pay_merchants m ON m.id = t.merchant_id
    WHERE t.token_hash = ? AND t.expires_at > ?`).bind(hash, Date.now()).first();
  if (!row) return null;
  env.PAY_DB.prepare('UPDATE pay_merchants SET last_seen_at = ? WHERE id = ?').bind(Date.now(), row.id).run().catch(() => {});
  return {id: row.id, address: row.address, name: row.name, static: false, row};
}

async function insertSession(env, {merchantAddress, merchantName: name, merchantId, input}) {
  const id = newSessionId();
  const now = Date.now();
  const row = {
    id,
    merchant_id: merchantId || null,
    merchant_address: merchantAddress,
    merchant_name: name || null,
    amount_sompi: input.amountSompi,
    reference: input.reference,
    description: input.description,
    items_json: JSON.stringify(input.items || []),
    delivery_type: input.delivery.type,
    delivery_value: input.delivery.value,
    payload: 'cellcloud-pay:' + id,
    status: 'pending',
    txid: null,
    confirmations: 0,
    paid_sompi: null,
    reason: null,
    watcher: 'api',
    webhook_url: input.webhookUrl,
    webhook_sent_at: null,
    webhook_attempts: 0,
    created_at: now,
    expires_at: now + input.expiresIn * 1000,
    confirmed_at: null,
    checked_at: null,
  };
  await env.PAY_DB.prepare(`INSERT INTO pay_sessions
    (id, merchant_id, merchant_address, merchant_name, amount_sompi, reference, description, items_json, delivery_type, delivery_value, payload, status, txid, confirmations, paid_sompi, reason, watcher, webhook_url, webhook_sent_at, webhook_attempts, created_at, expires_at, confirmed_at, checked_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
    .bind(row.id, row.merchant_id, row.merchant_address, row.merchant_name, row.amount_sompi, row.reference, row.description, row.items_json, row.delivery_type, row.delivery_value, row.payload, row.status, row.txid, row.confirmations, row.paid_sompi, row.reason, row.watcher, row.webhook_url, row.webhook_sent_at, row.webhook_attempts, row.created_at, row.expires_at, row.confirmed_at, row.checked_at)
    .run();
  return row;
}

async function findSession(env, id) {
  return env.PAY_DB.prepare('SELECT * FROM pay_sessions WHERE id = ?').bind(id).first();
}

export async function servePayApi(request, env, url, ctx) {
  if (!env.PAY_DB) return json({error: 'PAY_STORAGE_UNAVAILABLE'}, 503);
  if (request.method === 'OPTIONS') return new Response(null, {status: 204, headers});
  const path = url.pathname.slice(BASE.length) || '/';
  if (path === '/health') {
    return json({
      ok: true,
      network: 'testnet-10',
      merchantAddress: env.PAY_MERCHANT_ADDRESS || null,
      merchantConfigured: isTestnetAddress(env.PAY_MERCHANT_ADDRESS),
      sessions: true,
      merchants: true,
    });
  }

  if (path === '/sessions' && request.method === 'POST') {
    if (!env.PAY_MERCHANT_API_KEY && !env.PAY_DB) return json({error: 'PAY_MERCHANT_API_KEY_NOT_CONFIGURED'}, 503);
    const merchant = await apiMerchant(request, env);
    if (!merchant) return json({error: 'PAY_UNAUTHORIZED'}, 401);
    let input;
    try { input = normalizeSession(await readJson(request)); }
    catch (error) { return json({error: error.message || 'INVALID_SESSION'}, 400); }
    const merchantAddress = input.merchantAddress || merchant.address;
    if (!isTestnetAddress(merchantAddress)) return json({error: 'PAY_MERCHANT_ADDRESS_REQUIRED'}, 400);
    const row = await insertSession(env, {merchantAddress, merchantName: merchant.name, merchantId: merchant.id, input});
    return json(publicSession(row, env), 201);
  }

  if (path === '/sessions' && request.method === 'GET') {
    const merchant = await apiMerchant(request, env);
    if (!merchant) return json({error: 'PAY_UNAUTHORIZED'}, 401);
    const limit = Math.min(100, Math.max(1, Number(url.searchParams.get('limit') || 50)));
    const rows = merchant.id
      ? await env.PAY_DB.prepare('SELECT * FROM pay_sessions WHERE merchant_id = ? ORDER BY created_at DESC LIMIT ?').bind(merchant.id, limit).all()
      : await env.PAY_DB.prepare('SELECT * FROM pay_sessions ORDER BY created_at DESC LIMIT ?').bind(limit).all();
    return json({sessions: (rows.results || []).map(row => publicSession(row, env))});
  }

  if (path === '/merchant/challenge' && request.method === 'POST') {
    let body;
    try { body = await readJson(request); }
    catch { return json({error: 'INVALID_REQUEST'}, 400); }
    const address = String(body.address || '').toLowerCase();
    const publicKey = String(body.publicKey || '').toLowerCase();
    if (!merchantAddressPublicKey(address, publicKey)) return json({error: 'INVALID_MERCHANT_WALLET'}, 400);
    const challengeId = 'mchc_' + randomHex(12);
    const now = Date.now();
    const nonce = randomHex(16);
    const expiresAt = now + MERCHANT_CHALLENGE_TTL_MS;
    const origin = url.origin;
    const message = merchantLoginMessage({origin, address, publicKey, nonce, issuedAt: now, expiresAt});
    await env.PAY_DB.prepare('DELETE FROM pay_merchant_challenges WHERE expires_at < ?').bind(now - 3600000).run();
    await env.PAY_DB.prepare('INSERT INTO pay_merchant_challenges (id, address, public_key, message, origin, created_at, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .bind(challengeId, address, publicKey, message, origin, now, expiresAt).run();
    return json({challengeId, message, expiresAt});
  }

  if (path === '/merchant/login' && request.method === 'POST') {
    let body;
    try { body = await readJson(request); }
    catch { return json({error: 'INVALID_REQUEST'}, 400); }
    const challengeId = String(body.challengeId || '');
    const address = String(body.address || '').toLowerCase();
    const publicKey = String(body.publicKey || '').toLowerCase();
    const signature = String(body.signature || '').toLowerCase();
    const challenge = await env.PAY_DB.prepare('SELECT * FROM pay_merchant_challenges WHERE id = ?').bind(challengeId).first();
    if (!challenge) return json({error: 'CHALLENGE_NOT_FOUND'}, 404);
    if (challenge.used_at || challenge.expires_at <= Date.now()) return json({error: 'CHALLENGE_EXPIRED'}, 410);
    if (challenge.address !== address || challenge.public_key !== publicKey) return json({error: 'CHALLENGE_MISMATCH'}, 400);
    if (!verifyMerchantSignature({message: challenge.message, signature, publicKey})) return json({error: 'INVALID_SIGNATURE'}, 401);
    const now = Date.now();
    await env.PAY_DB.prepare('UPDATE pay_merchant_challenges SET used_at = ? WHERE id = ?').bind(now, challengeId).run();
    let merchant = await env.PAY_DB.prepare('SELECT * FROM pay_merchants WHERE address = ?').bind(address).first();
    if (!merchant) {
      const id = 'mch_' + randomHex(12);
      const name = merchantName('', 'Comerciante ' + address.slice(-6));
      await env.PAY_DB.prepare('INSERT INTO pay_merchants (id, address, public_key, name, created_at, last_seen_at) VALUES (?, ?, ?, ?, ?, ?)')
        .bind(id, address, publicKey, name, now, now).run();
      merchant = {id, address, public_key: publicKey, name, api_key_hash: null, api_key_hint: null, created_at: now, last_seen_at: now};
    } else {
      await env.PAY_DB.prepare('UPDATE pay_merchants SET public_key = ?, last_seen_at = ? WHERE id = ?').bind(publicKey, now, merchant.id).run();
      merchant = {...merchant, public_key: publicKey, last_seen_at: now};
    }
    const token = 'mt_' + randomHex(32);
    const tokenHash = await secretHash(token);
    await env.PAY_DB.prepare('DELETE FROM pay_merchant_tokens WHERE expires_at < ?').bind(now).run();
    await env.PAY_DB.prepare('INSERT INTO pay_merchant_tokens (token_hash, merchant_id, created_at, expires_at, last_seen_at) VALUES (?, ?, ?, ?, ?)')
      .bind(tokenHash, merchant.id, now, now + MERCHANT_SESSION_TTL_MS, now).run();
    return json({token, merchant: publicMerchant(merchant)});
  }

  if (path === '/merchant/me' && request.method === 'GET') {
    const merchant = await sessionMerchant(request, env);
    if (!merchant) return json({error: 'PAY_UNAUTHORIZED'}, 401);
    return json({merchant: publicMerchant(merchant.row)});
  }

  if (path === '/merchant/me' && request.method === 'PATCH') {
    const merchant = await sessionMerchant(request, env);
    if (!merchant) return json({error: 'PAY_UNAUTHORIZED'}, 401);
    let body;
    try { body = await readJson(request); }
    catch { return json({error: 'INVALID_REQUEST'}, 400); }
    let name;
    try { name = merchantName(body.name); }
    catch { return json({error: 'INVALID_MERCHANT_NAME'}, 400); }
    await env.PAY_DB.prepare('UPDATE pay_merchants SET name = ?, last_seen_at = ? WHERE id = ?').bind(name, Date.now(), merchant.id).run();
    return json({merchant: publicMerchant({...merchant.row, name})});
  }

  if (path === '/merchant/webhook-secret' && request.method === 'GET') {
    const merchant = await sessionMerchant(request, env);
    if (!merchant) return json({error: 'PAY_UNAUTHORIZED'}, 401);
    if (!env.PAY_WEBHOOK_SECRET) return json({error: 'PAY_WEBHOOK_NOT_CONFIGURED'}, 503);
    return json({secret: await derivedWebhookSecret(env.PAY_WEBHOOK_SECRET, merchant.id)});
  }

  if (path === '/merchant/api-key' && request.method === 'POST') {
    const merchant = await sessionMerchant(request, env);
    if (!merchant) return json({error: 'PAY_UNAUTHORIZED'}, 401);
    const apiKey = 'pk_test_' + randomHex(32);
    const hash = await secretHash(apiKey);
    const hint = apiKey.slice(-6);
    await env.PAY_DB.prepare('UPDATE pay_merchants SET api_key_hash = ?, api_key_hint = ?, last_seen_at = ? WHERE id = ?')
      .bind(hash, hint, Date.now(), merchant.id).run();
    return json({apiKey, hint});
  }

  if (path === '/merchant/sessions' && request.method === 'GET') {
    const merchant = await sessionMerchant(request, env);
    if (!merchant) return json({error: 'PAY_UNAUTHORIZED'}, 401);
    const limit = Math.min(100, Math.max(1, Number(url.searchParams.get('limit') || 50)));
    const rows = await env.PAY_DB.prepare('SELECT * FROM pay_sessions WHERE merchant_id = ? ORDER BY created_at DESC LIMIT ?').bind(merchant.id, limit).all();
    return json({sessions: (rows.results || []).map(row => publicSession(row, env))});
  }

  if (path === '/merchant/sessions' && request.method === 'POST') {
    const merchant = await sessionMerchant(request, env);
    if (!merchant) return json({error: 'PAY_UNAUTHORIZED'}, 401);
    let input;
    try { input = normalizeSession(await readJson(request)); }
    catch (error) { return json({error: error.message || 'INVALID_SESSION'}, 400); }
    const merchantAddress = input.merchantAddress || merchant.address;
    if (!isTestnetAddress(merchantAddress)) return json({error: 'PAY_MERCHANT_ADDRESS_REQUIRED'}, 400);
    const row = await insertSession(env, {merchantAddress, merchantName: merchant.name, merchantId: merchant.id, input});
    return json(publicSession(row, env), 201);
  }

  const sessionMatch = path.match(/^\/sessions\/(pay_[a-f0-9]{24})$/);
  if (sessionMatch && request.method === 'GET') {
    const row = await findSession(env, sessionMatch[1]);
    if (!row) return json({error: 'SESSION_NOT_FOUND'}, 404);
    const verified = await verifySession(env, row, ctx);
    return json(publicSession(verified, env));
  }

  const bindMatch = path.match(/^\/sessions\/(pay_[a-f0-9]{24})\/tx$/);
  if (bindMatch && request.method === 'POST') {
    const row = await findSession(env, bindMatch[1]);
    if (!row) return json({error: 'SESSION_NOT_FOUND'}, 404);
    let body;
    try { body = await readJson(request); }
    catch { return json({error: 'INVALID_REQUEST'}, 400); }
    const txid = String(body.txid || '').toLowerCase();
    if (!DIGEST.test(txid)) return json({error: 'INVALID_TXID'}, 400);
    if (row.txid && row.txid !== txid) return json({error: 'SESSION_ALREADY_BOUND'}, 409);
    const used = await env.PAY_DB.prepare('SELECT id FROM pay_sessions WHERE txid = ? AND id <> ?').bind(txid, row.id).first();
    if (used) return json({error: 'TXID_ALREADY_USED'}, 409);
    await env.PAY_DB.prepare('UPDATE pay_sessions SET txid = ?, status = ?, reason = NULL WHERE id = ?').bind(txid, 'submitted', row.id).run();
    const verified = await verifySession(env, {...row, txid, status: 'submitted', reason: null}, ctx);
    return json(publicSession(verified, env));
  }

  const deliveryMatch = path.match(/^\/delivery\/(pay_[a-f0-9]{24})$/);
  if (deliveryMatch && request.method === 'GET') {
    const row = await findSession(env, deliveryMatch[1]);
    if (!row) return json({error: 'SESSION_NOT_FOUND'}, 404);
    const verified = await verifySession(env, row, ctx);
    if (verified.status !== 'confirmed') return json({error: 'PAYMENT_NOT_CONFIRMED', status: verified.status}, 402);
    const delivery = {type: row.delivery_type, value: row.delivery_value};
    if (delivery.type === 'redirect' || delivery.type === 'link') {
      return new Response(null, {status: 302, headers: {...headers, Location: delivery.value}});
    }
    return new Response(delivery.value, {status: 200, headers: {...headers, 'Content-Type': 'text/plain; charset=utf-8'}});
  }

  if (path === '/sessions' || path.startsWith('/sessions/') || path.startsWith('/delivery/') || path.startsWith('/merchant/')) {
    return json({error: 'METHOD_NOT_ALLOWED'}, 405);
  }
  return json({error: 'NOT_FOUND'}, 404);
}

export async function sweepPaySessions(env, ctx) {
  if (!env.PAY_DB) return;
  const rows = await env.PAY_DB.prepare("SELECT * FROM pay_sessions WHERE status IN ('pending','submitted','accepted') AND expires_at > ? ORDER BY created_at DESC LIMIT 50").bind(Date.now()).all();
  for (const row of rows.results || []) {
    try { await verifySession(env, row, ctx); }
    catch (error) { console.error('pay-sweep-failed', row.id, error.message || String(error)); }
  }
}
