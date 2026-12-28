// Minimal wallet adapter: connect, read the address and sign one Kaspa transaction.
// Supported: KasWare, Kastle and Kaspire (Testnet-10 only). The wallet never broadcasts for us.
export function normalizeNetwork(value) {
  const network = typeof value === 'string' ? value : '';
  if (['testnet-10', 'kaspa_testnet_10', 'kaspa_testnet10'].includes(network)) return 'testnet-10';
  if (['mainnet', 'kaspa_mainnet'].includes(network)) return 'mainnet';
  return network || 'unknown';
}

export function detectWallets(host = window) {
  const result = [];
  if (host.kasware && typeof host.kasware.requestAccounts === 'function') result.push({id: 'kasware', name: 'KasWare', symbol: 'K', provider: host.kasware, description: 'Extensão KasWare'});
  if (host.kastle && typeof host.kastle.connect === 'function' && typeof host.kastle.getAccount === 'function') result.push({id: 'kastle', name: 'Kastle', symbol: '◆', provider: host.kastle, description: 'Extensão Kastle'});
  if (host.kaspire?.isKaspire === true && typeof host.kaspire.request === 'function') result.push({id: 'kaspire', name: 'Kaspire', symbol: '✦', provider: host.kaspire, description: 'Extensão Kaspire'});
  return result;
}

export function shortAddress(address, head = 10, tail = 6) {
  const text = String(address || '');
  return text.length > head + tail + 1 ? `${text.slice(0, head)}…${text.slice(-tail)}` : text;
}

export async function connectWallet(wallet, {onInvalidate} = {}) {
  const p = wallet.provider;
  let address;
  let network;
  if (wallet.id === 'kastle') {
    if (await p.connect() !== true) throw Error('Ligação recusada pela carteira.');
    const account = await p.getAccount();
    address = account?.address;
    network = normalizeNetwork(await p.getNetwork());
  } else if (wallet.id === 'kaspire') {
    await p.request({method: 'requestAccounts'});
    address = (await p.request({method: 'getAccounts'}))?.[0];
    network = normalizeNetwork(await p.request({method: 'getNetwork'}));
  } else {
    const accounts = await p.requestAccounts();
    address = accounts?.[0] ?? (typeof p.getAccounts === 'function' ? (await p.getAccounts())?.[0] : undefined);
    network = normalizeNetwork(await p.getNetwork());
  }
  if (!address) throw Error('A carteira não devolveu um endereço.');
  if (network !== 'testnet-10') throw Error('Muda a carteira para Testnet-10 e tenta novamente.');
  if (!address.startsWith('kaspatest:')) throw Error('É necessário um endereço kaspatest:.');
  const listeners = [];
  if (typeof p.on === 'function' && (typeof p.removeListener === 'function' || typeof p.off === 'function')) {
    const invalidate = () => onInvalidate?.();
    for (const event of ['accountsChanged', 'networkChanged', 'chainChanged', 'disconnect', 'kas:account_changed', 'kas:network_changed']) {
      p.on(event, invalidate);
      listeners.push(() => { try { (p.removeListener || p.off).call(p, event, invalidate); } catch {} });
    }
  }
  return {
    id: wallet.id, name: wallet.name, provider: p, address, network,
    disconnect() { for (const cleanup of listeners) cleanup(); },
  };
}

function normalizeSigned(result) {
  if (typeof result === 'string') return result;
  if (result && typeof result === 'object') {
    for (const key of ['psktTransactionJson', 'signedTx', 'txJson', 'transaction']) if (typeof result[key] === 'string') return result[key];
  }
  throw Error('A carteira não devolveu a transação assinada.');
}

const DEFAULT_SIGN_TIMEOUT_MS = 90000;
const signatureLocks = new WeakMap();

// Some extension prompts never settle (e.g. a wallet popup that stays loading). Never let the app
// spin forever: time out with a clear code, and keep a lock on that provider so a late answer from
// the extension can never be mistaken for the signature of a different transaction.
async function requestSignature(wallet, action, timeoutMs = DEFAULT_SIGN_TIMEOUT_MS) {
  const provider = wallet.provider;
  if (signatureLocks.has(provider)) {
    const error = new Error('Já existe um pedido de assinatura pendente nesta carteira. Conclui ou fecha o pedido na extensão e recarrega a página.');
    error.code = 'SIGNATURE_IN_PROGRESS';
    throw error;
  }
  const request = {expired: false};
  signatureLocks.set(provider, request);
  let timer;
  try {
    const pending = Promise.resolve().then(action);
    return await Promise.race([
      pending,
      new Promise((_, reject) => {
        timer = setTimeout(() => {
          request.expired = true;
          const seconds = Math.max(1, Math.round(timeoutMs / 1000));
          const error = new Error(`A ${wallet.name} não respondeu em ${seconds} segundos. Fecha a janela da carteira, recarrega a página e tenta novamente.`);
          error.code = 'WALLET_TIMEOUT';
          reject(error);
        }, timeoutMs);
      }),
    ]);
  } catch (error) {
    if (error && typeof error === 'object') error.source = error.source || 'wallet';
    throw error;
  } finally {
    clearTimeout(timer);
    if (!request.expired && signatureLocks.get(provider) === request) signatureLocks.delete(provider);
  }
}

// Asks the wallet to sign the prepared plan without broadcasting it.
export async function signCellPlan(wallet, plan, {timeoutMs = DEFAULT_SIGN_TIMEOUT_MS} = {}) {
  const p = wallet.provider;
  let signed;
  if (wallet.id === 'kastle') {
    if (typeof p.signTx !== 'function') throw Error('Esta versão da Kastle não permite assinar transações.');
    signed = await requestSignature(wallet, () => p.signTx('testnet-10', plan.unsignedJson), timeoutMs);
  } else if (wallet.id === 'kaspire') {
    signed = await requestSignature(wallet, async () => normalizeSigned(await p.request({method: 'signPskt', params: {psktTransactionJson: plan.unsignedJson, signInputs: plan.signInputs, submitTransaction: false}})), timeoutMs);
  } else {
    if (typeof p.signPskt !== 'function') throw Error('Esta versão da KasWare não suporta signPskt.');
    signed = await requestSignature(wallet, async () => normalizeSigned(await p.signPskt({txJsonString: plan.unsignedJson, options: {signInputs: plan.signInputs}})), timeoutMs);
  }
  let parsed;
  try { parsed = JSON.parse(signed); } catch { throw Error('A transação assinada pela carteira não é JSON válido.'); }
  const unsigned = JSON.parse(plan.unsignedJson);
  if (!Array.isArray(parsed.inputs) || parsed.inputs.length !== unsigned.inputs.length) throw Error('A carteira devolveu uma transação diferente.');
  if (parsed.inputs.some((input) => !/^41[a-f0-9]{128}01$/.test(input.signatureScript || ''))) throw Error('A carteira não assinou todas as entradas.');
  if (parsed.payload !== unsigned.payload) throw Error('A carteira alterou os dados da célula.');
  return signed;
}

export function walletErrorText(error) {
  const message = String(error?.message || error || 'Erro desconhecido.');
  const lower = message.toLowerCase();
  if (error?.code === 4001 || /cancel|reject|denied|recus|user.*(abort|declin)/.test(lower)) return 'Pedido cancelado na carteira.';
  return message;
}
