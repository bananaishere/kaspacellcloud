// KAS market quote (USD/EUR) shown in the app topbar.
// Fetched from the app's own /api/quote (the Worker/server asks CoinGecko with a 5-minute cache),
// so the browser never contacts a third party for the quote. Refreshed every 5 minutes.
import {t, getLanguage} from './i18n.js';

const QUOTE_URL = '/api/quote';
const REFRESH_MS = 5 * 60 * 1000;
const TIMEOUT_MS = 8000;

let quote = null;
let started = false;
let timer = 0;
let controller = null;

function formatPrice(value, locale) {
  return Number.isFinite(value) && value > 0
    ? new Intl.NumberFormat(locale, {minimumFractionDigits: 4, maximumFractionDigits: 4}).format(value)
    : '—';
}

export function renderKasQuote() {
  const node = document.getElementById('kas-quote');
  if (!node) return;
  const language = getLanguage();
  const locale = language === 'en' ? 'en-GB' : 'pt-PT';
  const usdText = `USD ${formatPrice(quote?.usd, locale)}`;
  const eurText = `EUR ${formatPrice(quote?.eur, locale)}`;
  const usd = node.querySelector('#kas-quote-usd');
  const eur = node.querySelector('#kas-quote-eur');
  if (usd) usd.textContent = usdText;
  if (eur) eur.textContent = eurText;
  let description = t('quoteUnavailable');
  if (quote) {
    let when = '';
    try { when = new Date(quote.lastUpdatedAt * 1000).toLocaleString(locale); } catch {}
    description = t('quoteUpdated') + (when ? `: ${when}` : '');
  }
  node.title = description;
  node.setAttribute('aria-label', `$KAS — ${usdText}, ${eurText}. ${description}`);
}

function applyQuote(payload) {
  if (!payload?.ok || typeof payload !== 'object') return;
  const usd = Number(payload.usd);
  const eur = Number(payload.eur);
  if (!Number.isFinite(usd) || !Number.isFinite(eur) || usd <= 0 || eur <= 0) return;
  quote = {usd, eur, lastUpdatedAt: Number(payload.lastUpdatedAt) || 0};
  renderKasQuote();
}

async function refreshKasQuote() {
  if (controller) controller.abort();
  const current = new AbortController();
  controller = current;
  const timeout = setTimeout(() => current.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(QUOTE_URL, {
      signal: current.signal,
      credentials: 'omit',
      headers: {Accept: 'application/json'},
    });
    if (!response.ok) return;
    const payload = await response.json();
    if (!current.signal.aborted) applyQuote(payload);
  } catch {
    // Keep the last available quote; the placeholder stays on "—" if none was loaded yet.
  } finally {
    clearTimeout(timeout);
    if (controller === current) controller = null;
  }
}

export function initKasQuote() {
  renderKasQuote();
  if (started) return;
  started = true;
  refreshKasQuote();
  timer = setInterval(refreshKasQuote, REFRESH_MS);
}

export function stopKasQuote() {
  clearInterval(timer);
  timer = 0;
  if (controller) controller.abort();
  controller = null;
  started = false;
}
