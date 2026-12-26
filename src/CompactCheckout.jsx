import React, { useEffect, useState } from 'react';
import { Check, ExternalLink, Loader2, Wallet } from 'lucide-react';
import { BrowserKaspaClient } from './peer-kaspa.js';
import { WalletAction } from './WalletAction.jsx';

const SESSION = /^pay_[a-f0-9]{24}$/;

function short(value, head = 10, tail = 6) {
  const text = String(value || '');
  return text.length > head + tail + 1 ? text.slice(0, head) + '…' + text.slice(-tail) : text;
}

async function sessionApi(path, options = {}) {
  const response = await fetch('/api/pay' + path, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
  });
  const value = await response.json().catch(() => ({}));
  if (!response.ok) throw Error(value.error || 'REQUEST_FAILED');
  return value;
}

async function payDirect({ wallet, connection, merchantAddress, amountSompi, payload }) {
  const rpc = new BrowserKaspaClient();
  try {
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
    const provider = connection.current?.session?.wallet?.provider;
    if (!provider) throw Error('TESTNET_WALLET_REQUIRED');
    const response = await connection.current.requestSignature(() =>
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

const STATUS = {
  pending: 'À espera de pagamento',
  submitted: 'Transação enviada',
  accepted: 'A confirmar na blockchain',
  confirmed: 'Confirmado',
  invalid: 'Pagamento inválido',
  expired: 'Expirado',
  reorged: 'Reorg detetada',
};

export function CompactCheckout({ sessionId, wallet, connection, storeName }) {
  const [session, setSession] = useState(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const closeWindow = () => {
    try {
      if (window.parent !== window) {
        window.parent.postMessage({ type: 'kaspacell-pay:close' }, '*');
        return;
      }
    } catch {}
    window.close();
  };

  useEffect(() => {
    if (!SESSION.test(sessionId)) {
      setError('Sessão inválida.');
      return;
    }
    let live = true;
    sessionApi('/sessions/' + sessionId)
      .then((value) => {
        if (live) setSession(value);
      })
      .catch((failure) => {
        if (live) setError(failure.message);
      });
    return () => {
      live = false;
    };
  }, [sessionId]);

  useEffect(() => {
    if (!session || !['pending', 'submitted', 'accepted'].includes(session.status)) return;
    const timer = window.setInterval(() => {
      sessionApi('/sessions/' + sessionId)
        .then(setSession)
        .catch(() => {});
    }, 3000);
    return () => window.clearInterval(timer);
  }, [session?.id, session?.status, sessionId]);

  useEffect(() => {
    if (session?.status !== 'confirmed') return;
    const payload = { type: 'kaspacell-pay:confirmed', session };
    try {
      if (window.opener) window.opener.postMessage(payload, '*');
      if (window.parent !== window) window.parent.postMessage(payload, '*');
    } catch {}
  }, [session?.id, session?.status]);

  async function bind(txid) {
    const value = await sessionApi('/sessions/' + sessionId + '/tx', {
      method: 'POST',
      body: JSON.stringify({ txid }),
    });
    setSession(value);
  }

  async function pay() {
    if (busy || !session || !wallet) return;
    setBusy(true);
    setError('');
    setMessage('Confirma o pagamento na carteira.');
    try {
      const payload = 'cellcloud-pay:' + session.id;
      const txid =
        wallet.id === 'kaspire'
          ? await payDirect({
              wallet,
              connection,
              merchantAddress: session.merchantAddress,
              amountSompi: session.amountSompi,
              payload,
            })
          : (
              await connection.current.sendKaspa({
                toAddress: session.merchantAddress,
                sompi: session.amountSompi,
                payload,
                approved: true,
              })
            ).txid;
      await bind(txid);
      setMessage('TxID entregue ao watcher. À espera de confirmação.');
    } catch (failure) {
      setError(failure.message || String(failure));
    } finally {
      setBusy(false);
    }
  }

  const merchant = storeName || session?.merchantName || 'Loja';
  const logoParam = new URLSearchParams(location.search).get('logo') || '';
  const logo = /^https?:\/\//i.test(logoParam) ? logoParam : '';
  const walletReady = wallet?.network === 'testnet-10';
  const confirmed = session?.status === 'confirmed';
  const canPay = Boolean(
    wallet && walletReady && session && !busy && ['pending', 'submitted'].includes(session.status)
  );

  if (error && !session) {
    return (
      <div className="compact-checkout">
        <div className="compact-empty">
          <strong>Não foi possível abrir o pagamento.</strong>
          <p>{error}</p>
          <button type="button" onClick={closeWindow}>
            Fechar
          </button>
        </div>
      </div>
    );
  }

  if (!session) {
    return (
      <div className="compact-checkout">
        <div className="compact-loading">
          <Loader2 className="compact-spin" />
          <span>A carregar pagamento…</span>
        </div>
      </div>
    );
  }

  return (
    <div className="compact-checkout">
      <header className="compact-head">
        <div className="compact-store">
          <span className="compact-store-mark">
            {logo ? <img src={logo} alt="" /> : merchant.slice(0, 1).toUpperCase()}
          </span>
          <div>
            <strong>{merchant}</strong>
            <small>Pagamento Testnet-10</small>
          </div>
        </div>
        <button type="button" className="compact-close" onClick={closeWindow} aria-label="Fechar">
          ×
        </button>
      </header>

      <section className="compact-summary">
        <span className="compact-eyebrow">Resumo</span>
        {session.items?.length ? (
          <>
            <p className="compact-order-title">{session.description}</p>
            {session.items.map((item, index) => (
              <div className="compact-item" key={item.name + '-' + index}>
                <div>
                  <strong>{item.name}</strong>
                  <small>
                    {item.quantity} × {item.unitAmountTkas || item.unitAmountSompi}
                  </small>
                </div>
                <strong>{item.amountTkas || item.amountSompi}</strong>
              </div>
            ))}
          </>
        ) : (
          <div className="compact-item">
            <div>
              <strong>{session.description}</strong>
              <small>1 × {session.amountTkas}</small>
            </div>
            <strong>{session.amountTkas}</strong>
          </div>
        )}
        <div className="compact-total">
          <span>Total</span>
          <strong>{session.amountTkas}</strong>
        </div>
        <details className="compact-details">
          <summary>Detalhes do pagamento</summary>
          <p>Recebe: {short(session.merchantAddress, 16, 8)}</p>
          <p>O pagamento é confirmado na blockchain antes da entrega.</p>
        </details>
      </section>

      <section className="compact-wallet">
        <span className="compact-eyebrow">Carteira</span>
        {wallet ? (
          <div className="compact-wallet-row">
            <span className="compact-wallet-icon">
              <Wallet className="h-4 w-4" />
            </span>
            <div>
              <strong>{wallet.name}</strong>
              <small>{short(wallet.address)}</small>
            </div>
            <button type="button" onClick={() => connection.current?.clear()}>
              Trocar
            </button>
          </div>
        ) : (
          <WalletAction>Ligar carteira</WalletAction>
        )}
        {wallet && !walletReady && (
          <p className="compact-error">Muda a carteira para Testnet-10.</p>
        )}
      </section>

      {confirmed ? (
        <section className="compact-confirmed">
          <span className="compact-confirmed-icon">
            <Check className="h-5 w-5" />
          </span>
          <strong>Pagamento confirmado</strong>
          <p>Obrigado. O comerciante já pode entregar o produto.</p>
          {session.deliveryUrl && (
            <a href={session.deliveryUrl} target="_blank" rel="noopener noreferrer">
              Abrir entrega <ExternalLink className="h-3.5 w-3.5" />
            </a>
          )}
          <button type="button" onClick={closeWindow}>
            Fechar
          </button>
        </section>
      ) : (
        <section className="compact-pay">
          <button type="button" className="compact-pay-button" disabled={!canPay} onClick={() => void pay()}>
            {busy ? (
              <>
                <Loader2 className="compact-spin" /> A processar…
              </>
            ) : (
              <>Pagar {session.amountTkas}</>
            )}
          </button>
          <p className="compact-note">
            Pagamento direto para {merchant}. Sem custódia.
          </p>
        </section>
      )}

      <footer className="compact-status">
        <span className={`compact-dot ${confirmed ? 'is-confirmed' : ''}`} />
        <span>{STATUS[session.status] || session.status}</span>
        {session.confirmations > 0 && <small>{session.confirmations} conf.</small>}
      </footer>

      {message && !error && <p className="compact-message">{message}</p>}
      {error && <p className="compact-error">{error}</p>}
    </div>
  );
}
