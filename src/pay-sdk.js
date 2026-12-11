import { WalletConnection, detectWallets } from './wallets.js';
import { BrowserKaspaClient } from './peer-kaspa.js';

const PAY_ORIGIN = 'https://kaspacell.cloud';
const SESSION_PATTERN = /^pay_[a-f0-9]{24}$/;

let connection = null;
let currentWallet = null;

function ensureConnection() {
  if (!connection) {
    connection = new WalletConnection(window, (value) => {
      currentWallet = value;
    });
  }
  return connection;
}

function assertSession(sessionId) {
  if (!SESSION_PATTERN.test(String(sessionId || ''))) throw Error('INVALID_SESSION');
}

async function request(path, options = {}) {
  const response = await fetch(PAY_ORIGIN + path, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
  });
  const value = await response.json().catch(() => ({}));
  if (!response.ok) throw Error(value.error || 'PAY_REQUEST_FAILED');
  return value;
}

export function wallets() {
  return detectWallets(window).map(({ id, name }) => ({ id, name }));
}

export async function connect(id) {
  const client = ensureConnection();
  const account = await client.connect(id);
  currentWallet = account;
  return account;
}

export function current() {
  return currentWallet;
}

export function disconnect() {
  connection?.clear();
  currentWallet = null;
}

export async function session(sessionId) {
  assertSession(sessionId);
  return request('/api/pay/sessions/' + encodeURIComponent(sessionId));
}

export async function status(sessionId) {
  return session(sessionId);
}

async function bind(sessionId, txid) {
  return request('/api/pay/sessions/' + encodeURIComponent(sessionId) + '/tx', {
    method: 'POST',
    body: JSON.stringify({ txid }),
  });
}

async function payDirect({ wallet, client, merchantAddress, amountSompi, payload }) {
  const rpc = new BrowserKaspaClient();
  try {
    globalThis.CELLCLOUD_KASPA_SDK_URL = PAY_ORIGIN + '/kaspa-sdk/kaspa.js';
    const prepared = await rpc.call('directPlan', {
      network: 'testnet-10',
      url: '',
      args: [{ address: wallet.address, merchantAddress, amountSompi, payload }],
    });
    const { plan, expected } = prepared;
    if (
      plan.address !== wallet.address ||
      plan.merchantAddress !== merchantAddress ||
      plan.amountSompi !== String(amountSompi) ||
      plan.payload !== payload
    ) {
      throw Error('PLAN_MISMATCH');
    }
    const provider = client.session?.wallet?.provider;
    if (!provider) throw Error('TESTNET_WALLET_REQUIRED');
    const response = await client.requestSignature(() =>
      provider.request({
        method: 'signPskt',
        params: {
          psktTransactionJson: plan.unsignedJson,
          signInputs: plan.signInputs,
          submitTransaction: false,
        },
      })
    );
    const signed = typeof response === 'string' ? response : response?.psktTransactionJson;
    if (!signed) throw Error('KASPIRE_SIGN_FAILED');
    await rpc.call('directValidate', { network: 'testnet-10', url: '', args: [plan, expected, signed] });
    const submitted = await rpc.call('directSubmit', {
      network: 'testnet-10',
      url: '',
      args: [signed, { approved: true }],
    });
    const txid =
      typeof submitted === 'string'
        ? submitted
        : submitted?.transactionId || submitted?.id || submitted?.transaction_id;
    if (!/^[a-f0-9]{64}$/.test(String(txid))) throw Error('INVALID_WALLET_TXID');
    return txid;
  } finally {
    rpc.close();
  }
}

export async function pay(sessionId) {
  assertSession(sessionId);
  const client = ensureConnection();
  const wallet = await client.current();
  const value = await session(sessionId);
  if (!['pending', 'submitted'].includes(value.status)) throw Error('SESSION_NOT_PAYABLE');

  const payload = 'cellcloud-pay:' + value.id;
  const txid =
    wallet.id === 'kaspire'
      ? await payDirect({
          wallet,
          client,
          merchantAddress: value.merchantAddress,
          amountSompi: value.amountSompi,
          payload,
        })
      : (
          await client.sendKaspa({
            toAddress: value.merchantAddress,
            sompi: value.amountSompi,
            payload,
            approved: true,
          })
        ).txid;

  await bind(sessionId, txid);
  return { txid, session: await status(sessionId) };
}

export function watch(sessionId, callback, { interval = 3000 } = {}) {
  assertSession(sessionId);
  let stopped = false;
  let timer = null;

  const tick = async () => {
    try {
      const value = await status(sessionId);
      if (stopped) return;
      callback(value);
      if (['confirmed', 'expired', 'invalid', 'reorged'].includes(value.status)) {
        stopped = true;
        if (timer) window.clearInterval(timer);
      }
    } catch {
      /* the next tick retries */
    }
  };

  void tick();
  timer = window.setInterval(tick, interval);
  return () => {
    stopped = true;
    if (timer) window.clearInterval(timer);
  };
}
