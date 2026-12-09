import {useContext,useEffect,useRef,useState} from 'react';
import {uiReact as React,LanguageContext} from './ui-language.jsx';
import {BrowserKaspaClient} from './peer-kaspa.js';
import {WalletAction} from './WalletAction.jsx';

const API = '/pay-api';
const DELIVERY = '/pay-delivery/';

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

export function PayPanel({wallet, connection}) {
  const language = useContext(LanguageContext);
  const t = (pt, en) => language === 'en' ? en : pt;
  const [config, setConfig] = useState(null);
  const [order, setOrder] = useState(null);
  const [orders, setOrders] = useState([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [approved, setApproved] = useState(false);
  const [merchantOpen, setMerchantOpen] = useState(false);
  const [manualTxid, setManualTxid] = useState('');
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
  };

  useEffect(() => {
    let live = true;
    api('/config').then(value => { if (live) setConfig(value); }).catch(error => { if (live) setMessage(error.message); });
    return () => { live = false; rpc.current?.close(); };
  }, []);

  useEffect(() => {
    if (!order || !['pending', 'submitted', 'accepted'].includes(order.status)) return;
    const timer = setInterval(() => refreshOrder(order.id), 3000);
    return () => clearInterval(timer);
  }, [order?.id, order?.status]);

  useEffect(() => {
    if (!merchantOpen) return;
    let live = true;
    const load = async () => {
      try {
        const value = await api('/orders');
        if (live) setOrders(value.orders || []);
      } catch (error) {
        if (live) setMessage(error.message);
      }
    };
    load();
    const timer = setInterval(load, 5000);
    return () => { live = false; clearInterval(timer); };
  }, [merchantOpen]);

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
      const value = await api('/orders', {method: 'POST', body: '{}'});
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
    rpc.current ||= new BrowserKaspaClient();
    const prepared = await rpc.current.call('directPlan', {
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
      || plan.payload !== order.payload) throw Error('PLAN_MISMATCH');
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
    await rpc.current.call('directValidate', {network: 'testnet-10', url: '', args: [plan, expected, signed]});
    const submitted = await rpc.current.call('directSubmit', {network: 'testnet-10', url: '', args: [signed, {approved: true}]});
    const txid = typeof submitted === 'string' ? submitted : submitted?.transactionId || submitted?.id || submitted?.transaction_id;
    if (!/^[a-f0-9]{64}$/.test(String(txid))) throw Error('INVALID_WALLET_TXID');
    return txid;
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

  if (!config) return <div className="operations"><section className="surface"><p role="status">{message || t('A carregar a configuração do comerciante…', 'Loading merchant configuration…')}</p></section></div>;

  const canPay = wallet && ['pending', 'submitted'].includes(order?.status) && approved && !busy;
  const delivery = deliveryPath(order?.deliveryUrl);
  const walletReady = wallet?.network === 'testnet-10';

  return <div className="workspace-layout">
    <div className="deploy-workspace-grid">
      <div className="deploy-file-column">
        <section className="surface workspace-panel pay-product">
          <div className="workspace-title"><span className="node-setup-symbol"><span aria-hidden="true">₭</span></span><h2>{config.productName}</h2></div>
          <p>{config.description}</p>
          <div className="pay-product-row"><strong>{config.priceTkas}</strong><span>{t('Produto digital', 'Digital product')}</span></div>
          <dl className="pay-facts">
            <div><dt>{t('Comerciante', 'Merchant')}</dt><dd title={config.merchantAddress}>{short(config.merchantAddress, 18, 10)}</dd></div>
            <div><dt>{t('Rede', 'Network')}</dt><dd>Testnet-10</dd></div>
            <div><dt>{t('Confirmações', 'Confirmations')}</dt><dd>{config.requiredConfirmations}</dd></div>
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
              <button className="primary" type="button" disabled={!canPay} onClick={pay}>{busy ? t('A processar…', 'Processing…') : t('Pagar com a carteira', 'Pay with wallet')}</button>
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

        <section className="surface workspace-panel">
          <div className="workspace-title"><span className="node-setup-symbol"><span aria-hidden="true">▦</span></span><h2>{t('Comerciante', 'Merchant')}</h2></div>
          <p className="muted">{t('Reconciliação local. A entrega só aparece depois de confirmada.', 'Local reconciliation. Delivery appears only after confirmation.')}</p>
          <button type="button" disabled={busy} onClick={() => setMerchantOpen(value => !value)}>{merchantOpen ? t('Esconder encomendas', 'Hide orders') : t('Ver encomendas', 'View orders')}</button>
          {merchantOpen && <div className="pay-merchant-list">
            {orders.length === 0 ? <p className="muted">{t('Ainda não há encomendas.', 'No orders yet.')}</p> : orders.map(item => <article key={item.id} className="publication-entry">
              <strong>{item.id}</strong>
              <p>{statusText[item.status] || item.status} · {sompiText(item.amountSompi)} · {item.confirmations || 0} {t('conf.', 'conf.')} · {item.watcher ? item.watcher.toUpperCase() : '—'}</p>
              {item.txid && <code className="pay-code">{item.txid}</code>}
              {deliveryPath(item.deliveryUrl) && <a className="app-link" href={deliveryPath(item.deliveryUrl)}>{t('Abrir entrega', 'Open delivery')} →</a>}
            </article>)}
          </div>}
        </section>
      </div>
    </div>
  </div>;
}
