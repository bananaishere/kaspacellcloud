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

  function open(sessionId, target) {
    var url = checkoutUrl(sessionId);
    if (!url) return false;
    if (target === 'self') {
      window.location.assign(url);
      return true;
    }
    var popup = window.open(url, 'kaspacell-pay', 'popup,width=520,height=760');
    if (!popup) window.location.assign(url);
    return true;
  }

  document.addEventListener('click', function (event) {
    var button = event.target && event.target.closest ? event.target.closest('[data-kaspacell-pay]') : null;
    if (!button) return;
    event.preventDefault();
    var sessionId = button.getAttribute('data-kaspacell-pay') || button.getAttribute('data-session') || '';
    open(sessionId, button.getAttribute('data-target'));
  });

  // The checkout posts this to its opener when the payment is confirmed.
  // Relay it as a DOM event and as an optional callback.
  window.addEventListener('message', function (event) {
    if (event.origin !== origin) return;
    var data = event.data;
    if (!data || data.type !== 'kaspacell-pay:confirmed') return;
    var session = data.session || {};
    var detail = {sessionId: session.id || null, session: session};
    try {
      document.dispatchEvent(new CustomEvent('kaspacell-pay:confirmed', {detail: detail}));
    } catch {}
    var callback = window.KaspaCellPay && window.KaspaCellPay.onConfirmed;
    if (typeof callback === 'function') {
      try { callback(detail); } catch (error) { setTimeout(function () { throw error; }, 0); }
    }
  });

  window.KaspaCellPay = {open: open, checkoutUrl: checkoutUrl};
})();
