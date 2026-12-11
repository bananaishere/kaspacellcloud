import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { PayPanel } from './PayPanel.jsx';
import { CompactCheckout } from './CompactCheckout.jsx';
import { WalletConnection, detectWallets } from './wallets.js';
import { LanguageContext } from './ui-language.jsx';

function EmbedCheckout() {
  const [language] = useState(() =>
    (navigator.language || '').toLowerCase().startsWith('pt') ? 'pt' : 'en'
  );
  const [wallet, setWallet] = useState(null);
  const [providers, setProviders] = useState([]);
  const [picker, setPicker] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const connection = useRef(null);
  const storeName = new URLSearchParams(location.search).get('store') || 'A loja';
  const compact = new URLSearchParams(location.search).get('compact') === '1';
  const sessionId = location.pathname.match(/\/checkout\/(pay_[a-f0-9]{24})/)?.[1] || '';

  useEffect(() => {
    const current = new WalletConnection(window, setWallet);
    connection.current = current;
    const detect = () =>
      setProviders(detectWallets(window).map(({ id, name }) => ({ id, name })));
    detect();

    const open = () => {
      detect();
      setMessage('');
      setPicker(true);
    };
    window.addEventListener('cellcloud:open-wallet', open);
    const timer = window.setInterval(detect, 600);
    const stop = window.setTimeout(() => window.clearInterval(timer), 12000);

    return () => {
      window.removeEventListener('cellcloud:open-wallet', open);
      window.clearInterval(timer);
      window.clearTimeout(stop);
      current.dispose();
    };
  }, []);

  const t = (pt, en) => (language === 'en' ? en : pt);

  async function connect(id) {
    if (busy) return;
    setBusy(true);
    setMessage('');
    try {
      const connected = await connection.current.connect(id);
      setWallet(connected);
      setPicker(false);
    } catch (error) {
      setMessage(error.message || String(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <LanguageContext.Provider value={language}>
      <div className={compact ? 'operations compact-shell' : 'operations embed-shell'}>
        {compact ? (
          <CompactCheckout
            sessionId={sessionId}
            wallet={wallet}
            connection={connection}
            storeName={storeName}
          />
        ) : (
          <PayPanel wallet={wallet} connection={connection} />
        )}
      </div>

      {picker && (
        <div
          className="embed-picker-backdrop"
          role="presentation"
          onClick={(event) => {
            if (event.target === event.currentTarget) setPicker(false);
          }}
        >
          <section
            className="embed-picker"
            role="dialog"
            aria-modal="true"
            aria-label={t('Ligar carteira', 'Connect wallet')}
          >
            <button
              type="button"
              className="embed-picker-close"
              onClick={() => setPicker(false)}
              aria-label={t('Fechar', 'Close')}
            >
              ×
            </button>
            <span className="eyebrow">KASPA TESTNET-10</span>
            <h2>{t('Ligar carteira', 'Connect wallet')}</h2>
            <p>
              {t(
                `${storeName} nunca pede a seed nem a chave privada. Escolhe a carteira que vai pagar.`,
                `${storeName} never asks for your seed or private key. Choose the wallet that will pay.`
              )}
            </p>

            {providers.length ? (
              providers.map((provider) => (
                <button
                  key={provider.id}
                  type="button"
                  className="embed-wallet-option"
                  disabled={busy}
                  onClick={() => void connect(provider.id)}
                >
                  <span className="embed-wallet-symbol">{provider.name.slice(0, 1)}</span>
                  <span>
                    <strong>{provider.name}</strong>
                    <small>{t('Carteira de teste', 'Test wallet')}</small>
                  </span>
                </button>
              ))
            ) : (
              <p className="embed-picker-empty" role="alert">
                {t(
                  'Nenhuma carteira detetada. Abre este checkout no browser onde tens a KasWare, Kastle ou Kaspire.',
                  'No wallet detected. Open this checkout in the browser where KasWare, Kastle or Kaspire is installed.'
                )}
              </p>
            )}

            {message && (
              <p className="embed-picker-error" role="alert">
                {message}
              </p>
            )}
          </section>
        </div>
      )}
    </LanguageContext.Provider>
  );
}

const root = document.getElementById('root');
if (root) createRoot(root).render(<EmbedCheckout />);
