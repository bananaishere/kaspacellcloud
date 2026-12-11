import {useContext,useEffect,useRef,useState} from 'react';
import {uiReact as React,LanguageContext} from './ui-language.jsx';
import {BrowserKaspaClient} from './peer-kaspa.js';
import {WalletAction} from './WalletAction.jsx';
import {PayMerchantPanel} from './PayMerchantPanel.jsx';

const API = '/pay-api';
const DELIVERY = '/pay-delivery/';

function sompiText(value) {
  const n = BigInt(String(value));
  const whole = n / 100000000n;
  const fraction = (n % 100000000n).toString().padStart(8, '0').replace(/0+$/, '');
  return whole + (fraction ? '.' + fraction : '') + ' tKAS';
}

function tkasToSompi(value) {
  const text = String(value || '').trim().replace(',', '.');
  if (!/^\d+(?:\.\d{0,8})?$/.test(text)) throw Error('INVALID_PRICE');
  const [whole, fraction = ''] = text.split('.');
  return (BigInt(whole || '0') * 100000000n + BigInt((fraction + '00000000').slice(0, 8))).toString();
}

function slugify(value) {
  return String(value || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
}

function short(value, head = 14, tail = 8) {
  const text = String(value || '');
  return text.length > head + tail + 1 ? text.slice(0, head) + '…' + text.slice(-tail) : text;
}

async function api(path, options = {}) {
  const response = await fetch(API + path, {
    ...options,
    headers: {'Content-Type': 'application/json', ...(options.headers || {})},
  });
  const value = await response.json().catch(() => ({}));
  if (!response.ok) throw Error(value.error || 'REQUEST_FAILED');
  return value;
}

function deliveryPath(value) {
  return value ? String(value).replace(/^\/delivery\//, DELIVERY) : null;
}

function currentStoreSlug() {
  try {
    return decodeURIComponent(location.pathname).match(/^\/pay\/([a-z0-9-]{3,40})\/?$/)?.[1] || '';
  } catch { return ''; }
}

function currentSessionId() {
  try {
    return decodeURIComponent(location.pathname).match(/^\/(?:pay\/checkout|checkout)\/(pay_[a-f0-9]{24})\/?$/)?.[1] || '';
  } catch { return ''; }
}

async function payDirect({wallet, connection, merchantAddress, amountSompi, payload}) {
  const rpc = new BrowserKaspaClient();
  try {
    const prepared = await rpc.call('directPlan', {
      network: 'testnet-10',
      url: '',
      args: [{address: wallet.address, merchantAddress, amountSompi, payload}],
    });
    const {plan, expected} = prepared;
    if (plan.address !== wallet.address
      || plan.merchantAddress !== merchantAddress
      || plan.amountSompi !== String(amountSompi)
      || plan.payload !== payload) throw Error('PLAN_MISMATCH');
    const provider = connection.current?.session?.wallet?.provider;
    if (!provider) throw Error('TESTNET_WALLET_REQUIRED');
    const response = await connection.current.requestSignature(() => provider.request({
      method: 'signPskt',
      params: {
        psktTransactionJson: plan.unsignedJson,
        signInputs: plan.signInputs,
        submitTransaction: false,
      },
    }));
    const signed = typeof response === 'string' ? response : response?.psktTransactionJson;
    if (!signed) throw Error('KASPIRE_SIGN_FAILED');
    await rpc.call('directValidate', {network: 'testnet-10', url: '', args: [plan, expected, signed]});
    const submitted = await rpc.call('directSubmit', {network: 'testnet-10', url: '', args: [signed, {approved: true}]});
    const txid = typeof submitted === 'string' ? submitted : submitted?.transactionId || submitted?.id || submitted?.transaction_id;
    if (!/^[a-f0-9]{64}$/.test(String(txid))) throw Error('INVALID_WALLET_TXID');
    return txid;
  } finally {
    rpc.close();
  }
}

export function PayPanel(props) {
  const sessionId = currentSessionId();
  if (sessionId) return <SessionCheckout {...props} sessionId={sessionId}/>;
  if (location.pathname === '/merchant' || location.pathname === '/pay/merchant' || location.pathname === '/cellpay') return <PayMerchantPanel {...props}/>;
  return <StorePayPanel {...props}/>;
}

function StorePayPanel({wallet, connection}) {
  const language = useContext(LanguageContext);
  const t = (pt, en) => language === 'en' ? en : pt;
  const storeSlug = currentStoreSlug();
  const publicView = Boolean(storeSlug);
  const [config, setConfig] = useState(null);
  const [store, setStore] = useState(null);
  const [stores, setStores] = useState([]);
  const [order, setOrder] = useState(null);
  const [orders, setOrders] = useState([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [approved, setApproved] = useState(false);
  const [manualTxid, setManualTxid] = useState('');
  const [form, setForm] = useState({
    name: '', slug: '', merchantAddress: '', productName: '', description: '',
    price: '1', deliveryType: 'text', deliveryValue: '',
  });
  const rpc = useRef(null);

  const statusText = {
    pending: t('À espera de pagamento', 'Waiting for payment'),
    submitted: t('Transação enviada', 'Transaction submitted'),
    accepted: t('Aceite na cadeia', 'Accepted on chain'),
    confirmed: t('Confirmado', 'Confirmed'),
    invalid: t('Inválido', 'Invalid'),
    expired: t('Expirada', 'Expired'),
    reorged: t('Reorg detetada', 'Reorg detected'),
  };
  const reasonText = {
    PAYLOAD_MISMATCH: t('O payload não corresponde a esta encomenda.', 'The payload does not match this order.'),
    OUTPUT_MISMATCH: t('O destino ou o montante não corresponde ao comerciante.', 'The destination or amount does not match the merchant.'),
    TX_NOT_FOUND: t('A transação ainda não aparece na cadeia.', 'The transaction is not on chain yet.'),
    NOT_ACCEPTED: t('A transação ainda não foi aceite.', 'The transaction is not accepted yet.'),
    WATCHER_UNAVAILABLE: t('O watcher está indisponível; vamos tentar novamente.', 'The watcher is unavailable; we will retry.'),
    REORGED: t('O bloco que aceitou o pagamento foi removido por reorg.', 'The accepting block was removed by a reorg.'),
    ORDER_ALREADY_BOUND: t('Esta encomenda já está ligada a outra transação.', 'This order is already bound to another transaction.'),
    TXID_ALREADY_USED: t('Este TxID já foi usado noutra encomenda.', 'This TxID is already used by another order.'),
  };
  const walletErrors = {
    PAY_WALLET_UNSUPPORTED: t('Esta carteira não suporta pagamento direto nesta demo.', 'This wallet does not support direct payment in this demo.'),
    TESTNET_WALLET_REQUIRED: t('Liga uma carteira em Testnet-10.', 'Connect a wallet on Testnet-10.'),
    PAY_REVIEW_APPROVAL_REQUIRED: t('Confirma a revisão antes de pagar.', 'Confirm the review before paying.'),
    MORE_CONFIRMED_TEST_KAS_REQUIRED: t('A carteira não tem tKAS de teste suficiente.', 'The wallet does not have enough test tKAS.'),
    PLAN_MISMATCH: t('O plano não corresponde à encomenda. Nada foi enviado.', 'The plan does not match the order. Nothing was sent.'),
    KASPIRE_SIGN_FAILED: t('A Kaspire não devolveu a transação assinada.', 'Kaspire did not return the signed transaction.'),
    INVALID_WALLET_TXID: t('A carteira não devolveu um TxID válido.', 'The wallet did not return a valid TxID.'),
    INVALID_PRICE: t('Preço inválido. Usa tKAS, por exemplo 1.5.', 'Invalid price. Use tKAS, for example 1.5.'),
  };

  useEffect(() => {
    let live = true;
    const load = publicView
      ? api('/stores/' + storeSlug).then(value => { if (live) setStore(value); })
      : Promise.all([api('/config'), api('/stores'), api('/orders')]).then(([value, list, history]) => {
        if (!live) return;
        setConfig(value);
        setStores(list.stores || []);
        setOrders(history.orders || []);
        setForm(previous => ({
          ...previous,
          merchantAddress: previous.merchantAddress || value.merchantAddress || '',
        }));
      });
    load.catch(error => { if (live) setMessage(error.message); });
    return () => { live = false; rpc.current?.close(); };
  }, []);

  useEffect(() => {
    if (!wallet || wallet.network !== 'testnet-10') return;
    setForm(previous => previous.merchantAddress ? previous : {...previous, merchantAddress: wallet.address});
  }, [wallet?.address, wallet?.network]);

  useEffect(() => {
    if (!order || !['pending', 'submitted', 'accepted'].includes(order.status)) return;
    const timer = setInterval(() => refreshOrder(order.id), 3000);
    return () => clearInterval(timer);
  }, [order?.id, order?.status]);

  useEffect(() => {
    if (publicView) return;
    let live = true;
    const load = async () => {
      try {
        const value = await api('/orders');
        if (live) setOrders(value.orders || []);
      } catch (error) {
        if (live) setMessage(error.message);
      }
    };
    const timer = setInterval(load, 5000);
    return () => { live = false; clearInterval(timer); };
  }, [publicView]);

  async function refreshOrder(id = order?.id) {
    if (!id) return;
    try {
      const value = await api('/orders/' + id);
      setOrder(value);
    } catch (error) {
      setMessage(error.message);
    }
  }

  async function createOrder() {
    if (busy) return;
    setBusy(true); setMessage('');
    try {
      const value = await api(publicView ? '/stores/' + storeSlug + '/orders' : '/orders', {method: 'POST', body: '{}'});
      setOrder(value); setApproved(false); setManualTxid('');
    } catch (error) {
      setMessage(error.message);
    } finally { setBusy(false); }
  }

  async function bindTx(txid) {
    const value = await api('/orders/' + order.id + '/tx', {method: 'POST', body: JSON.stringify({txid})});
    setOrder(value);
  }

  async function payKaspire() {
    return payDirect({
      wallet,
      connection,
      merchantAddress: order.merchantAddress,
      amountSompi: order.amountSompi,
      payload: order.payload,
    });
  }

  async function pay() {
    if (busy || !order || !wallet) return;
    if (!approved) return setMessage(t('Confirma a revisão antes de pagar.', 'Confirm the review before paying.'));
    setBusy(true); setMessage(t('A pedir confirmação à carteira…', 'Asking the wallet for confirmation…'));
    try {
      let txid;
      if (wallet.id === 'kaspire') txid = await payKaspire();
      else {
        const result = await connection.current.sendKaspa({
          toAddress: order.merchantAddress,
          sompi: order.amountSompi,
          payload: order.payload,
          approved: true,
        });
        txid = result.txid;
      }
      await bindTx(txid);
      setMessage(t('TxID entregue ao watcher.', 'TxID delivered to the watcher.'));
    } catch (error) {
      setMessage(walletErrors[error.message] || reasonText[error.message] || error.message);
    } finally { setBusy(false); }
  }

  async function submitManual(event) {
    event.preventDefault();
    const txid = manualTxid.trim().toLowerCase();
    if (!/^[a-f0-9]{64}$/.test(txid)) return setMessage(t('O TxID tem de ter 64 caracteres hexadecimais.', 'The TxID must be 64 hexadecimal characters.'));
    if (!order) return setMessage(t('Cria primeiro uma encomenda.', 'Create an order first.'));
    setBusy(true);
    try {
      await bindTx(txid);
      setMessage(t('TxID entregue ao watcher.', 'TxID delivered to the watcher.'));
    } catch (error) {
      setMessage(reasonText[error.message] || error.message);
    } finally { setBusy(false); }
  }

  async function saveStore(event) {
    event.preventDefault();
    if (busy) return;
    setBusy(true); setMessage('');
    try {
      const value = await api('/stores', {
        method: 'POST',
        body: JSON.stringify({
          slug: form.slug || slugify(form.name),
          name: form.name,
          merchantAddress: form.merchantAddress,
          product: {
            name: form.productName,
            description: form.description,
            priceSompi: tkasToSompi(form.price),
            delivery: {type: form.deliveryType, value: form.deliveryValue},
          },
        }),
      });
      setStores(previous => [value, ...previous.filter(item => item.slug !== value.slug)]);
      setForm(previous => ({...previous, slug: value.slug}));
      setMessage(t('Loja guardada. Link público: ', 'Store saved. Public link: ') + location.origin + '/pay/' + value.slug);
    } catch (error) {
      setMessage(walletErrors[error.message] || error.message);
    } finally { setBusy(false); }
  }

  function setField(key, value) {
    setForm(previous => {
      const next = {...previous, [key]: value};
      if (key === 'name' && !previous.slug) next.slug = slugify(value);
      return next;
    });
  }

  const product = publicView ? store?.product : config;
  const merchantAddress = publicView ? store?.merchantAddress : config?.merchantAddress;
  const storeName = publicView ? store?.name : config?.storeName;
  const delivery = deliveryPath(order?.deliveryUrl);
  const walletReady = wallet?.network === 'testnet-10';

  if (publicView && !store) {
    return <div className="operations"><section className="surface"><p role="status">{message || t('A carregar a loja…', 'Loading store…')}</p></section></div>;
  }

  const checkout = <div className="deploy-workspace-grid">
    <div className="deploy-file-column">
      <section className="surface workspace-panel pay-product">
        <div className="workspace-title"><span className="node-setup-symbol"><span aria-hidden="true">₭</span></span><h2>{product?.name || t('Produto', 'Product')}</h2></div>
        <p>{product?.description}</p>
        <div className="pay-product-row"><strong>{product?.priceTkas || sompiText(product?.priceSompi || '0')}</strong><span>{t('Produto digital', 'Digital product')}</span></div>
        <dl className="pay-facts">
          <div><dt>{t('Loja', 'Store')}</dt><dd>{storeName}</dd></div>
          <div><dt>{t('Comerciante', 'Merchant')}</dt><dd title={merchantAddress}>{short(merchantAddress, 18, 10)}</dd></div>
          <div><dt>{t('Rede', 'Network')}</dt><dd>Testnet-10</dd></div>
          <div><dt>{t('Confirmações', 'Confirmations')}</dt><dd>{publicView ? store?.requiredConfirmations : config?.requiredConfirmations || 1}</dd></div>
        </dl>
      </section>

      <section className="surface workspace-panel">
        <div className="workspace-title"><span className="node-setup-symbol"><span aria-hidden="true">◈</span></span><h2>{t('Carteira', 'Wallet')}</h2></div>
        {wallet ? <>
          <p><strong>{wallet.name} · {wallet.network}</strong></p>
          <code className="pay-code">{wallet.address}</code>
          {!walletReady && <p role="alert" className="operation-error">{t('Muda a carteira para Testnet-10.', 'Switch the wallet to Testnet-10.')}</p>}
          <div className="publication-actions"><button type="button" onClick={() => connection.current?.clear()}>{t('Desligar carteira', 'Disconnect wallet')}</button></div>
        </> : <>
          <p>{t('Liga uma carteira de teste para pagar diretamente ao comerciante.', 'Connect a test wallet to pay the merchant directly.')}</p>
          <WalletAction>{t('Ligar carteira', 'Connect wallet')}</WalletAction>
        </>}
      </section>

      <section className="surface workspace-panel">
        <div className="workspace-title"><span className="node-setup-symbol"><span aria-hidden="true">▤</span></span><h2>{t('Encomenda', 'Order')}</h2></div>
        {!order ? <button className="primary" type="button" disabled={busy} onClick={createOrder}>{t('Criar encomenda', 'Create order')}</button> : <>
          <dl className="pay-facts">
            <div><dt>{t('Encomenda', 'Order')}</dt><dd>{order.id}</dd></div>
            <div><dt>{t('Montante', 'Amount')}</dt><dd>{sompiText(order.amountSompi)}</dd></div>
            <div><dt>Payload</dt><dd>{order.payload}</dd></div>
            <div><dt>{t('Expira', 'Expires')}</dt><dd>{new Date(order.expiresAt).toLocaleTimeString()}</dd></div>
          </dl>
          <label className="wallet-confirm"><input type="checkbox" checked={approved} disabled={busy || order.status !== 'pending'} onChange={event => setApproved(event.target.checked)}/>{t('Revejo o destinatário, o montante e a encomenda. A carteira vai pedir confirmação.', 'I reviewed the recipient, amount and order. The wallet will ask for confirmation.')}</label>
          <div className="publication-actions">
            <button className="primary" type="button" disabled={busy || !wallet || !walletReady || !approved || !['pending', 'submitted'].includes(order.status)} onClick={pay}>{busy ? t('A processar…', 'Processing…') : t('Pagar com a carteira', 'Pay with wallet')}</button>
            <button type="button" disabled={busy} onClick={createOrder}>{t('Nova encomenda', 'New order')}</button>
          </div>
          {!wallet && <p className="muted">{t('Liga a carteira para continuar.', 'Connect the wallet to continue.')}</p>}
        </>}
      </section>
    </div>

    <div className="deploy-review-column">
      <section className="surface workspace-panel">
        <div className="workspace-title"><span className="node-setup-symbol"><span aria-hidden="true">✓</span></span><h2>{t('Estado', 'Status')}</h2></div>
        {order ? <>
          <p className="pay-status"><strong>{statusText[order.status] || order.status}</strong>{order.watcher && <span>Watcher: {order.watcher.toUpperCase()}</span>}</p>
          <dl className="pay-facts">
            <div><dt>TxID</dt><dd>{order.txid || '—'}</dd></div>
            <div><dt>{t('Confirmações', 'Confirmations')}</dt><dd>{order.confirmations || 0}</dd></div>
            <div><dt>{t('Pago', 'Paid')}</dt><dd>{order.paidSompi ? sompiText(order.paidSompi) : '—'}</dd></div>
          </dl>
          {order.status === 'confirmed' && <p>{t('Pagamento confirmado. O produto digital está disponível.', 'Payment confirmed. The digital product is available.')}</p>}
          {order.status === 'invalid' && <p role="alert" className="operation-error">{reasonText[order.reason] || t('Pagamento inválido.', 'Invalid payment.')}</p>}
          {order.status === 'expired' && <p role="alert">{t('Esta encomenda expirou. Cria uma nova.', 'This order expired. Create a new one.')}</p>}
          {delivery && <a className="app-link" href={delivery}>{t('Descarregar produto', 'Download product')} →</a>}
          <details className="pay-manual"><summary>{t('Já paguei noutra carteira', 'Already paid from another wallet')}</summary><form onSubmit={submitManual}><label>TxID<input value={manualTxid} maxLength={64} pattern="[a-fA-F0-9]{64}" onChange={event => setManualTxid(event.target.value)} placeholder="64 hex" autoComplete="off" spellCheck={false}/></label><button type="submit" disabled={busy}>{t('Verificar TxID', 'Check TxID')}</button></form></details>
        </> : <p className="muted">{t('Cria uma encomenda para começar.', 'Create an order to start.')}</p>}
        {message && <p role="status" className="operation-error">{message}</p>}
      </section>

      {publicView && <section className="surface workspace-panel"><p className="muted">{t('Esta é a loja pública. O comerciante configura produtos em', 'This is the public store. The merchant configures products at')} <a className="app-link" href="/pay">{t('Pay', 'Pay')}</a>.</p></section>}
    </div>
  </div>;

  const admin = <div className="deploy-workspace-grid">
    <div className="deploy-file-column">
      <section className="surface workspace-panel">
        <div className="workspace-title"><span className="node-setup-symbol"><span aria-hidden="true">▦</span></span><h2>{t('Configurar loja', 'Configure store')}</h2></div>
        <form className="version-form" onSubmit={saveStore}>
          <label>{t('Nome da loja', 'Store name')}<input value={form.name} maxLength={80} onChange={event => setField('name', event.target.value)} required/></label>
          <label>{t('Endereço da loja', 'Store address')}<input value={form.slug} maxLength={40} onChange={event => setField('slug', event.target.value.toLowerCase())} placeholder="maria" required/></label>
          <label>{t('Carteira que recebe', 'Receiving wallet')}<input value={form.merchantAddress} onChange={event => setField('merchantAddress', event.target.value)} placeholder="kaspatest:..." required/></label>
          <label>{t('Nome do produto', 'Product name')}<input value={form.productName} maxLength={100} onChange={event => setField('productName', event.target.value)} required/></label>
          <label>{t('Descrição', 'Description')}<input value={form.description} maxLength={2000} onChange={event => setField('description', event.target.value)}/></label>
          <label>{t('Preço em tKAS', 'Price in tKAS')}<input value={form.price} inputMode="decimal" onChange={event => setField('price', event.target.value)} required/></label>
          <label>{t('Tipo de entrega', 'Delivery type')}<select value={form.deliveryType} onChange={event => setField('deliveryType', event.target.value)}><option value="text">{t('Texto', 'Text')}</option><option value="link">{t('Link', 'Link')}</option><option value="file">{t('Ficheiro', 'File')}</option></select></label>
          <label>{t('Entrega', 'Delivery')}<input value={form.deliveryValue} onChange={event => setField('deliveryValue', event.target.value)} placeholder={form.deliveryType === 'link' ? 'https://…' : form.deliveryType === 'file' ? 'delivery/template.txt' : t('Obrigado pela compra…', 'Thank you for your purchase…')} required/></label>
          <button className="primary" type="submit" disabled={busy}>{busy ? t('A guardar…', 'Saving…') : t('Guardar loja', 'Save store')}</button>
        </form>
        {message && <p role="status" className="operation-error">{message}</p>}
      </section>
    </div>

    <div className="deploy-review-column">
      <section className="surface workspace-panel">
        <div className="workspace-title"><span className="node-setup-symbol"><span aria-hidden="true">◈</span></span><h2>{t('Lojas', 'Stores')}</h2></div>
        {stores.length === 0 ? <p className="muted">{t('Ainda não há lojas.', 'No stores yet.')}</p> : <div className="pay-merchant-list">{stores.map(item => <article key={item.slug} className="publication-entry"><strong>{item.name}</strong><p>{item.product.name} · {item.product.priceTkas} · {item.slug}</p><a className="app-link" href={'/pay/' + item.slug}>{t('Abrir loja', 'Open store')} →</a></article>)}</div>}
      </section>
      <section className="surface workspace-panel">
        <div className="workspace-title"><span className="node-setup-symbol"><span aria-hidden="true">▤</span></span><h2>{t('Encomendas', 'Orders')}</h2></div>
        {orders.length === 0 ? <p className="muted">{t('Ainda não há encomendas.', 'No orders yet.')}</p> : <div className="pay-merchant-list">{orders.map(item => <article key={item.id} className="publication-entry"><strong>{item.storeName || item.storeSlug || t('Loja', 'Store')}</strong><p>{item.id} · {statusText[item.status] || item.status} · {sompiText(item.amountSompi)} · {item.confirmations || 0} {t('conf.', 'conf.')} · {item.watcher ? item.watcher.toUpperCase() : '—'}</p>{item.txid && <code className="pay-code">{item.txid}</code>}{deliveryPath(item.deliveryUrl) && <a className="app-link" href={deliveryPath(item.deliveryUrl)}>{t('Abrir entrega', 'Open delivery')} →</a>}</article>)}</div>}
      </section>
    </div>
  </div>;

  return publicView ? checkout : admin;
}

async function sessionApi(path, options = {}) {
  const response = await fetch('/api/pay' + path, {
    ...options,
    headers: {'Content-Type': 'application/json', ...(options.headers || {})},
  });
  const value = await response.json().catch(() => ({}));
  if (!response.ok) throw Error(value.error || 'REQUEST_FAILED');
  return value;
}

function SessionCheckout({wallet, connection, sessionId}) {
  const language = useContext(LanguageContext);
  const t = (pt, en) => language === 'en' ? en : pt;
  const [session, setSession] = useState(null);
  const [busy, setBusy] = useState(false);
  const [approved, setApproved] = useState(false);
  const [message, setMessage] = useState('');
  const [manualTxid, setManualTxid] = useState('');
  const labels = {
    pending: t('À espera de pagamento', 'Waiting for payment'),
    submitted: t('Transação enviada', 'Transaction submitted'),
    accepted: t('Aceite na cadeia', 'Accepted on chain'),
    confirmed: t('Confirmado', 'Confirmed'),
    invalid: t('Inválido', 'Invalid'),
    expired: t('Expirada', 'Expired'),
    reorged: t('Reorg detetada', 'Reorg detected'),
  };
  const reasons = {
    PAYLOAD_MISMATCH: t('O payload não corresponde a esta sessão.', 'The payload does not match this session.'),
    OUTPUT_MISMATCH: t('O destino ou o montante não corresponde ao comerciante.', 'The destination or amount does not match the merchant.'),
    TX_NOT_FOUND: t('A transação ainda não aparece na cadeia.', 'The transaction is not on chain yet.'),
    NOT_ACCEPTED: t('A transação ainda não foi aceite.', 'The transaction is not accepted yet.'),
    WATCHER_UNAVAILABLE: t('O watcher está indisponível; vamos tentar novamente.', 'The watcher is unavailable; we will retry.'),
    REORGED: t('O bloco que aceitou o pagamento foi removido por reorg.', 'The accepting block was removed by a reorg.'),
  };

  useEffect(() => {
    let live = true;
    sessionApi('/sessions/' + sessionId).then(value => { if (live) setSession(value); }).catch(error => { if (live) setMessage(error.message); });
    return () => { live = false; };
  }, [sessionId]);

  useEffect(() => {
    if (!session || !['pending', 'submitted', 'accepted'].includes(session.status)) return;
    const timer = setInterval(async () => {
      try {
        const value = await sessionApi('/sessions/' + sessionId);
        setSession(value);
      } catch (error) {
        setMessage(error.message);
      }
    }, 3000);
    return () => clearInterval(timer);
  }, [session?.id, session?.status]);

  useEffect(() => {
    if (session?.status !== 'confirmed' || !window.opener) return;
    try {
      window.opener.postMessage({type: 'kaspacell-pay:confirmed', session}, '*');
    } catch {}
  }, [session?.id, session?.status]);

  async function bind(txid) {
    const value = await sessionApi('/sessions/' + sessionId + '/tx', {method: 'POST', body: JSON.stringify({txid})});
    setSession(value);
  }

  async function pay() {
    if (busy || !session || !wallet) return;
    if (!approved) return setMessage(t('Confirma a revisão antes de pagar.', 'Confirm the review before paying.'));
    setBusy(true); setMessage(t('A pedir confirmação à carteira', 'Asking the wallet for confirmation'));
    try {
      const payload = 'cellcloud-pay:' + session.id;
      const txid = wallet.id === 'kaspire'
        ? await payDirect({wallet, connection, merchantAddress: session.merchantAddress, amountSompi: session.amountSompi, payload})
        : (await connection.current.sendKaspa({toAddress: session.merchantAddress, sompi: session.amountSompi, payload, approved: true})).txid;
      await bind(txid);
      setMessage(t('TxID entregue ao watcher.', 'TxID delivered to the watcher.'));
    } catch (error) {
      setMessage(error.message);
    } finally { setBusy(false); }
  }

  async function manual(event) {
    event.preventDefault();
    const txid = manualTxid.trim().toLowerCase();
    if (!/^[a-f0-9]{64}$/.test(txid)) return setMessage(t('O TxID tem de ter 64 caracteres hexadecimais.', 'The TxID must be 64 hexadecimal characters.'));
    setBusy(true);
    try {
      await bind(txid);
      setMessage(t('TxID entregue ao watcher.', 'TxID delivered to the watcher.'));
    } catch (error) {
      setMessage(reasons[error.message] || error.message);
    } finally { setBusy(false); }
  }

  if (!session) return <div className="operations"><section className="surface"><p role="status">{message || t('A carregar o checkout', 'Loading checkout')}</p></section></div>;
  const walletReady = wallet?.network === 'testnet-10';
  const canPay = wallet && walletReady && approved && !busy && ['pending', 'submitted'].includes(session.status);

  return <div className="workspace-layout">
    <div className="deploy-workspace-grid">
      <div className="deploy-file-column">
        <section className="surface workspace-panel pay-product">
          <div className="workspace-title"><span className="node-setup-symbol"><span aria-hidden="true">?</span></span><h2>{session.description}</h2></div>
          <p>{session.reference ? t('Referência', 'Reference') + ': ' + session.reference : ''}</p>
          <div className="pay-product-row"><strong>{session.amountTkas}</strong><span>{t('Pagamento direto', 'Direct payment')}</span></div>
          <dl className="pay-facts">
            <div><dt>{t('Comerciante', 'Merchant')}</dt><dd title={session.merchantAddress}>{short(session.merchantAddress, 18, 10)}</dd></div>
            <div><dt>{t('Loja', 'Store')}</dt><dd>{session.merchantName}</dd></div>
            <div><dt>{t('Rede', 'Network')}</dt><dd>Testnet-10</dd></div>
            <div><dt>{t('Expira', 'Expires')}</dt><dd>{new Date(session.expiresAt).toLocaleTimeString()}</dd></div>
          </dl>
        </section>

        <section className="surface workspace-panel">
          <div className="workspace-title"><span className="node-setup-symbol"><span aria-hidden="true">?</span></span><h2>{t('Carteira', 'Wallet')}</h2></div>
          {wallet ? <>
            <p><strong>{wallet.name} · {wallet.network}</strong></p>
            <code className="pay-code">{wallet.address}</code>
            {!walletReady && <p role="alert" className="operation-error">{t('Muda a carteira para Testnet-10.', 'Switch the wallet to Testnet-10.')}</p>}
            <div className="publication-actions"><button type="button" onClick={() => connection.current?.clear()}>{t('Desligar carteira', 'Disconnect wallet')}</button></div>
          </> : <>
            <p>{t('Liga uma carteira de teste para pagar diretamente ao comerciante.', 'Connect a test wallet to pay the merchant directly.')}</p>
            <WalletAction>{t('Ligar carteira', 'Connect wallet')}</WalletAction>
          </>}
        </section>

        <section className="surface workspace-panel">
          <div className="workspace-title"><span className="node-setup-symbol"><span aria-hidden="true">?</span></span><h2>{t('Pagamento', 'Payment')}</h2></div>
          <label className="wallet-confirm"><input type="checkbox" checked={approved} disabled={busy || !['pending', 'submitted'].includes(session.status)} onChange={event => setApproved(event.target.checked)}/>{t('Revejo o destinatário, o montante e a referência. A carteira vai pedir confirmação.', 'I reviewed the recipient, amount and reference. The wallet will ask for confirmation.')}</label>
          <button className="primary" type="button" disabled={!canPay} onClick={pay}>{busy ? t('A processar', 'Processing') : t('Pagar com a carteira', 'Pay with wallet')}</button>
          {!wallet && <p className="muted">{t('Liga a carteira para continuar.', 'Connect the wallet to continue.')}</p>}
        </section>
      </div>

      <div className="deploy-review-column">
        <section className="surface workspace-panel">
          <div className="workspace-title"><span className="node-setup-symbol"><span aria-hidden="true">?</span></span><h2>{t('Estado', 'Status')}</h2></div>
          <p className="pay-status"><strong>{labels[session.status] || session.status}</strong>{session.watcher && <span>Watcher: {session.watcher.toUpperCase()}</span>}</p>
          <dl className="pay-facts">
            <div><dt>TxID</dt><dd>{session.txid || ''}</dd></div>
            <div><dt>{t('Confirmações', 'Confirmations')}</dt><dd>{session.confirmations || 0}</dd></div>
            <div><dt>{t('Pago', 'Paid')}</dt><dd>{session.paidSompi ? sompiText(session.paidSompi) : ''}</dd></div>
          </dl>
          {session.status === 'confirmed' && <p>{t('Pagamento confirmado. O comerciante já pode confirmar a encomenda.', 'Payment confirmed. The merchant can now confirm the order.')}</p>}
          {session.status === 'invalid' && <p role="alert" className="operation-error">{reasons[session.reason] || t('Pagamento inválido.', 'Invalid payment.')}</p>}
          {session.status === 'expired' && <p role="alert">{t('Esta sessão expirou. Pede ao comerciante uma nova.', 'This session expired. Ask the merchant for a new one.')}</p>}
          {session.deliveryUrl && <a className="app-link" href={session.deliveryUrl}>{t('Continuar', 'Continue')} ?</a>}
          <details className="pay-manual"><summary>{t('Já paguei noutra carteira', 'Already paid from another wallet')}</summary><form onSubmit={manual}><label>TxID<input value={manualTxid} maxLength={64} pattern="[a-fA-F0-9]{64}" onChange={event => setManualTxid(event.target.value)} placeholder="64 hex" autoComplete="off" spellCheck={false}/></label><button type="submit" disabled={busy}>{t('Verificar TxID', 'Check TxID')}</button></form></details>
          {message && <p role="status" className="operation-error">{message}</p>}
        </section>
      </div>
    </div>
  </div>;
}
