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
    };
    Object.keys(attributes).forEach(function (key) {
      var value = button.getAttribute('data-kaspacell-' + key);
      if (value) theme[attributes[key]] = value;
    });
    return theme;
  }

  function open(sessionId, target, theme) {
    var url = compactUrl(sessionId, theme);
    if (!url) return false;
    if (target === 'self') {
      window.location.assign(url);
      return true;
    }
    var popup = window.open(url, 'kaspacell-pay', 'popup,width=420,height=680');
    if (!popup) window.location.assign(url);
    return true;
  }

  document.addEventListener('click', function (event) {
    var button = event.target && event.target.closest ? event.target.closest('[data-kaspacell-pay]') : null;
    if (!button) return;
    event.preventDefault();
    var sessionId = button.getAttribute('data-kaspacell-pay') || button.getAttribute('data-session') || '';
    open(sessionId, button.getAttribute('data-target'), themeFromButton(button));
  });

  // The compact checkout posts this to its opener when the payment is confirmed.
  // Relay it as a DOM event and as an optional callback.
  window.addEventListener('message', function (event) {
    if (event.origin !== origin) return;
    var data = event.data;
    if (!data || data.type !== 'kaspacell-pay:confirmed') return;
    var session = data.session || {};
    var detail = { sessionId: session.id || null, session: session };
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
  });

  window.KaspaCellPay = {
    open: open,
    checkoutUrl: checkoutUrl,
    compactUrl: compactUrl,
    onConfirmed: null,
  };
})();
