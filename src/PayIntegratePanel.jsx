import {useContext, useState} from 'react';
import {uiReact as React, LanguageContext} from './ui-language.jsx';

const PAY_ORIGIN = 'https://kaspacell.cloud';

async function copyText(value) {
  if (navigator.clipboard?.writeText) return navigator.clipboard.writeText(value);
  const area = document.createElement('textarea');
  area.value = value;
  document.body.appendChild(area);
  area.select();
  document.execCommand('copy');
  area.remove();
}

let widgetScriptPromise = null;

function loadWidgetScript() {
  if (window.KaspaCellPay) return Promise.resolve();
  if (widgetScriptPromise) return widgetScriptPromise;
  widgetScriptPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = '/pay.js';
    script.async = true;
    script.addEventListener('load', () => resolve(), {once: true});
    script.addEventListener('error', () => reject(Error('PAY_SCRIPT_FAILED')), {once: true});
    document.head.appendChild(script);
  });
  return widgetScriptPromise;
}

const DEFAULT_THEME = {
  store: '',
  logo: '',
  accent: '#6fc7ba',
  bg: '#171919',
  surface: '#202323',
  surface2: '#282d2c',
  line: '#343b39',
  ink: '#edeee8',
  muted: '#9baba8',
  radius: '12',
  font: 'Chakra Petch',
};

export function PayIntegratePanel({merchant, token, wallet}) {
  const language = useContext(LanguageContext);
  const t = (pt, en) => language === 'en' ? en : pt;
  const [theme, setTheme] = useState(() => ({
    ...DEFAULT_THEME,
    store: merchant?.name || '',
  }));
  const [codeTab, setCodeTab] = useState('widget');
  const [testAddress, setTestAddress] = useState(wallet?.address || merchant?.address || '');
  const [testSession, setTestSession] = useState(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [copied, setCopied] = useState('');

  function field(key, value) {
    setTheme(previous => ({...previous, [key]: value}));
  }

  async function copy(label, value) {
    try {
      await copyText(value);
      setCopied(label);
      setTimeout(() => setCopied(''), 1800);
    } catch {
      setError(value);
    }
  }

  const themeForUrl = {
    ...theme,
    font: theme.font + ', sans-serif',
    simple: '1',
  };

  const widgetCode = `<!-- 1. Cria a sessão no servidor da tua loja com POST /api/pay/sessions -->
<!-- 2. Coloca este botão na página com o ID da sessão -->
<script src="${PAY_ORIGIN}/pay.js" defer></script>
<button
  type="button"
  data-kaspacell-pay="pay_..."
  data-kaspacell-theme='${JSON.stringify(themeForUrl).replace(/'/g, '&#39;')}'
  class="o-teu-botao"
>
  Pagar com Kaspa
</button>`;

  const sdkCode = `<script src="${PAY_ORIGIN}/pay-sdk.js"></script>
<script>
  // A loja desenha o seu próprio modal; o SDK trata da carteira e do pagamento.
  async function pagar(sessionId) {
    const account = await CellPay.connect('kasware'); // ou 'kastle' / 'kaspire'
    const result = await CellPay.pay(sessionId);
    CellPay.watch(sessionId, session => {
      if (session.status === 'confirmed') {
        // libertar o produto / atualizar a interface
      }
    });
  }
</script>`;

  const apiCode = `// Servidor da loja (Node / Vercel). Nunca no browser.
const session = await fetch('${PAY_ORIGIN}/api/pay/sessions', {
  method: 'POST',
  headers: {
    Authorization: \`Bearer \${process.env.KASPACELL_PAY_API_KEY}\`,
    'Content-Type': 'application/json',
  },
  body: JSON.stringify({
    merchantAddress: process.env.KASPA_RECEIVE_ADDRESS,
    reference: 'ORDER-1042',
    description: 'Carrinho Banana Arcade',
    items: [
      { name: 'Neon Racer', quantity: 1, unitAmountSompi: '100000000' },
      { name: 'Supporter Pass', quantity: 2, unitAmountSompi: '50000000' },
    ],
    // o total é calculado pela API a partir dos itens
    delivery: { type: 'redirect', value: 'https://a-tua-loja.pt/obrigado' },
    webhookUrl: 'https://a-tua-loja.pt/api/kaspacell-webhook',
    expiresIn: 900,
  }),
}).then(r => r.json());

// O browser abre ${PAY_ORIGIN}/checkout/\${session.id}`;

  const webhookCode = `// Verificação no servidor da loja
import {createHmac, timingSafeEqual} from 'node:crypto';

const expected = 'sha256=' + createHmac('sha256', process.env.KASPACELL_WEBHOOK_SECRET)
  .update(rawBody)
  .digest('hex');
const received = Buffer.from(request.headers['x-kaspacell-signature'] || '');
const valid = received.length === Buffer.byteLength(expected)
  && timingSafeEqual(Buffer.from(expected), received);`;

  const snippets = {
    widget: widgetCode,
    sdk: sdkCode,
    api: apiCode,
    webhook: webhookCode,
  };

  async function createTestSession() {
    if (busy) return;
    const address = testAddress.trim().toLowerCase();
    if (!/^kaspatest:[a-z0-9]{40,}$/i.test(address)) {
      return setError(t('O endereço de teste tem de ser um endereço Testnet-10 (kaspatest:…).', 'The test address must be a Testnet-10 address (kaspatest:…).'));
    }
    setBusy(true); setError(''); setMessage(''); setTestSession(null);
    try {
      const response = await fetch('/api/pay/merchant/sessions', {
        method: 'POST',
        headers: {Authorization: 'Bearer ' + token, 'Content-Type': 'application/json'},
        body: JSON.stringify({
          merchantAddress: address,
          amountSompi: '100000000',
          reference: 'TEST-' + Date.now(),
          description: 'Teste cellPay',
          delivery: {type: 'text', value: 'Obrigado pelo teste cellPay!'},
          expiresIn: 900,
        }),
      });
      const value = await response.json().catch(() => ({}));
      if (!response.ok) throw Error(value.error || 'TEST_SESSION_FAILED');
      setTestSession(value);
      setMessage(t('Sessão de teste criada. Abre o widget pronto para testar.', 'Test session created. Open the ready widget to try it.'));
    } catch (failure) {
      setError(failure.message || String(failure));
    } finally {
      setBusy(false);
    }
  }

  async function openTestWidget() {
    if (!testSession) return;
    try {
      await loadWidgetScript();
      if (window.KaspaCellPay?.openWidget) {
        window.KaspaCellPay.openWidget(testSession.id, themeForUrl);
      } else {
        window.open(PAY_ORIGIN + '/checkout/' + testSession.id + '?embed=1&compact=1', '_blank', 'noopener');
      }
    } catch (failure) {
      setError(failure.message || String(failure));
    }
  }

  const preview = <div
    className="integrate-preview"
    style={{
      background: theme.bg,
      borderColor: theme.line,
      borderRadius: theme.radius + 'px',
      color: theme.ink,
      fontFamily: theme.font + ', system-ui, sans-serif',
    }}
  >
    <div className="integrate-preview-head">
      {theme.logo ? <img src={theme.logo} alt=""/> : <span style={{background: theme.surface2, color: theme.accent}}>{(theme.store || 'L').slice(0, 1).toUpperCase()}</span>}
      <div>
        <strong>{theme.store || t('A tua loja', 'Your store')}</strong>
        <small>Pagamento Testnet-10</small>
      </div>
    </div>
    <div className="integrate-preview-item">
      <div><strong>Produto de exemplo</strong><small>1 × 1 tKAS</small></div>
      <strong>1 tKAS</strong>
    </div>
    <div className="integrate-preview-total">
      <span>Total</span>
      <strong style={{color: theme.accent}}>1 tKAS</strong>
    </div>
    <button type="button" className="integrate-preview-button" style={{background: theme.accent, color: '#041016', borderRadius: theme.radius + 'px'}}>
      Pagar 1 tKAS
    </button>
    <small className="integrate-preview-note" style={{color: theme.muted}}>
      Pagamento direto para {theme.store || t('a loja', 'the store')}. Sem custódia.
    </small>
  </div>;

  return <div className="integrate-layout">
    <section className="surface workspace-panel">
      <div className="workspace-title"><span className="node-setup-symbol"><span aria-hidden="true">⌁</span></span><h2>{t('Integrar na tua loja', 'Integrate in your store')}</h2></div>
      <p className="muted">{t('A KaspaCell fornece o botão/SDK e a verificação. O design, o endereço de recebimento e o código ficam do teu lado.', 'KaspaCell provides the button/SDK and verification. The design, receiving address and code stay on your side.')}</p>

      <div className="integrate-note">
        <strong>{t('O endereço fica no servidor da tua loja.', 'The address stays on your store server.')}</strong>
        {' '}{t('Não o coloques no HTML do botão nem no KaspaCell. A KaspaCell recebe-o apenas na sessão para verificar o pagamento. Nunca guarda a chave privada nem tem acesso à carteira.', 'Do not put it in the button HTML or in KaspaCell. KaspaCell receives it only in the session to verify the payment. It never stores the private key or has access to the wallet.')}
        <pre className="integrate-code" style={{marginTop: 10}}>{'# .env do servidor da loja\nKASPA_RECEIVE_ADDRESS=kaspatest:...'}</pre>
      </div>

      <div className="integrate-grid">
        <div>
          <h3>{t('Tema da loja', 'Store theme')}</h3>
          <div className="version-form">
            <label>{t('Nome da loja', 'Store name')}<input value={theme.store} maxLength={80} onChange={event => field('store', event.target.value)}/></label>
            <label>{t('URL do logo (opcional)', 'Logo URL (optional)')}<input value={theme.logo} onChange={event => field('logo', event.target.value)} placeholder="https://a-tua-loja.pt/logo.png"/></label>
            <div className="integrate-field-grid">
              <label>{t('Cor principal', 'Accent')}<span className="integrate-color"><input type="color" value={theme.accent} onChange={event => field('accent', event.target.value)}/><input value={theme.accent} onChange={event => field('accent', event.target.value)}/></span></label>
              <label>{t('Fundo', 'Background')}<span className="integrate-color"><input type="color" value={theme.bg} onChange={event => field('bg', event.target.value)}/><input value={theme.bg} onChange={event => field('bg', event.target.value)}/></span></label>
              <label>{t('Superfície', 'Surface')}<span className="integrate-color"><input type="color" value={theme.surface} onChange={event => field('surface', event.target.value)}/><input value={theme.surface} onChange={event => field('surface', event.target.value)}/></span></label>
              <label>{t('Texto', 'Text')}<span className="integrate-color"><input type="color" value={theme.ink} onChange={event => field('ink', event.target.value)}/><input value={theme.ink} onChange={event => field('ink', event.target.value)}/></span></label>
              <label>{t('Texto secundário', 'Muted text')}<span className="integrate-color"><input type="color" value={theme.muted} onChange={event => field('muted', event.target.value)}/><input value={theme.muted} onChange={event => field('muted', event.target.value)}/></span></label>
              <label>{t('Linhas', 'Lines')}<span className="integrate-color"><input type="color" value={theme.line} onChange={event => field('line', event.target.value)}/><input value={theme.line} onChange={event => field('line', event.target.value)}/></span></label>
            </div>
            <div className="integrate-field-grid">
              <label>{t('Letra', 'Font')}<select value={theme.font} onChange={event => field('font', event.target.value)}><option>Chakra Petch</option><option>Orbitron</option><option>Plus Jakarta Sans</option><option>system-ui</option></select></label>
              <label>{t('Cantos (px)', 'Radius (px)')}<input value={theme.radius} inputMode="numeric" onChange={event => field('radius', event.target.value.replace(/\D/g, '').slice(0, 2) || '0')}/></label>
            </div>
          </div>
        </div>

        <div>
          <h3>{t('Preview do widget', 'Widget preview')}</h3>
          {preview}
        </div>
      </div>
    </section>

    <div className="integrate-grid">
      <section className="surface workspace-panel">
        <div className="workspace-title"><span className="node-setup-symbol"><span aria-hidden="true">▤</span></span><h2>{t('Código para colar', 'Code to paste')}</h2></div>
        <div className="integrate-tabs">
          {[['widget', t('Botão pronto', 'Ready button')], ['sdk', 'SDK headless'], ['api', 'API'], ['webhook', 'Webhook']].map(([key, label]) =>
            <button key={key} type="button" className={codeTab === key ? 'active' : ''} onClick={() => setCodeTab(key)}>{label}</button>
          )}
        </div>
        <p className="muted">{codeTab === 'widget'
          ? t('O botão é teu: usa o teu CSS. O widget abre na mesma página com o tema acima.', 'The button is yours: use your CSS. The widget opens in the same page with the theme above.')
          : codeTab === 'sdk'
            ? t('A loja desenha o seu próprio modal e usa o SDK para ligar a carteira, pagar e acompanhar o estado.', 'The store draws its own modal and uses the SDK to connect the wallet, pay and track status.')
            : codeTab === 'api'
              ? t('O servidor da loja cria a sessão com o endereço de recebimento e devolve o ID/browser checkout.', 'The store server creates the session with the receiving address and returns the ID/browser checkout.')
              : t('A KaspaCell assina o webhook com HMAC-SHA256. Compara sempre o corpo em bruto.', 'KaspaCell signs the webhook with HMAC-SHA256. Always compare the raw body.')}</p>
        <pre className="integrate-code">{snippets[codeTab]}</pre>
        <div className="publication-actions">
          <button className="primary" type="button" onClick={() => copy(codeTab, snippets[codeTab])}>{copied === codeTab ? t('Copiado', 'Copied') : t('Copiar código', 'Copy code')}</button>
        </div>
      </section>

      <section className="surface workspace-panel">
        <div className="workspace-title"><span className="node-setup-symbol"><span aria-hidden="true">✓</span></span><h2>{t('Testar agora', 'Test now')}</h2></div>
        <p className="muted">{t('Cria uma sessão de teste de 1 tKAS e abre o widget pronto. O endereço abaixo é usado apenas nesta sessão e não fica guardado.', 'Creates a 1 tKAS test session and opens the ready widget. The address below is used only for this session and is not stored.')}</p>
        <div className="version-form">
          <label>{t('Endereço de teste (não guardado)', 'Test address (not stored)')}<input value={testAddress} onChange={event => setTestAddress(event.target.value)} placeholder="kaspatest:..."/></label>
          <button className="primary" type="button" disabled={busy} onClick={createTestSession}>{busy ? t('A criar…', 'Creating…') : t('Criar sessão de teste (1 tKAS)', 'Create test session (1 tKAS)')}</button>
        </div>
        {testSession && <div className="integrate-test">
          <p><strong>{testSession.description}</strong> · {testSession.amountTkas}</p>
          <code className="pay-code">{testSession.id}</code>
          <div className="publication-actions">
            <button className="primary" type="button" onClick={openTestWidget}>{t('Abrir widget pronto', 'Open ready widget')}</button>
            <a className="app-link" href={PAY_ORIGIN + '/checkout/' + testSession.id + '?embed=1&compact=1'} target="_blank" rel="noopener noreferrer">{t('Abrir checkout', 'Open checkout')} →</a>
          </div>
        </div>}
        {message && <p role="status" className="muted">{message}</p>}
        {error && <p role="alert" className="operation-error">{error}</p>}
        <p className="muted">{t('O endereço de teste pode ser a carteira ligada ao painel. O código de produção deve usar o endereço configurado no servidor da loja.', 'The test address can be the wallet connected to the panel. Production code should use the address configured on the store server.')}</p>
      </section>
    </div>
  </div>;
}
