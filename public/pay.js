(function () {
  var sessionPattern = /^pay_[a-f0-9]{24}$/;
  var script = document.currentScript;
  var origin = 'https://kaspacell.cloud';
  try {
    if (script && script.src) origin = new URL(script.src).origin;
  } catch {}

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

  function isHex(value) {
    return typeof value === 'string' && /^#[a-f0-9]{6}$/i.test(value);
  }

  function closeWidget(overlay) {
    if (!overlay || !overlay.parentNode) return;
    overlay.parentNode.removeChild(overlay);
    document.documentElement.style.overflow = '';
    document.body.style.overflow = '';
  }

  function openWidget(sessionId, theme) {
    var url = compactUrl(sessionId, theme);
    if (!url) return false;

    var existing = document.getElementById('kaspacell-pay-widget');
    if (existing) closeWidget(existing);

    var accent = isHex(theme && theme.accent) ? theme.accent : '#22d3ee';
    var background = isHex(theme && theme.bg) ? theme.bg : '#05070f';

    var overlay = document.createElement('div');
    overlay.id = 'kaspacell-pay-widget';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-label', 'Pagamento');
    overlay.style.cssText =
      'position:fixed;inset:0;z-index:2147483000;display:grid;place-items:center;padding:16px;' +
      'background:rgba(2,6,11,.82);backdrop-filter:blur(8px);';

    var frame = document.createElement('div');
    frame.style.cssText =
      'position:relative;width:min(420px,100%);height:min(660px,calc(100dvh - 32px));' +
      'overflow:hidden;border:1px solid ' + accent + '55;border-radius:22px;background:' + background + ';' +
      'box-shadow:0 40px 140px -30px ' + accent + '88;';

    var iframe = document.createElement('iframe');
    iframe.src = url;
    iframe.title = 'Pagamento';
    iframe.setAttribute('allow', 'clipboard-read; clipboard-write');
    iframe.style.cssText = 'display:block;width:100%;height:100%;border:0;background:' + background + ';';

    frame.appendChild(iframe);
    overlay.appendChild(frame);
    document.body.appendChild(overlay);
    document.documentElement.style.overflow = 'hidden';
    document.body.style.overflow = 'hidden';

    var closed = false;
    function close() {
      if (closed) return;
      closed = true;
      window.removeEventListener('message', onMessage);
      closeWidget(overlay);
    }

    function emitConfirmed(data) {
      var session = (data && data.session) || {};
      var detail = { sessionId: session.id || sessionId, session: session };
      try {
        document.dispatchEvent(new CustomEvent('kaspacell-pay:confirmed', { detail: detail }));
      } catch {}
      var callback = window.KaspaCellPay && window.KaspaCellPay.onConfirmed;
      if (typeof callback === 'function') {
        try {
          callback(detail);
        } catch (error) {
          setTimeout(function () {
            throw error;
          }, 0);
        }
      }
      window.setTimeout(close, 2200);
    }

    function onMessage(event) {
      if (event.origin !== origin) return;
      var data = event.data;
      if (!data || !data.type) return;
      if (data.type === 'kaspacell-pay:close') close();
      if (data.type === 'kaspacell-pay:confirmed') emitConfirmed(data);
    }

    window.addEventListener('message', onMessage);
    overlay.addEventListener('click', function (event) {
      if (event.target === overlay) close();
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
    checkoutUrl: checkoutUrl,
    compactUrl: compactUrl,
    onConfirmed: null,
  };
})();
