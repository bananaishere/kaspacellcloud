(function () {
  var sessionPattern = /^pay_[a-f0-9]{24}$/;
  var script = document.currentScript;
  var origin = 'https://kaspacell.cloud';
  try {
    if (script && script.src) origin = new URL(script.src).origin;
  } catch {}

  var WIDGET_STYLE_ID = 'kaspacell-pay-widget-style';
  var WIDGET_ID = 'kaspacell-pay-widget';
  var widget = null;

  function checkoutUrl(sessionId) {
    if (!sessionPattern.test(String(sessionId || ''))) return null;
    return origin + '/checkout/' + encodeURIComponent(sessionId);
  }

  function compactUrl(sessionId, theme) {
    var base = checkoutUrl(sessionId);
    if (!base) return null;
    var url = new URL(base);
    url.searchParams.set('embed', '1');
    url.searchParams.set('compact', '1');
    Object.keys(theme || {}).forEach(function (key) {
      var value = theme[key];
      if (value !== undefined && value !== null && String(value) !== '') {
        url.searchParams.set(key, String(value));
      }
    });
    return url.href;
  }

  function themeFromButton(button) {
    var theme = {};
    try {
      theme = JSON.parse(button.getAttribute('data-kaspacell-theme') || '{}') || {};
    } catch {}
    var attributes = {
      accent: 'accent',
      bg: 'bg',
      surface: 'surface',
      surface2: 'surface2',
      line: 'line',
      text: 'ink',
      ink: 'ink',
      muted: 'muted',
      radius: 'radius',
      font: 'font',
      store: 'store',
      logo: 'logo',
    };
    Object.keys(attributes).forEach(function (key) {
      var value = button.getAttribute('data-kaspacell-' + key);
      if (value) theme[attributes[key]] = value;
    });
    return theme;
  }

  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (character) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character];
    });
  }

  function short(value, head, tail) {
    head = head || 10;
    tail = tail || 6;
    var text = String(value || '');
    return text.length > head + tail + 1 ? text.slice(0, head) + '…' + text.slice(-tail) : text;
  }

  function safeLogo(value) {
    return typeof value === 'string' && /^https?:\/\//i.test(value) ? value : '';
  }

  var CSS = [
    '.kcp-overlay{position:fixed;inset:0;z-index:2147483000;display:grid;place-items:center;padding:16px;background:rgba(2,6,11,.82);backdrop-filter:blur(8px);}',
    '.kcp-card{display:flex;flex-direction:column;gap:12px;width:min(420px,100%);height:min(660px,calc(100dvh - 32px));overflow:auto;padding:18px;border:1px solid var(--kcp-line,#223544);border-radius:22px;background:radial-gradient(circle at 50% 0%,color-mix(in srgb,var(--kcp-accent,#22d3ee) 13%,transparent),transparent 42%),var(--kcp-bg,#05070f);color:var(--kcp-ink,#f8fafc);font-family:var(--kcp-font,ui-monospace,monospace);box-shadow:0 40px 140px -30px color-mix(in srgb,var(--kcp-accent,#22d3ee) 55%,transparent);}',
    '.kcp-head{display:flex;align-items:center;justify-content:space-between;gap:12px;}',
    '.kcp-brand{display:flex;align-items:center;gap:10px;min-width:0;}',
    '.kcp-brand-mark{display:grid;place-items:center;width:38px;height:38px;flex-shrink:0;overflow:hidden;border:1px solid var(--kcp-line,#223544);border-radius:11px;background:var(--kcp-surface2,#111c2e);color:var(--kcp-accent,#22d3ee);font-weight:700;}',
    '.kcp-brand-mark img{width:100%;height:100%;object-fit:cover;border-radius:inherit;}',
    '.kcp-brand strong{display:block;font-size:13px;line-height:1.2;overflow-wrap:anywhere;}',
    '.kcp-brand small{display:block;color:var(--kcp-muted,#94a3b8);font-size:8.5px;letter-spacing:.1em;text-transform:uppercase;margin-top:3px;}',
    '.kcp-close{display:grid;place-items:center;width:30px;height:30px;flex-shrink:0;border:1px solid var(--kcp-line,#223544);border-radius:50%;background:transparent;color:var(--kcp-muted,#94a3b8);font-size:18px;line-height:1;cursor:pointer;padding:0;}',
    '.kcp-close:hover{color:var(--kcp-ink,#f8fafc);border-color:var(--kcp-accent,#22d3ee);}',
    '.kcp-body{display:flex;flex-direction:column;gap:12px;flex:1;min-height:0;}',
    '.kcp-card-section{padding:14px;border:1px solid var(--kcp-line,#223544);border-radius:16px;background:color-mix(in srgb,var(--kcp-surface,#0b1220) 92%,transparent);}',
    '.kcp-eyebrow{display:block;color:var(--kcp-muted,#94a3b8);font-size:8.5px;letter-spacing:.2em;text-transform:uppercase;margin-bottom:10px;}',
    '.kcp-item{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;font-size:13px;}',
    '.kcp-item+.kcp-item{margin-top:10px;padding-top:10px;border-top:1px solid var(--kcp-line,#223544);}',
    '.kcp-order-title{margin:0 0 10px;color:var(--kcp-muted,#94a3b8);font-size:10px;line-height:1.5;overflow-wrap:anywhere;}',
    '.kcp-item>div{min-width:0;}',
    '.kcp-item strong{display:block;line-height:1.35;overflow-wrap:anywhere;}',
    '.kcp-item small{display:block;color:var(--kcp-muted,#94a3b8);font-size:10px;margin-top:4px;}',
    '.kcp-total{display:flex;align-items:baseline;justify-content:space-between;gap:12px;margin-top:12px;padding-top:12px;border-top:1px solid var(--kcp-line,#223544);}',
    '.kcp-total span{color:var(--kcp-muted,#94a3b8);font-size:10px;}',
    '.kcp-total strong{color:var(--kcp-accent,#22d3ee);font-size:24px;line-height:1;letter-spacing:-.03em;}',
    '.kcp-details{margin-top:10px;padding-top:10px;border-top:1px solid var(--kcp-line,#223544);color:var(--kcp-muted,#94a3b8);font-size:9px;line-height:1.7;}',
    '.kcp-details summary{cursor:pointer;}',
    '.kcp-details p{margin:6px 0 0;overflow-wrap:anywhere;}',
    '.kcp-wallet,.kcp-connected{display:flex;align-items:center;gap:10px;width:100%;margin-top:8px;padding:10px;border:1px solid var(--kcp-line,#223544);border-radius:10px;background:color-mix(in srgb,var(--kcp-bg,#05070f) 80%,transparent);color:var(--kcp-ink,#f8fafc);text-align:left;font:inherit;cursor:pointer;}',
    '.kcp-wallet:hover{border-color:var(--kcp-accent,#22d3ee);}',
    '.kcp-wallet:disabled,.kcp-pay:disabled,.kcp-connected button:disabled{opacity:.45;cursor:not-allowed;}',
    '.kcp-wallet-icon{display:grid;place-items:center;width:34px;height:34px;flex-shrink:0;border:1px solid var(--kcp-line,#223544);border-radius:9px;color:var(--kcp-accent,#22d3ee);font-size:15px;font-weight:700;}',
    '.kcp-wallet strong,.kcp-connected strong{display:block;font-size:12px;}',
    '.kcp-wallet small,.kcp-connected small{display:block;color:var(--kcp-muted,#94a3b8);font-size:9px;margin-top:2px;overflow-wrap:anywhere;}',
    '.kcp-connected>div{flex:1;min-width:0;}',
    '.kcp-connected button{padding:6px 8px;border:1px solid var(--kcp-line,#223544);border-radius:8px;background:transparent;color:var(--kcp-muted,#94a3b8);font:inherit;font-size:9px;cursor:pointer;}',
    '.kcp-connected button:hover{color:var(--kcp-ink,#f8fafc);border-color:var(--kcp-accent,#22d3ee);}',
    '.kcp-empty{margin:0;color:var(--kcp-muted,#94a3b8);font-size:10.5px;line-height:1.7;}',
    '.kcp-pay{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;min-height:48px;border:1px solid var(--kcp-accent,#22d3ee);border-radius:10px;background:var(--kcp-accent,#22d3ee);color:var(--kcp-strong,#041016);font:inherit;font-size:13px;font-weight:700;cursor:pointer;}',
    '.kcp-pay:hover{filter:brightness(1.06);}',
    '.kcp-note{margin:10px 0 0;color:var(--kcp-muted,#94a3b8);font-size:9px;line-height:1.7;text-align:center;}',
    '.kcp-message,.kcp-error{margin:0;padding:8px 10px;border:1px solid var(--kcp-line,#223544);border-radius:8px;color:var(--kcp-muted,#94a3b8);font-size:10px;line-height:1.7;text-align:center;}',
    '.kcp-error{color:#fdba74;border-color:rgba(251,146,60,.4);}',
    '.kcp-success{display:grid;justify-items:center;gap:8px;margin:auto 0;padding:18px 4px;text-align:center;}',
    '.kcp-success-icon{display:grid;place-items:center;width:48px;height:48px;border:1px solid var(--kcp-accent,#22d3ee);border-radius:50%;color:var(--kcp-accent,#22d3ee);font-size:22px;}',
    '.kcp-success strong{font-size:18px;line-height:1.2;}',
    '.kcp-success p{margin:0;color:var(--kcp-muted,#94a3b8);font-size:11px;line-height:1.7;max-width:34ch;}',
    '.kcp-success button{margin-top:6px;padding:8px 14px;border:1px solid var(--kcp-line,#223544);border-radius:8px;background:transparent;color:var(--kcp-ink,#f8fafc);font:inherit;font-size:10px;cursor:pointer;}',
    '.kcp-status{display:flex;align-items:center;gap:8px;color:var(--kcp-muted,#94a3b8);font-size:9px;padding:0 2px;}',
    '.kcp-dot{width:6px;height:6px;border-radius:50%;background:var(--kcp-muted,#94a3b8);}',
    '.kcp-dot.is-confirmed{background:var(--kcp-accent,#22d3ee);box-shadow:0 0 0 3px color-mix(in srgb,var(--kcp-accent,#22d3ee) 20%,transparent);}',
    '.kcp-status small{margin-left:auto;}',
    '.kcp-loading{display:grid;place-content:center;justify-items:center;gap:12px;flex:1;color:var(--kcp-muted,#94a3b8);font-size:11px;text-align:center;}',
    '.kcp-spin{width:18px;height:18px;border:2px solid var(--kcp-line,#223544);border-top-color:var(--kcp-accent,#22d3ee);border-radius:50%;animation:kcp-spin 1s linear infinite;display:inline-block;}',
    '@keyframes kcp-spin{to{transform:rotate(360deg);}}',
    '@media(max-width:640px){.kcp-overlay{padding:0;}.kcp-card{width:100%;height:100dvh;max-height:none;border-radius:0;}}',
  ].join('');

  function ensureStyle() {
    if (document.getElementById(WIDGET_STYLE_ID)) return;
    var style = document.createElement('style');
    style.id = WIDGET_STYLE_ID;
    style.textContent = CSS;
    document.head.appendChild(style);
  }

  function statusLabel(status) {
    if (status === 'submitted') return 'Transação enviada';
    if (status === 'accepted') return 'A confirmar na blockchain';
    if (status === 'confirmed') return 'Confirmado';
    if (status === 'expired') return 'Expirado';
    if (status === 'invalid') return 'Inválido';
    if (status === 'reorged') return 'Reorg detetada';
    return 'À espera de pagamento';
  }

  function friendlyError(code) {
    if (code === 'WALLET_NOT_CONNECTED') return 'Liga uma carteira antes de pagar.';
    if (code === 'INVALID_SESSION') return 'A sessão de pagamento não é válida.';
    if (code === 'SESSION_NOT_PAYABLE') return 'Esta sessão já não pode ser paga.';
    if (code === 'PAY_SCRIPT_FAILED') return 'Não foi possível carregar o motor de pagamento.';
    return code || 'Não foi possível concluir o pagamento.';
  }

  var sdkPromise = null;
  function loadSdk() {
    if (window.CellPay) return Promise.resolve();
    if (sdkPromise) return sdkPromise;
    sdkPromise = new Promise(function (resolve, reject) {
      var existing = document.querySelector('script[data-cellpay-sdk]');
      if (existing) {
        existing.addEventListener('load', function () { resolve(); }, { once: true });
        existing.addEventListener('error', function () { reject(new Error('PAY_SDK_FAILED')); }, { once: true });
        return;
      }
      var tag = document.createElement('script');
      tag.src = origin + '/pay-sdk.js';
      tag.async = true;
      tag.dataset.cellpaySdk = 'true';
      tag.addEventListener('load', function () { resolve(); }, { once: true });
      tag.addEventListener('error', function () { reject(new Error('PAY_SDK_FAILED')); }, { once: true });
      document.head.appendChild(tag);
    });
    return sdkPromise;
  }

  function closeWidget() {
    if (!widget) return;
    var current = widget;
    widget = null;
    if (current.stopWatch) current.stopWatch();
    if (current.walletTimer) window.clearInterval(current.walletTimer);
    if (current.closeTimer) window.clearTimeout(current.closeTimer);
    window.removeEventListener('keydown', current.onKeyDown);
    if (current.overlay && current.overlay.parentNode) current.overlay.parentNode.removeChild(current.overlay);
    document.documentElement.style.overflow = '';
    document.body.style.overflow = '';
  }

  function emitConfirmed(session) {
    var detail = { sessionId: session && session.id, session: session || {} };
    try {
      document.dispatchEvent(new CustomEvent('kaspacell-pay:confirmed', { detail: detail }));
    } catch (e) {}
    try {
      var callback = window.KaspaCellPay && window.KaspaCellPay.onConfirmed;
      if (typeof callback === 'function') callback(detail);
    } catch (error) {
      setTimeout(function () { throw error; }, 0);
    }
  }

  function openWidget(sessionId, theme) {
    if (!sessionPattern.test(String(sessionId || ''))) return false;
    closeWidget();
    ensureStyle();
    theme = theme || {};

    var colors = {
      accent: theme.accent || '#22d3ee',
      bg: theme.bg || '#05070f',
      surface: theme.surface || '#0b1220',
      surface2: theme.surface2 || '#111c2e',
      line: theme.line || '#223544',
      ink: theme.ink || '#f8fafc',
      muted: theme.muted || '#94a3b8',
      strong: theme.strong || '#041016',
      radius: (theme.radius || '16') + 'px',
      font: theme.font || 'ui-monospace, monospace',
    };

    var overlay = document.createElement('div');
    overlay.id = WIDGET_ID;
    overlay.className = 'kcp-overlay';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-label', 'Pagamento');
    overlay.innerHTML =
      '<section class="kcp-card" role="document">' +
        '<header class="kcp-head">' +
          '<div class="kcp-brand">' +
            '<span class="kcp-brand-mark" data-kcp-logo></span>' +
            '<div><strong data-kcp-store></strong><small>Pagamento Testnet-10</small></div>' +
          '</div>' +
          '<button type="button" class="kcp-close" data-kcp-action="close" aria-label="Fechar">×</button>' +
        '</header>' +
        '<div class="kcp-body" data-kcp-body></div>' +
      '</section>';

    var card = overlay.querySelector('.kcp-card');
    card.style.setProperty('--kcp-accent', colors.accent);
    card.style.setProperty('--kcp-bg', colors.bg);
    card.style.setProperty('--kcp-surface', colors.surface);
    card.style.setProperty('--kcp-surface2', colors.surface2);
    card.style.setProperty('--kcp-line', colors.line);
    card.style.setProperty('--kcp-ink', colors.ink);
    card.style.setProperty('--kcp-muted', colors.muted);
    card.style.setProperty('--kcp-strong', colors.strong);
    card.style.setProperty('--kcp-font', colors.font);

    document.body.appendChild(overlay);
    document.documentElement.style.overflow = 'hidden';
    document.body.style.overflow = 'hidden';

    var state = {
      session: null,
      wallets: [],
      wallet: null,
      busy: false,
      message: '',
      error: '',
      loading: true,
      confirmedEmitted: false,
    };

    widget = { overlay: overlay, stopWatch: null, walletTimer: null, closeTimer: null, onKeyDown: null };

    var storeName = function () {
      return theme.store || (state.session && state.session.merchantName) || 'Loja';
    };

    function renderHeader() {
      var brand = overlay.querySelector('[data-kcp-logo]');
      var name = overlay.querySelector('[data-kcp-store]');
      var logo = safeLogo(theme.logo);
      name.textContent = storeName();
      brand.innerHTML = logo
        ? '<img src="' + esc(logo) + '" alt="">'
        : esc(storeName().slice(0, 1).toUpperCase());
    }

    function renderBody() {
      var body = overlay.querySelector('[data-kcp-body]');
      if (!state.session) {
        body.innerHTML = state.error
          ? '<div class="kcp-success"><strong>Não foi possível abrir o pagamento.</strong><p>' + esc(state.error) + '</p><button type="button" data-kcp-action="close">Fechar</button></div>'
          : '<div class="kcp-loading"><span class="kcp-spin"></span><span>A carregar pagamento…</span></div>';
        return;
      }
      var session = state.session;
      var confirmed = session.status === 'confirmed';
      var payable = session.status === 'pending';
      var unavailable = ['expired', 'invalid', 'reorged'].indexOf(session.status) >= 0;
      var items = Array.isArray(session.items) ? session.items : [];
      var html = '';

      html += '<section class="kcp-card-section">' +
        '<span class="kcp-eyebrow">Resumo</span>';
      if (items.length) {
        html += '<p class="kcp-order-title">' + esc(session.description) + '</p>';
        items.forEach(function (item) {
          html += '<div class="kcp-item"><div><strong>' + esc(item.name) + '</strong><small>' +
            esc(item.quantity) + ' × ' + esc(item.unitAmountTkas || item.unitAmountSompi) + '</small></div><strong>' +
            esc(item.amountTkas || item.amountSompi) + '</strong></div>';
        });
      } else {
        html += '<div class="kcp-item"><div><strong>' + esc(session.description) +
          '</strong><small>1 × ' + esc(session.amountTkas) + '</small></div><strong>' + esc(session.amountTkas) + '</strong></div>';
      }
      html += '<div class="kcp-total"><span>Total</span><strong>' + esc(session.amountTkas) + '</strong></div>' +
        '<details class="kcp-details"><summary>Detalhes do pagamento</summary><p>Recebe: ' + esc(short(session.merchantAddress, 16, 8)) + '</p><p>Confirmado na blockchain antes da entrega.</p></details>' +
      '</section>';

      html += '<section class="kcp-card-section">' +
        '<span class="kcp-eyebrow">Carteira</span>';
      if (state.wallet) {
        html += '<div class="kcp-connected">' +
          '<span class="kcp-wallet-icon">' + esc(String(state.wallet.name || 'K').slice(0, 1)) + '</span>' +
          '<div><strong>' + esc(state.wallet.name) + '</strong><small>' + esc(short(state.wallet.address, 10, 6)) + '</small></div>' +
          '<button type="button" data-kcp-action="disconnect"' + (state.busy ? ' disabled' : '') + '>Trocar</button>' +
        '</div>';
      } else if (state.wallets.length) {
        state.wallets.forEach(function (wallet) {
          html += '<button type="button" class="kcp-wallet" data-kcp-action="connect" data-wallet="' + esc(wallet.id) + '"' + (state.busy ? ' disabled' : '') + '>' +
            '<span class="kcp-wallet-icon">' + esc(String(wallet.name || 'K').slice(0, 1)) + '</span>' +
            '<span><strong>' + esc(wallet.name) + '</strong><small>Ligar carteira</small></span>' +
          '</button>';
        });
      } else {
        html += '<p class="kcp-empty">Nenhuma carteira detetada. Abre esta página no browser onde tens KasWare, Kastle ou Kaspire.</p>';
      }
      html += '</section>';

      if (confirmed) {
        html += '<div class="kcp-success">' +
          '<span class="kcp-success-icon">✓</span>' +
          '<strong>Pagamento confirmado</strong>' +
          '<p>Obrigado. O pagamento foi confirmado na blockchain.</p>' +
          '<button type="button" data-kcp-action="close">Fechar</button>' +
        '</div>';
      } else if (unavailable) {
        html += '<div class="kcp-card-section"><p class="kcp-empty">Este pagamento já não pode ser concluído. Fecha e tenta novamente.</p></div>';
      } else {
        html += '<div class="kcp-card-section">' +
          '<button type="button" class="kcp-pay" data-kcp-action="pay"' + (!state.wallet || !payable || state.busy ? ' disabled' : '') + '>' +
            (state.busy ? '<span class="kcp-spin"></span> A processar…' : 'Pagar ' + esc(session.amountTkas)) +
          '</button>' +
          '<p class="kcp-note">Pagamento direto para ' + esc(storeName()) + '. Sem custódia.</p>' +
        '</div>';
      }

      html += '<footer class="kcp-status"><span class="kcp-dot' + (confirmed ? ' is-confirmed' : '') + '"></span><span>' + esc(statusLabel(session.status)) + '</span>' +
        (session.confirmations ? '<small>' + esc(session.confirmations) + ' conf.</small>' : '') + '</footer>';

      if (state.message && !state.error) html += '<p class="kcp-message">' + esc(state.message) + '</p>';
      if (state.error) html += '<p class="kcp-error">' + esc(state.error) + '</p>';

      body.innerHTML = html;
    }

    function render() {
      renderHeader();
      renderBody();
    }

    function confirmed(session) {
      state.session = session;
      if (state.confirmedEmitted) return;
      state.confirmedEmitted = true;
      emitConfirmed(session);
      if (widget) {
        if (widget.closeTimer) window.clearTimeout(widget.closeTimer);
        widget.closeTimer = window.setTimeout(function () {
          if (widget) closeWidget();
        }, 2400);
      }
    }

    function applySession(value) {
      state.session = value;
      state.loading = false;
      if (value && value.status === 'confirmed') {
        confirmed(value);
      }
      render();
    }

    async function connectWallet(id) {
      if (state.busy) return;
      state.busy = true;
      state.error = '';
      state.message = '';
      render();
      try {
        state.wallet = await window.CellPay.connect(id);
      } catch (error) {
        state.error = friendlyError(error && error.message);
      } finally {
        state.busy = false;
        render();
      }
    }

    async function pay() {
      if (state.busy || !state.wallet || !state.session) return;
      state.busy = true;
      state.error = '';
      state.message = 'Confirma o pagamento na carteira.';
      render();
      try {
        var result = await window.CellPay.pay(state.session.id);
        state.message = result.session && result.session.status === 'confirmed'
          ? ''
          : 'TxID enviado. A confirmar na blockchain.';
        applySession(result.session);
      } catch (error) {
        state.error = friendlyError(error && error.message);
      } finally {
        state.busy = false;
        render();
      }
    }

    overlay.addEventListener('click', function (event) {
      if (event.target === overlay) {
        closeWidget();
        return;
      }
      var target = event.target && event.target.closest ? event.target.closest('[data-kcp-action]') : null;
      if (!target) return;
      var action = target.getAttribute('data-kcp-action');
      if (action === 'close') closeWidget();
      if (action === 'connect') void connectWallet(target.getAttribute('data-wallet'));
      if (action === 'disconnect') {
        if (window.CellPay) window.CellPay.disconnect();
        state.wallet = null;
        state.message = '';
        render();
      }
      if (action === 'pay') void pay();
    });

    widget.onKeyDown = function (event) {
      if (event.key === 'Escape') closeWidget();
    };
    window.addEventListener('keydown', widget.onKeyDown);

    render();

    loadSdk()
      .then(function () {
        if (!widget) return;
        var refresh = function () {
          if (!widget || !window.CellPay) return;
          var next = window.CellPay.wallets();
          var current = window.CellPay.current();
          var changed = JSON.stringify(next) !== JSON.stringify(state.wallets) || (current && !state.wallet);
          state.wallets = next;
          if (current && !state.wallet) state.wallet = current;
          if (changed) render();
        };
        refresh();
        widget.walletTimer = window.setInterval(refresh, 700);
        window.setTimeout(function () {
          if (widget && widget.walletTimer) {
            window.clearInterval(widget.walletTimer);
            widget.walletTimer = null;
          }
        }, 12000);

        return window.CellPay.session(sessionId).then(function (session) {
          if (!widget) return;
          applySession(session);
          widget.stopWatch = window.CellPay.watch(sessionId, function (value) {
            if (!widget) return;
            applySession(value);
          });
        });
      })
      .catch(function (error) {
        if (!widget) return;
        state.loading = false;
        state.error = friendlyError(error && error.message);
        render();
      });

    return true;
  }

  function open(sessionId, target, theme) {
    if (target === 'self') {
      var direct = compactUrl(sessionId, theme);
      if (!direct) return false;
      window.location.assign(direct);
      return true;
    }
    return openWidget(sessionId, theme);
  }

  document.addEventListener('click', function (event) {
    var button = event.target && event.target.closest ? event.target.closest('[data-kaspacell-pay]') : null;
    if (!button) return;
    event.preventDefault();
    var sessionId = button.getAttribute('data-kaspacell-pay') || button.getAttribute('data-session') || '';
    open(sessionId, button.getAttribute('data-target'), themeFromButton(button));
  });

  window.KaspaCellPay = {
    open: open,
    openWidget: openWidget,
    close: closeWidget,
    checkoutUrl: checkoutUrl,
    compactUrl: compactUrl,
    onConfirmed: null,
  };
})();
