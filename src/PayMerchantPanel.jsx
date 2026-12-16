import {useContext, useEffect, useState} from 'react';
import {uiReact as React, LanguageContext} from './ui-language.jsx';
import {WalletAction} from './WalletAction.jsx';
import {PayIntegratePanel} from './PayIntegratePanel.jsx';

const TOKEN_KEY = 'cellcloud-pay-merchant-token';

function sompiText(value) {
  const n = BigInt(String(value || '0'));
  const whole = n / 100000000n;
  const fraction = (n % 100000000n).toString().padStart(8, '0').replace(/0+$/, '');
  return whole + (fraction ? '.' + fraction : '') + ' tKAS';
}

function tkasToSompi(value) {
  const text = String(value || '').trim().replace(',', '.');
  if (!/^\d+(?:\.\d{0,8})?$/.test(text)) throw Error('INVALID_AMOUNT');
  const [whole, fraction = ''] = text.split('.');
  return (BigInt(whole || '0') * 100000000n + BigInt((fraction + '00000000').slice(0, 8))).toString();
}

function short(value, head = 12, tail = 8) {
  const text = String(value || '');
  return text.length > head + tail + 1 ? text.slice(0, head) + '…' + text.slice(-tail) : text;
}

function readToken() {
  try { return localStorage.getItem(TOKEN_KEY) || ''; } catch { return ''; }
}

function saveToken(value) {
  try { value ? localStorage.setItem(TOKEN_KEY, value) : localStorage.removeItem(TOKEN_KEY); } catch {}
}

async function merchantApi(path, {token = '', method = 'GET', body} = {}) {
  const response = await fetch('/api/pay' + path, {
    method,
    headers: {
      ...(body ? {'Content-Type': 'application/json'} : {}),
      ...(token ? {Authorization: 'Bearer ' + token} : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const value = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = Error(value.error || 'REQUEST_FAILED');
    error.status = response.status;
    throw error;
  }
  return value;
}

async function copyText(value) {
  if (navigator.clipboard?.writeText) return navigator.clipboard.writeText(value);
  const area = document.createElement('textarea');
  area.value = value;
  document.body.appendChild(area);
  area.select();
  document.execCommand('copy');
  area.remove();
}

const STATUS = {
  pending: ['À espera de pagamento', 'Waiting for payment'],
  submitted: ['Transação enviada', 'Transaction submitted'],
  accepted: ['Aceite na cadeia', 'Accepted on chain'],
  confirmed: ['Confirmado', 'Confirmed'],
  invalid: ['Inválido', 'Invalid'],
  expired: ['Expirado', 'Expired'],
  reorged: ['Reorg detetada', 'Reorg detected'],
};

export function PayMerchantPanel({wallet, connection}) {
  const language = useContext(LanguageContext);
  const t = (pt, en) => language === 'en' ? en : pt;
  const [token, setToken] = useState(readToken);
  const [merchant, setMerchant] = useState(null);
  const [sessions, setSessions] = useState([]);
  const [name, setName] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [webhookSecret, setWebhookSecret] = useState('');
  const [created, setCreated] = useState(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [copied, setCopied] = useState('');
  const [view, setView] = useState('overview');
  const [form, setForm] = useState({
    amount: '1.00',
    reference: '',
    description: '',
    deliveryType: 'text',
    deliveryValue: '',
    webhookUrl: '',
  });

  const walletReady = wallet?.network === 'testnet-10';
  const canSign = Boolean(walletReady && wallet?.messageSigningSupported);
  const merchantLink = created ? location.origin + '/checkout/' + created.id : '';

  useEffect(() => {
    if (!token) return;
    let live = true;
    merchantApi('/merchant/me', {token})
      .then(value => {
        if (!live) return;
        setMerchant(value.merchant);
        setName(value.merchant.name || '');
        return merchantApi('/merchant/sessions', {token}).then(result => {
          if (live) setSessions(result.sessions || []);
        });
      })
      .catch(error => {
        if (!live) return;
        if (error.status !== 401) return;
        saveToken('');
        setToken('');
        setMerchant(null);
      });
    return () => { live = false; };
  }, [token]);

  function forgetSession() {
    saveToken('');
    setToken('');
    setMerchant(null);
    setSessions([]);
    setApiKey('');
    setWebhookSecret('');
    setCreated(null);
    setMessage('');
  }

  async function login() {
    if (busy) return;
    if (!wallet) return setMessage(t('Liga primeiro a carteira que vai receber os pagamentos.', 'First connect the wallet that will receive payments.'));
    if (!walletReady) return setMessage(t('Muda a carteira para Testnet-10.', 'Switch the wallet to Testnet-10.'));
    if (!canSign) return setMessage(t('Esta carteira não assina mensagens. Usa KasWare, Kastle ou Kaspire.', 'This wallet cannot sign messages. Use KasWare, Kastle or Kaspire.'));
    setBusy(true); setMessage('');
    try {
      const challenge = await merchantApi('/merchant/challenge', {
        method: 'POST',
        body: {address: wallet.address, publicKey: wallet.publicKey},
      });
      const signature = await connection.current.signTextMessage(challenge.message);
      const result = await merchantApi('/merchant/login', {
        method: 'POST',
        body: {
          challengeId: challenge.challengeId,
          address: wallet.address,
          publicKey: wallet.publicKey,
          signature,
        },
      });
      saveToken(result.token);
      setToken(result.token);
      setMerchant(result.merchant);
      setName(result.merchant.name || '');
      setCreated(null);
      const list = await merchantApi('/merchant/sessions', {token: result.token});
      setSessions(list.sessions || []);
      setMessage(t('Sessão iniciada. Assinaste uma mensagem, não fizeste nenhum pagamento.', 'Signed in. You signed a message, no payment was made.'));
    } catch (error) {
      setMessage(error.code === 4001 || /reject|cancel|recus/i.test(error.message)
        ? t('Assinatura cancelada na carteira. Nada foi alterado.', 'Signature cancelled in the wallet. Nothing changed.')
        : error.message);
    } finally {
      setBusy(false);
    }
  }

  async function saveName(event) {
    event.preventDefault();
    if (busy || !token) return;
    setBusy(true); setMessage('');
    try {
      const result = await merchantApi('/merchant/me', {token, method: 'PATCH', body: {name}});
      setMerchant(result.merchant);
      setName(result.merchant.name);
      setMessage(t('Nome do comerciante guardado.', 'Merchant name saved.'));
    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusy(false);
    }
  }

  async function rotateKey() {    if (busy || !token) return;
    if (apiKey && !window.confirm(t('Gerar outra chave invalida a anterior. Continuar?', 'Generating another key invalidates the previous one. Continue?'))) return;
    setBusy(true); setMessage('');
    try {
      const result = await merchantApi('/merchant/api-key', {token, method: 'POST'});
      setApiKey(result.apiKey);
      setMerchant(previous => previous ? {...previous, apiKeyHint: result.hint} : previous);
      setMessage(t('Chave criada. Copia-a agora: não volta a ser mostrada.', 'Key created. Copy it now: it will not be shown again.'));
    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusy(false);
    }
  }

  async function showWebhookSecret() {
    if (busy || !token) return;
    setBusy(true); setMessage('');
    try {
      const result = await merchantApi('/merchant/webhook-secret', {token});
      setWebhookSecret(result.secret);
    } catch (error) {
      setMessage(error.message === 'PAY_WEBHOOK_NOT_CONFIGURED' ? t('O webhook ainda não está configurado no servidor.', 'Webhooks are not configured on the server yet.') : error.message);
    } finally {
      setBusy(false);
    }
  }

  async function createLink(event) {
    event.preventDefault();
    if (busy || !token) return;
    setBusy(true); setMessage(''); setCreated(null);
    try {
      const value = await merchantApi('/merchant/sessions', {
        token,
        method: 'POST',
        body: {
          amountSompi: tkasToSompi(form.amount),
          reference: form.reference,
          description: form.description,
          delivery: {type: form.deliveryType, value: form.deliveryValue},
          webhookUrl: form.webhookUrl,
          expiresIn: 1800,
        },
      });
      setCreated(value);
      setSessions(previous => [value, ...previous.filter(item => item.id !== value.id)]);
      setForm(previous => ({...previous, reference: '', description: '', deliveryValue: '', webhookUrl: ''}));
      setMessage(t('Link de pagamento criado. Já pode ser partilhado.', 'Payment link created. It can be shared now.'));
    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusy(false);
    }
  }

  async function copy(label, value) {
    try {
      await copyText(value);
      setCopied(label);
      setTimeout(() => setCopied(''), 1800);
    } catch {
      setMessage(value);
    }
  }

  function field(key, value) {
    setForm(previous => ({...previous, [key]: value}));
  }

  const header = <section className="surface workspace-panel">
    <div className="workspace-title"><span className="node-setup-symbol"><span aria-hidden="true">₭</span></span><h2>{t('Recebe pagamentos diretos', 'Receive direct payments')}</h2></div>
    <p>{t('A KaspaCell não guarda os teus fundos nem cobra comissão. O comprador paga diretamente para a tua carteira; nós verificamos a transação e entregamos o produto digital.', 'KaspaCell does not hold your funds or take a commission. The buyer pays your wallet directly; we verify the transaction and deliver the digital product.')}</p>
    <ol className="pay-steps">
      <li>{t('Liga a carteira que recebe os pagamentos.', 'Connect the wallet that receives payments.')}</li>
      <li>{t('Assina uma mensagem para provar que a carteira é tua. É grátis e não move fundos.', 'Sign a message to prove the wallet is yours. It is free and moves no funds.')}</li>
      <li>{t('Cria um link de pagamento ou usa a API na tua loja.', 'Create a payment link or use the API in your store.')}</li>
      <li>{t('O comprador paga; a KaspaCell confirma e liberta a entrega.', 'The buyer pays; KaspaCell confirms and releases the delivery.')}</li>
    </ol>
    <p className="muted"><a className="app-link" href="https://github.com/bananaishere/kaspacellcloud/blob/main/docs/PAY_API.md" target="_blank" rel="noopener noreferrer">{t('Guia da API e webhooks', 'API and webhooks guide')} ↗</a></p>
  </section>;

  const modes = <section className="surface workspace-panel">
    <div className="workspace-title"><span className="node-setup-symbol"><span aria-hidden="true">⇄</span></span><h2>{t('Duas formas de usar', 'Two ways to use it')}</h2></div>
    <div className="pay-control-grid">
      <div className="pay-control recommended">
        <h3>{t('Loja online ou app · recomendado', 'Online store or app · recommended')}</h3>
        <p>{t('Integras a API uma vez. Em cada compra, o servidor da tua loja cria uma sessão automaticamente. Não precisas de voltar ao painel.', 'Integrate the API once. On every purchase, your store server creates a session automatically. You do not need to come back to the panel.')}</p>
        <ul>
          <li>{t('A chave de API fica no servidor da loja.', 'The API key stays on the store server.')}</li>
          <li>{t('O webhook confirma a encomenda.', 'The webhook confirms the order.')}</li>
          <li>{t('O comprador paga diretamente à tua carteira.', 'The buyer pays your wallet directly.')}</li>
        </ul>
      </div>
      <div className="pay-control">
        <h3>{t('Venda pontual · link manual', 'One-off sale · manual link')}</h3>
        <p>{t('Para WhatsApp, email, uma feira ou uma venda única. Criar um link aqui não é o fluxo normal de uma loja com muitos pedidos.', 'For WhatsApp, email, a fair or a one-off sale. Creating a link here is not the normal flow for a store with many orders.')}</p>
        <ul>
          <li>{t('Crias um link e envias ao comprador.', 'Create a link and send it to the buyer.')}</li>
          <li>{t('O link expira ao fim de 30 minutos.', 'The link expires after 30 minutes.')}</li>
          <li>{t('A entrega é libertada depois da confirmação.', 'Delivery is released after confirmation.')}</li>
        </ul>
      </div>
    </div>
    <p className="pay-note">{t('Se tens uma loja com muitos pedidos, usa a API. O painel serve para configurar, testar e acompanhar pagamentos — não para criar um link por cada cliente.', 'If you have a store with many orders, use the API. The panel is for setup, testing and monitoring payments — not for creating a link for every customer.')}</p>
  </section>;

  const control = <section className="surface workspace-panel">
    <div className="workspace-title"><span className="node-setup-symbol"><span aria-hidden="true">◉</span></span><h2>{t('Controlo e privacidade', 'Control and privacy')}</h2></div>
    <div className="pay-control-grid">
      <div className="pay-control">
        <h3>{t('Tu controlas', 'You control')}</h3>
        <ul>
          <li>{t('O preço, a descrição e a referência.', 'The price, description and reference.')}</li>
          <li>{t('A carteira que recebe os pagamentos.', 'The wallet that receives payments.')}</li>
          <li>{t('A entrega e os reembolsos.', 'Delivery and refunds.')}</li>
          <li>{t('A chave de API e o segredo do webhook.', 'The API key and webhook secret.')}</li>
        </ul>
      </div>
      <div className="pay-control">
        <h3>{t('A KaspaCell não controla', 'KaspaCell does not control')}</h3>
        <ul>
          <li>{t('Os teus fundos ou a tua carteira.', 'Your funds or your wallet.')}</li>
          <li>{t('As chaves privadas ou a seed.', 'Private keys or seed.')}</li>
          <li>{t('Reembolsos ou estornos.', 'Refunds or reversals.')}</li>
          <li>{t('A rede Kaspa ou a blockchain.', 'The Kaspa network or the blockchain.')}</li>
        </ul>
      </div>
    </div>
    <p className="pay-note">{t('O comprador não cria conta nem dá email. A KaspaCell guarda os dados da sessão: valor, referência, descrição, entrega e TxID. A transação é pública na blockchain. Evita dados pessoais na descrição ou na entrega; para conteúdo privado, usa link ou redirect para a tua própria página.', 'The buyer creates no account and gives no email. KaspaCell stores the session data: amount, reference, description, delivery and TxID. The transaction is public on the blockchain. Avoid personal data in the description or delivery; for private content, use a link or redirect to your own page.')}</p>
  </section>;

  const faq = <section className="surface workspace-panel">
    <div className="workspace-title"><span className="node-setup-symbol"><span aria-hidden="true">?</span></span><h2>{t('Perguntas frequentes', 'Frequently asked questions')}</h2></div>
    <div className="pay-faq">
      <details><summary>{t('A KaspaCell guarda o meu dinheiro?', 'Does KaspaCell hold my money?')}</summary><p>{t('Não. O comprador paga diretamente para a tua carteira. A KaspaCell só verifica a transação e liberta a entrega.', 'No. The buyer pays your wallet directly. KaspaCell only verifies the transaction and releases the delivery.')}</p></details>
      <details><summary>{t('Preciso de criar uma loja na KaspaCell?', 'Do I need to create a store on KaspaCell?')}</summary><p>{t('Não. Podes usar um link, o botão pay.js ou a API diretamente na tua loja. O catálogo da KaspaCell é opcional.', 'No. You can use a link, the pay.js button or the API directly in your store. The KaspaCell catalog is optional.')}</p></details>
      <details><summary>{t('O comprador precisa de conta?', 'Does the buyer need an account?')}</summary><p>{t('Não. Liga uma carteira Kaspa, revê o valor e paga. Não pedimos email, nome ou dados de cartão.', 'No. Connect a Kaspa wallet, review the amount and pay. We do not ask for email, name or card details.')}</p></details>
      <details><summary>{t('Como sei que o pagamento foi confirmado?', 'How do I know the payment was confirmed?')}</summary><p>{t('No painel, no webhook da tua loja e no evento do botão. O webhook é a confirmação fiável para o servidor.', 'In the panel, in your store webhook and in the button event. The webhook is the reliable server-side confirmation.')}</p></details>
      <details><summary>{t('Posso fazer reembolsos?', 'Can I issue refunds?')}</summary><p>{t('Sim, mas tens de enviar o reembolso da tua carteira. A KaspaCell não move fundos e não pode estornar pagamentos.', 'Yes, but you must send the refund from your wallet. KaspaCell does not move funds and cannot reverse payments.')}</p></details>
      <details><summary>{t('Quanto custa?', 'How much does it cost?')}</summary><p>{t('A KaspaCell não cobra comissão neste piloto. O comprador paga a taxa de rede da transação Kaspa.', 'KaspaCell charges no commission in this pilot. The buyer pays the Kaspa network fee.')}</p></details>
      <details><summary>{t('Que dados ficam guardados?', 'What data is stored?')}</summary><p>{t('O valor, a referência, a descrição, a entrega e o TxID da sessão. A transação é pública na blockchain. Evita dados pessoais na descrição ou na entrega.', 'The amount, reference, description, delivery and session TxID. The transaction is public on the blockchain. Avoid personal data in the description or delivery.')}</p></details>
      <details><summary>{t('Isto já funciona em mainnet?', 'Does this work on mainnet?')}</summary><p>{t('Ainda não. Este piloto é só Testnet-10. Mainnet exige auditoria, revisão legal e revisão de custódia.', 'Not yet. This pilot is Testnet-10 only. Mainnet requires audit, legal review and custody review.')}</p></details>
    </div>
  </section>;

  if (!merchant) {
    return <div className="workspace-layout">
      <div className="deploy-workspace-grid">
        <div className="deploy-file-column">
          {header}
          {modes}
          <section className="surface workspace-panel">
            <div className="workspace-title"><span className="node-setup-symbol"><span aria-hidden="true">◈</span></span><h2>{t('Entrar como comerciante', 'Merchant sign in')}</h2></div>
            {wallet ? <>
              <p><strong>{wallet.name} · {wallet.network}</strong></p>
              <code className="pay-code">{wallet.address}</code>
              {!walletReady && <p role="alert" className="operation-error">{t('Muda a carteira para Testnet-10.', 'Switch the wallet to Testnet-10.')}</p>}
              {walletReady && !canSign && <p role="alert" className="operation-error">{t('Esta carteira não assina mensagens. Usa KasWare, Kastle ou Kaspire.', 'This wallet cannot sign messages. Use KasWare, Kastle or Kaspire.')}</p>}
              <div className="publication-actions">
                <button className="primary" type="button" disabled={busy || !canSign} onClick={login}>{busy ? t('A pedir assinatura…', 'Asking for signature…') : t('Entrar e assinar', 'Sign in and sign')}</button>
                <button type="button" onClick={() => connection.current?.clear()}>{t('Desligar carteira', 'Disconnect wallet')}</button>
              </div>
            </> : <>
              <p>{t('Liga a carteira de teste que vai receber os pagamentos.', 'Connect the test wallet that will receive payments.')}</p>
              <WalletAction>{t('Ligar carteira', 'Connect wallet')}</WalletAction>
            </>}
            {message && <p role="status" className="operation-error">{message}</p>}
          </section>
        </div>
        <div className="deploy-review-column">
          <section className="surface workspace-panel">
            <h2>{t('Porque é que pedimos uma assinatura?', 'Why do we ask for a signature?')}</h2>
            <p>{t('A assinatura prova que controlas a carteira, sem revelar a chave privada. A KaspaCell nunca pede a seed nem a chave privada.', 'The signature proves you control the wallet without revealing the private key. KaspaCell never asks for your seed or private key.')}</p>
            <p className="muted">{t('A KaspaCell não é uma loja nem um intermediário de pagamentos. É uma camada de checkout e verificação.', 'KaspaCell is not a store or a payment intermediary. It is a checkout and verification layer.')}</p>
          </section>
          {control}
          {faq}
        </div>
      </div>
    </div>;
  }

  return <div className="workspace-layout">
    <div className="pay-tabs">
      <button type="button" className={view === 'overview' ? 'active' : ''} onClick={() => setView('overview')}>{t('Visão geral', 'Overview')}</button>
      <button type="button" className={view === 'integrate' ? 'active' : ''} onClick={() => setView('integrate')}>{t('Integrar', 'Integrate')}</button>
    </div>
    {view === 'integrate' ? <PayIntegratePanel merchant={merchant} token={token} wallet={wallet}/> : <div className="deploy-workspace-grid">
      <div className="deploy-file-column">
        {header}
        {modes}
        {control}
        {faq}

        <section className="surface workspace-panel">
          <div className="workspace-title"><span className="node-setup-symbol"><span aria-hidden="true">◈</span></span><h2>{t('A tua conta', 'Your account')}</h2></div>
          <dl className="pay-facts">
            <div><dt>{t('Carteira que recebe', 'Receiving wallet')}</dt><dd title={merchant.address}>{short(merchant.address, 18, 10)}</dd></div>
            <div><dt>{t('Rede', 'Network')}</dt><dd>Testnet-10</dd></div>
            <div><dt>{t('Comissão KaspaCell', 'KaspaCell commission')}</dt><dd>{t('0% · pagamento direto', '0% · direct payment')}</dd></div>
          </dl>
          <form className="version-form" onSubmit={saveName}>
            <label>{t('Nome público do comerciante', 'Public merchant name')}<input value={name} maxLength={80} onChange={event => setName(event.target.value)} required/></label>
            <button type="submit" disabled={busy}>{t('Guardar nome', 'Save name')}</button>
          </form>
          <div className="publication-actions">
            <button type="button" onClick={forgetSession}>{t('Sair', 'Sign out')}</button>
          </div>
        </section>

        <section className="surface workspace-panel">
          <div className="workspace-title"><span className="node-setup-symbol"><span aria-hidden="true">▤</span></span><h2>{t('Link manual (venda pontual)', 'Manual link (one-off sale)')}</h2></div>
          <p className="muted">{t('Para lojas online, usa a API: cada compra cria a sessão automaticamente. Usa este formulário apenas para vendas pontuais.', 'For online stores, use the API: every purchase creates the session automatically. Use this form only for one-off sales.')}</p>
          <form className="version-form" onSubmit={createLink}>
            <label>{t('O que estás a vender', 'What are you selling')}<input value={form.description} maxLength={200} onChange={event => field('description', event.target.value)} placeholder={t('Ex.: Template CellCloud', 'E.g. CellCloud template')} required/></label>
            <label>{t('Preço em tKAS', 'Price in tKAS')}<input value={form.amount} inputMode="decimal" onChange={event => field('amount', event.target.value)} required/></label>
            <label>{t('Referência (opcional)', 'Reference (optional)')}<input value={form.reference} maxLength={100} onChange={event => field('reference', event.target.value)} placeholder="ORDER-123"/></label>
            <label>{t('Tipo de entrega', 'Delivery type')}<select value={form.deliveryType} onChange={event => field('deliveryType', event.target.value)}><option value="text">{t('Texto', 'Text')}</option><option value="link">{t('Link', 'Link')}</option><option value="redirect">{t('Redirecionar', 'Redirect')}</option></select></label>
            <label>{t('Conteúdo entregue após confirmação', 'Content delivered after confirmation')}<input value={form.deliveryValue} maxLength={4096} onChange={event => field('deliveryValue', event.target.value)} placeholder={form.deliveryType === 'text' ? t('Obrigado pela compra…', 'Thank you for your purchase…') : 'https://…'} required/></label>
            <label>{t('Webhook (opcional)', 'Webhook (optional)')}<input value={form.webhookUrl} onChange={event => field('webhookUrl', event.target.value)} placeholder="https://a-tua-loja.pt/webhook"/></label>
            <button className="primary" type="submit" disabled={busy}>{busy ? t('A criar…', 'Creating…') : t('Criar link de pagamento', 'Create payment link')}</button>
          </form>
          <p className="muted">{t('O link expira em 30 minutos. O comprador paga diretamente para a tua carteira.', 'The link expires in 30 minutes. The buyer pays your wallet directly.')}</p>
        </section>
      </div>

      <div className="deploy-review-column">
        {created && <section className="surface workspace-panel">
          <div className="workspace-title"><span className="node-setup-symbol"><span aria-hidden="true">✓</span></span><h2>{t('Link pronto', 'Link ready')}</h2></div>
          <p>{created.description} · <strong>{created.amountTkas}</strong></p>
          <code className="pay-code">{merchantLink}</code>
          <div className="publication-actions">
            <button className="primary" type="button" onClick={() => copy('link', merchantLink)}>{copied === 'link' ? t('Copiado', 'Copied') : t('Copiar link', 'Copy link')}</button>
            <a className="app-link" href={merchantLink} target="_blank" rel="noopener noreferrer">{t('Abrir checkout', 'Open checkout')} →</a>
            <a className="app-link" href={'/pay-button-demo.html?session=' + created.id} target="_blank" rel="noopener noreferrer">{t('Testar numa página externa', 'Test on an external page')} ↗</a>
          </div>
          <details className="pay-manual"><summary>{t('Mostrar botão para a loja', 'Show store button')}</summary>
            <p className="muted">{t('Cola este código na tua loja. O botão abre o checkout num popup.', 'Paste this code into your store. The button opens the checkout in a popup.')}</p>
            <code className="pay-code">{'<script src="https://kaspacell.cloud/pay.js" defer></script>\n<button data-kaspacell-pay="' + created.id + '">Pagar com Kaspa</button>'}</code>
            <button type="button" onClick={() => copy('button', '<script src="https://kaspacell.cloud/pay.js" defer></script>\n<button data-kaspacell-pay="' + created.id + '">Pagar com Kaspa</button>')}>{copied === 'button' ? t('Copiado', 'Copied') : t('Copiar código', 'Copy code')}</button>
          </details>
        </section>}

        <section className="surface workspace-panel">
          <div className="workspace-title"><span className="node-setup-symbol"><span aria-hidden="true">⚙</span></span><h2>{t('Chave de API', 'API key')}</h2></div>
          <p className="muted">{t('Usa a chave para criar sessões automaticamente a partir da tua loja. A chave é mostrada uma única vez e só dá acesso a este comerciante.', 'Use the key to create sessions automatically from your store. The key is shown only once and only grants access to this merchant.')}</p>
          {merchant.apiKeyHint && !apiKey && <p>{t('Chave ativa: ', 'Active key: ')}<code>••••••{merchant.apiKeyHint}</code></p>}
          {apiKey && <>
            <code className="pay-code">{apiKey}</code>
            <div className="publication-actions"><button type="button" onClick={() => copy('key', apiKey)}>{copied === 'key' ? t('Copiada', 'Copied') : t('Copiar chave', 'Copy key')}</button></div>
          </>}
          <button type="button" disabled={busy} onClick={rotateKey}>{merchant.apiKeyHint || apiKey ? t('Gerar nova chave', 'Generate new key') : t('Criar chave de API', 'Create API key')}</button>
        </section>

        <section className="surface workspace-panel">
          <div className="workspace-title"><span className="node-setup-symbol"><span aria-hidden="true">⌁</span></span><h2>{t('Webhook', 'Webhook')}</h2></div>
          <p className="muted">{t('Quando um pagamento for confirmado, a KaspaCell envia um POST para o URL da sessão. Valida o cabeçalho X-KaspaCell-Signature com este segredo.', 'When a payment is confirmed, KaspaCell POSTs to the session URL. Verify the X-KaspaCell-Signature header with this secret.')}</p>
          {webhookSecret ? <>
            <code className="pay-code">{webhookSecret}</code>
            <div className="publication-actions"><button type="button" onClick={() => copy('webhook', webhookSecret)}>{copied === 'webhook' ? t('Copiado', 'Copied') : t('Copiar segredo', 'Copy secret')}</button></div>
          </> : <button type="button" disabled={busy} onClick={showWebhookSecret}>{t('Mostrar segredo do webhook', 'Show webhook secret')}</button>}
        </section>

        <section className="surface workspace-panel">
          <div className="workspace-title"><span className="node-setup-symbol"><span aria-hidden="true">▦</span></span><h2>{t('Pagamentos recentes', 'Recent payments')}</h2></div>
          {sessions.length === 0 ? <p className="muted">{t('Ainda não criaste links de pagamento.', 'You have not created payment links yet.')}</p> : <div className="pay-merchant-list">{sessions.map(item => <article key={item.id} className="publication-entry">
            <strong>{item.description}</strong>
            <p>{item.amountTkas} · {item.reference || t('sem referência', 'no reference')} · {(STATUS[item.status] || [item.status])[language === 'en' ? 1 : 0]} · {item.confirmations || 0} {t('conf.', 'conf.')}</p>
            {item.txid && <code className="pay-code">{item.txid}</code>}
            <div className="publication-actions">
              <a className="app-link" href={location.origin + '/checkout/' + item.id} target="_blank" rel="noopener noreferrer">{t('Abrir checkout', 'Open checkout')} →</a>
              {item.deliveryUrl && <a className="app-link" href={item.deliveryUrl}>{t('Abrir entrega', 'Open delivery')} →</a>}
            </div>
          </article>)}</div>}
        </section>

        {message && <section className="surface workspace-panel"><p role="status" className="operation-error">{message}</p></section>}
      </div>
    </div>}
  </div>;
}
