import {WalletConnection, detectWallets} from '../../src/wallets.js';
import {BrowserKaspaClient} from '../../src/peer-kaspa.js';

const $ = id => document.getElementById(id);
let config = null;
let connection = null;
let wallet = null;
let order = null;
let poll = null;
let busy = false;
const browserRpc = new BrowserKaspaClient();

const statusLabels = {
  pending: 'À espera de pagamento',
  submitted: 'Transação enviada',
  accepted: 'Aceite na cadeia',
  confirmed: 'Confirmado',
  invalid: 'Pagamento inválido',
  expired: 'Expirada',
  reorged: 'Reorg detetada',
};
const reasonLabels = {
  PAYLOAD_MISMATCH: 'O payload da transação não corresponde a esta encomenda.',
  OUTPUT_MISMATCH: 'O destino ou o montante não corresponde ao comerciante desta encomenda.',
  TX_NOT_FOUND: 'A transação ainda não aparece no nó público.',
  NOT_ACCEPTED: 'A transação ainda não foi aceite na cadeia.',
  WATCHER_UNAVAILABLE: 'Não foi possível consultar o watcher agora. Vamos tentar novamente.',
  ORDER_ALREADY_BOUND: 'Esta encomenda já está ligada a outra transação.',
  TXID_ALREADY_USED: 'Esta transação já foi usada noutra encomenda.',
};
const walletErrors = {
  PAY_WALLET_UNSUPPORTED: 'Esta carteira ainda não suporta pagamento direto nesta demo. Usa KasWare ou Kastle, ou paga por outra carteira e cola o TxID.',
  TESTNET_WALLET_REQUIRED: 'Muda a carteira para Testnet-10 antes de pagar.',
  PAY_REVIEW_APPROVAL_REQUIRED: 'Confirma primeiro a revisão do pagamento.',
  KASPIRE_SIGN_FAILED: 'A Kaspire não devolveu a transação assinada.',
  MORE_CONFIRMED_TEST_KAS_REQUIRED: 'A carteira não tem tKAS de teste confirmado suficiente para este pagamento.',
  PLAN_MISMATCH: 'O plano de pagamento não corresponde à encomenda. Nada foi enviado.',
  DIRECT_PAYMENT_CONTEXT_CHANGED: 'O plano de pagamento mudou. Cria uma nova encomenda.',
  INVALID_WALLET_TXID: 'A carteira não devolveu um TxID válido.',
};

function sompiText(value) {
  const n = BigInt(String(value));
  const whole = n / 100000000n;
  const fraction = (n % 100000000n).toString().padStart(8, '0').replace(/0+$/, '');
  return whole + (fraction ? '.' + fraction : '') + ' tKAS';
}

function short(value, head = 14, tail = 8) {
  const text = String(value || '');
  return text.length > head + tail + 1 ? text.slice(0, head) + '…' + text.slice(-tail) : text;
}

function message(text, kind = 'info') {
  $('message').textContent = text || '';
  $('message').dataset.kind = kind;
}

async function api(path, options = {}) {
  const response = await fetch(path, {
    ...options,
    headers: {'Content-Type': 'application/json', ...(options.headers || {})},
  });
  const value = await response.json().catch(() => ({}));
  if (!response.ok) throw Error(value.error || 'REQUEST_FAILED');
  return value;
}

function renderConfig() {
  $('product-name').textContent = config.productName;
  $('product-price').textContent = config.priceTkas;
  $('product-description').textContent = config.description;
  $('merchant-address').textContent = short(config.merchantAddress, 18, 10);
  $('merchant-address').title = config.merchantAddress;
  $('required-confirmations').textContent = String(config.requiredConfirmations);
  document.title = config.storeName + ' · KaspaCell Pay';
}

function renderWallet() {
  $('wallet-state').textContent = wallet ? wallet.name + ' · ' + wallet.network : 'Não ligada';
  $('wallet-state').dataset.live = wallet ? 'true' : 'false';
  const buttons = $('wallet-buttons');
  buttons.replaceChildren();
  const detected = detectWallets(window);
  if (!detected.length) {
    const note = document.createElement('p');
    note.className = 'muted';
    note.textContent = 'Nenhuma carteira detetada. Abre esta página no Chrome com KasWare ou Kastle instaladas.';
    buttons.append(note);
    return;
  }
  for (const item of detected) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'wallet-button' + (wallet?.id === item.id ? ' connected' : '');
    button.disabled = busy || Boolean(wallet);
    button.textContent = wallet?.id === item.id ? item.name + ' ligada' : 'Ligar ' + item.name;
    button.addEventListener('click', () => connectWallet(item.id));
    buttons.append(button);
  }
  if (wallet) {
    const info = document.createElement('p');
    info.className = 'wallet-address';
    info.textContent = short(wallet.address, 16, 10);
    info.title = wallet.address;
    buttons.append(info);
    const disconnect = document.createElement('button');
    disconnect.type = 'button';
    disconnect.className = 'link-button';
    disconnect.textContent = 'Desligar carteira';
    disconnect.addEventListener('click', () => connection.clear());
    buttons.append(disconnect);
  }
}

async function connectWallet(id) {
  if (busy) return;
  busy = true;
  renderWallet();
  message('A abrir a carteira…');
  try {
    await connection.connect(id);
    message('');
  } catch (error) {
    message(walletErrors[error.message] || error.message, 'error');
  } finally {
    busy = false;
    renderWallet();
  }
}

function renderOrder() {
  if (!order) return;
  $('order-box').hidden = false;
  $('order-id').textContent = order.id;
  $('order-amount').textContent = sompiText(order.amountSompi);
  $('order-payload').textContent = order.payload;
  $('order-expiry').textContent = new Date(order.expiresAt).toLocaleTimeString();
  $('order-state').textContent = statusLabels[order.status] || order.status;
  $('status-card').hidden = false;
  $('status-badge').textContent = statusLabels[order.status] || order.status;
  $('status-badge').dataset.status = order.status;
  $('txid').textContent = order.txid || '—';
  $('confirmations').textContent = String(order.confirmations || 0);
  $('paid').textContent = order.paidSompi ? sompiText(order.paidSompi) : '—';
  const canPay = ['pending', 'submitted'].includes(order.status) && Boolean(wallet);
  $('pay').disabled = busy || !canPay || !$('review').checked || order.status === 'confirmed';
  const delivery = $('delivery');
  delivery.hidden = !order.deliveryUrl;
  if (order.deliveryUrl) delivery.href = order.deliveryUrl;
  $('status-text').textContent = order.status === 'confirmed'
    ? 'Pagamento confirmado no watcher. O produto digital está disponível.'
    : order.status === 'invalid'
      ? reasonLabels[order.reason] || 'A transação não corresponde a esta encomenda.'
      : order.status === 'expired'
        ? 'Esta encomenda expirou. Cria uma nova para continuar.'
        : order.reason && reasonLabels[order.reason]
          ? reasonLabels[order.reason]
          : order.txid
            ? 'O watcher está a acompanhar a transação. Não repitas o pagamento.'
            : 'Paga com a carteira. A encomenda expira automaticamente.';
}

async function createOrder() {
  if (busy) return;
  busy = true;
  $('create-order').disabled = true;
  message('A criar encomenda…');
  try {
    order = await api('/api/orders', {method: 'POST', body: '{}'});
    $('review').checked = false;
    renderOrder();
    startPolling();
    message('');
  } catch (error) {
    message(error.message, 'error');
  } finally {
    busy = false;
    $('create-order').disabled = false;
    renderOrder();
  }
}

async function pay() {
  if (busy || !order || !wallet) return;
  if (!$('review').checked) return message('Confirma a revisão antes de pagar.', 'error');
  busy = true;
  renderOrder();
  message('A pedir confirmação à carteira…');
  try {
    if (wallet.id === 'kaspire') {
      await payKaspire();
    } else {
      const {txid} = await connection.sendKaspa({
        toAddress: order.merchantAddress,
        sompi: order.amountSompi,
        payload: order.payload,
        approved: true,
      });
      await bindTx(txid);
    }
  } catch (error) {
    message(walletErrors[error.message] || error.message, 'error');
  } finally {
    busy = false;
    renderOrder();
  }
}

async function payKaspire() {
  message('A preparar a transação para a Kaspire…');
  const prepared = await browserRpc.call('directPlan', {
    network: 'testnet-10',
    url: '',
    args: [{
      address: wallet.address,
      merchantAddress: order.merchantAddress,
      amountSompi: order.amountSompi,
      payload: order.payload,
    }],
  });
  const {plan, expected} = prepared;
  if (plan.address !== wallet.address
    || plan.merchantAddress !== order.merchantAddress
    || plan.amountSompi !== order.amountSompi
    || plan.payload !== order.payload
    || plan.totalSompi !== order.amountSompi) {
    throw Error('PLAN_MISMATCH');
  }
  message('Kaspire: confirma o destino, o montante e o payload. Taxa de rede: ' + sompiText(plan.feeSompi) + ' · troco: ' + sompiText(plan.changeSompi));
  const provider = connection.session.wallet.provider;
  const response = await connection.requestSignature(() => provider.request({
    method: 'signPskt',
    params: {
      psktTransactionJson: plan.unsignedJson,
      signInputs: plan.signInputs,
      submitTransaction: false,
    },
  }));
  const signed = typeof response === 'string' ? response : response?.psktTransactionJson;
  if (!signed) throw Error('KASPIRE_SIGN_FAILED');
  await browserRpc.call('directValidate', {network: 'testnet-10', url: '', args: [plan, expected, signed]});
  const submitted = await browserRpc.call('directSubmit', {network: 'testnet-10', url: '', args: [signed, {approved: true}]});
  const txid = typeof submitted === 'string'
    ? submitted
    : submitted?.transactionId || submitted?.id || submitted?.transaction_id;
  if (!/^[a-f0-9]{64}$/.test(String(txid))) throw Error('INVALID_WALLET_TXID');
  await bindTx(txid);
}

async function bindTx(txid) {
  message('A entregar o TxID ao watcher…');
  order = await api('/api/orders/' + order.id + '/tx', {method: 'POST', body: JSON.stringify({txid})});
  renderOrder();
  startPolling();
}

async function refreshOrder() {
  if (!order || busy) return;
  try {
    order = await api('/api/orders/' + order.id);
    renderOrder();
    if (['confirmed', 'invalid', 'expired'].includes(order.status)) stopPolling();
  } catch (error) {
    message(error.message, 'error');
  }
}

function startPolling() {
  stopPolling();
  poll = setInterval(refreshOrder, 3000);
}
function stopPolling() {
  if (poll) clearInterval(poll);
  poll = null;
}

async function submitManual(event) {
  event.preventDefault();
  const txid = $('manual-txid').value.trim().toLowerCase();
  if (!/^[a-f0-9]{64}$/.test(txid)) return message('O TxID tem de ter 64 caracteres hexadecimais.', 'error');
  if (!order) return message('Cria primeiro uma encomenda.', 'error');
  busy = true;
  try {
    await bindTx(txid);
    message('TxID recebido. O watcher vai verificar.');
  } catch (error) {
    message(reasonLabels[error.message] || error.message, 'error');
  } finally {
    busy = false;
    renderOrder();
  }
}

async function start() {
  connection = new WalletConnection(window, snapshot => {
    wallet = snapshot;
    renderWallet();
    renderOrder();
  });
  $('create-order').addEventListener('click', createOrder);
  $('pay').addEventListener('click', pay);
  $('review').addEventListener('change', renderOrder);
  $('manual-form').addEventListener('submit', submitManual);
  try {
    config = await api('/api/config');
    renderConfig();
    renderWallet();
  } catch (error) {
    message('Não foi possível carregar a configuração: ' + error.message, 'error');
  }
}

start();

export {browserRpc};
