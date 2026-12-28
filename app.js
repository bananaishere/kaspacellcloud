// KaspaCell Cloud — app shell: routing, wallet connection, theme/language, page mounting.
import * as cell from './js/cell.js';
import {detectWallets, connectWallet, walletErrorText, shortAddress} from './js/wallet.js';
import {catalog} from './js/api.js';
import {t, initLanguage, setLanguage, getLanguage, applyStaticTranslations} from './js/i18n.js';
import {$, esc, icon, toast} from './js/ui.js';
import * as editor from './js/editor.js';
import * as library from './js/library.js';
import * as vault from './js/vault.js';
import * as viewer from './js/viewer.js';
import {mountGuide} from './js/guide.js';
import {mountLegal} from './js/legal.js';
import {mountLanding} from './js/landing.js';

const KNOWN_WALLETS = [
  {id: 'kasware', name: 'KasWare', symbol: 'K'},
  {id: 'kastle', name: 'Kastle', symbol: '◆'},
  {id: 'kaspire', name: 'Kaspire', symbol: '✦'},
];
const PAGES = {
  landing: {path: '/', titleKey: 'pageHome', icon: 'home', nav: null, view: 'page-landing'},
  create: {path: '/criar', titleKey: 'pageCreate', icon: 'icon-plus', nav: 'create', view: 'page-create'},
  cells: {path: '/celulas', titleKey: 'pageCells', icon: 'grid', nav: 'cells', view: 'page-cells'},
  vault: {path: '/cofre', titleKey: 'pageVault', icon: 'vault-icon', nav: 'vault', view: 'page-vault'},
  open: {path: '/abrir', titleKey: 'pageOpen', icon: 'icon-link', nav: 'open', view: 'page-open'},
  guide: {path: '/como-funciona', titleKey: 'pageGuide', icon: 'book', nav: 'guide', view: 'page-guide'},
  viewer: {path: '/c/', titleKey: 'pageViewer', icon: 'icon-eye', nav: 'open', view: 'page-viewer'},
  privacy: {path: '/privacidade', titleKey: 'pagePrivacy', icon: 'vault-icon', nav: null, view: 'page-legal'},
  security: {path: '/seguranca', titleKey: 'pageSecurity', icon: 'icon-shield', nav: null, view: 'page-legal'},
  terms: {path: '/termos', titleKey: 'pageTerms', icon: 'icon-note', nav: null, view: 'page-legal'},
};

const state = {
  page: 'create', txid: null, wallet: null, snapshot: null, subscription: null, rpc: null, sdk: null,
  connecting: null, walletError: null, routeKey: null,
};
let sdkPromise = null;

// ---------------------------------------------------------------------------
// SDK + RPC (public Kaspa nodes; no KaspaCell infrastructure in the read/write path)
// ---------------------------------------------------------------------------
async function getSdk() {
  if (!sdkPromise) {
    sdkPromise = (async () => {
      const module = await import('/sdk/kaspa.js');
      await module.default();
      module.initConsolePanicHook?.();
      state.sdk = module;
      return module;
    })().catch((error) => { sdkPromise = null; throw error; });
  }
  return sdkPromise;
}

async function ensureRpc() {
  if (state.rpc) return state.rpc;
  const sdk = await getSdk();
  const {rpc} = await cell.connectRpc(sdk);
  state.rpc = rpc;
  return rpc;
}

async function resetRpc() {
  const rpc = state.rpc;
  state.rpc = null;
  if (rpc) { try { await rpc.disconnect(); } catch {} }
}

async function refreshSnapshot() {
  const sdk = await getSdk();
  const rpc = await ensureRpc();
  state.snapshot = await cell.snapshot(sdk, rpc, state.wallet.address);
  updateBalanceDom();
  return state.snapshot;
}

// ---------------------------------------------------------------------------
// Routing
// ---------------------------------------------------------------------------
function parseLocation() {
  let path = location.pathname;
  const hash = location.hash || '';
  const hashViewer = /^#\/c\/([a-f0-9]{64})$/i.exec(hash);
  if (hashViewer) { path = '/c/' + hashViewer[1].toLowerCase(); history.replaceState(null, '', path); }
  else if (hash === '#/' || hash === '#') { path = '/'; history.replaceState(null, '', path); }
  path = path.replace(/\/+$/, '') || '/';
  const viewerMatch = /^\/c\/([a-f0-9]{64})$/i.exec(path);
  if (viewerMatch) return {page: 'viewer', txid: viewerMatch[1].toLowerCase(), path};
  if (path === '/' || path === '/index.html') return {page: 'landing', txid: null, path};
  const entry = Object.entries(PAGES).find(([, meta]) => meta.path === path);
  return entry ? {page: entry[0], txid: null, path} : {page: 'landing', txid: null, path: '/'};
}

let lastAppPath = null;

function navigate(path, {replace = false} = {}) {
  const current = location.pathname + location.search;
  if (!replace && current !== path) lastAppPath = current;
  if (replace) history.replaceState(null, '', path); else history.pushState(null, '', path);
  route();
}

function canGoBack() {
  const current = location.pathname + location.search;
  return Boolean(lastAppPath && lastAppPath !== current);
}

function goBack(fallback = '/abrir') {
  const current = location.pathname + location.search;
  const target = canGoBack() ? lastAppPath : fallback;
  lastAppPath = null;
  navigate(target);
}

let scrimHideTimer = 0;
const sidebarNode = () => document.querySelector('.sidebar');
const scrimNode = () => document.getElementById('sidebar-scrim');

function openSidebar() {
  clearTimeout(scrimHideTimer);
  const scrim = scrimNode();
  if (scrim) scrim.hidden = false;
  document.body.classList.add('side-open');
}

function closeSidebar() {
  document.body.classList.remove('side-open', 'sidebar-dragging');
  const sidebar = sidebarNode();
  const scrim = scrimNode();
  if (sidebar) { sidebar.style.transform = ''; sidebar.style.opacity = ''; }
  if (scrim) {
    scrim.style.opacity = '';
    clearTimeout(scrimHideTimer);
    scrimHideTimer = setTimeout(() => {
      if (!document.body.classList.contains('side-open') && !document.body.classList.contains('sidebar-dragging')) scrim.hidden = true;
    }, 230);
  }
}

// Mobile only: swipe from the left edge towards the right to reveal the sidebar, like the X/Twitter app.
// The drawer follows the finger while dragging; release past a third of its width (or a quick flick) opens it.
// When open, swiping left on the drawer/scrim drags it away and closes it.
function bindSidebarSwipe() {
  const isMobile = () => window.matchMedia('(max-width: 720px)').matches;
  let tracking = false, dragging = false, fromOpen = false;
  let startX = 0, startY = 0, lastX = 0, lastT = 0, velocity = 0, progress = 0, width = 0;

  const touchStart = (event) => {
    if (!isMobile() || event.touches.length !== 1) return;
    if (document.body.classList.contains('landing-mode') || document.body.classList.contains('explorer-mode')) return;
    const sidebar = sidebarNode();
    if (!sidebar) return;
    const touch = event.touches[0];
    const open = document.body.classList.contains('side-open');
    // Closed: only gestures starting near the left edge open the drawer (same as X/Twitter).
    if (!open && touch.clientX > 30) return;
    fromOpen = open;
    width = sidebar.getBoundingClientRect().width || Math.min(window.innerWidth * 0.78, 300);
    startX = touch.clientX; startY = touch.clientY; lastX = startX; lastT = performance.now(); velocity = 0;
    progress = open ? 1 : 0;
    tracking = true; dragging = false;
  };

  const touchMove = (event) => {
    if (!tracking || event.touches.length !== 1) return;
    const sidebar = sidebarNode(); const scrim = scrimNode();
    if (!sidebar || !scrim) return;
    const touch = event.touches[0];
    const dx = touch.clientX - startX;
    const dy = touch.clientY - startY;
    if (!dragging) {
      if (Math.abs(dy) > 14 && Math.abs(dy) > Math.abs(dx)) { tracking = false; return; }
      if (Math.abs(dx) < 10 || Math.abs(dx) <= Math.abs(dy) * 1.15) return;
      if (fromOpen ? dx >= 0 : dx <= 0) return;
      dragging = true;
      document.body.classList.add('sidebar-dragging');
      scrim.hidden = false;
      if (!fromOpen) { sidebar.style.transform = 'translateX(-100%)'; scrim.style.opacity = '0'; }
    }
    if (event.cancelable) event.preventDefault();
    const now = performance.now();
    const delta = touch.clientX - lastX;
    const dt = Math.max(1, now - lastT);
    velocity = delta / dt;
    lastX = touch.clientX; lastT = now;
    progress = fromOpen ? Math.max(0, Math.min(1, 1 + dx / width)) : Math.max(0, Math.min(1, dx / width));
    sidebar.style.transform = `translateX(${(progress - 1) * width}px)`;
    scrim.style.opacity = String(progress);
  };

  const finish = (event) => {
    if (!tracking) return;
    tracking = false;
    if (!dragging) return;
    dragging = false;
    const sidebar = sidebarNode();
    const touch = event.changedTouches?.[0];
    const dx = (touch ? touch.clientX : lastX) - startX;
    progress = fromOpen ? Math.max(0, Math.min(1, 1 + dx / width)) : Math.max(0, Math.min(1, dx / width));
    const shouldOpen = fromOpen ? (progress > 0.65 || velocity > 0.45) : (progress > 0.32 || velocity > 0.45);
    document.body.classList.remove('sidebar-dragging');
    if (shouldOpen) {
      openSidebar();
      if (sidebar) sidebar.style.transform = '';
      const scrim = scrimNode();
      if (scrim) scrim.style.opacity = '';
    } else {
      closeSidebar();
    }
  };

  const cancel = () => {
    if (!tracking) return;
    tracking = false;
    if (!dragging) return;
    dragging = false;
    document.body.classList.remove('sidebar-dragging');
    if (document.body.classList.contains('side-open')) {
      openSidebar();
      const sidebar = sidebarNode(); const scrim = scrimNode();
      if (sidebar) sidebar.style.transform = '';
      if (scrim) scrim.style.opacity = '';
    } else closeSidebar();
  };

  document.addEventListener('touchstart', touchStart, {passive: true});
  document.addEventListener('touchmove', touchMove, {passive: false});
  document.addEventListener('touchend', finish, {passive: true});
  document.addEventListener('touchcancel', cancel, {passive: true});
}

function renderShell(route, page) {
  const meta = PAGES[page];
  const titleText = t(meta.titleKey);
  const breadcrumb = document.getElementById('breadcrumb');
  if (breadcrumb) breadcrumb.textContent = titleText;
  const use = document.getElementById('breadcrumb-use');
  if (use) use.setAttribute('href', '#' + meta.icon);
  for (const button of document.querySelectorAll('#navigation [data-page]')) button.classList.toggle('active', Boolean(meta.nav) && button.dataset.page === meta.nav);
  document.title = `${titleText} · Kaspa CellCloud`;
}

function mountCurrentPage() {
  const meta = PAGES[state.page];
  for (const section of document.querySelectorAll('main > .page')) section.classList.toggle('active', section.id === meta.view);
  const root = document.getElementById(meta.view);
  if (!root) return;
  if (state.page === 'landing') mountLanding(root, ctx);
  else if (state.page === 'create') editor.mount(root, ctx);
  else if (state.page === 'cells') library.mount(root, ctx);
  else if (state.page === 'vault') vault.mount(root, ctx);
  else if (state.page === 'open') viewer.mountOpen(root, ctx);
  else if (state.page === 'guide') mountGuide(root, ctx);
  else if (state.page === 'viewer') viewer.mountViewer(root, ctx, state.txid);
  else if (state.page === 'privacy' || state.page === 'security' || state.page === 'terms') mountLegal(root, ctx, state.page);
}

function route({keepScroll = false} = {}) {
  const routeInfo = parseLocation();
  const key = routeInfo.page === 'viewer' ? `viewer:${routeInfo.txid}` : routeInfo.page;
  const changed = state.routeKey !== key;
  state.page = routeInfo.page;
  state.txid = routeInfo.txid;
  state.routeKey = key;
  document.body.classList.toggle('landing-mode', routeInfo.page === 'landing');
  document.body.classList.toggle('explorer-mode', routeInfo.page === 'viewer');
  renderShell(routeInfo, routeInfo.page);
  mountCurrentPage();
  if (changed && !keepScroll) window.scrollTo({top: 0, behavior: 'instant'});
  closeSidebar();
}

function remountCurrentPage() {
  const current = parseLocation();
  state.page = current.page; state.txid = current.txid;
  document.body.classList.toggle('landing-mode', current.page === 'landing');
  document.body.classList.toggle('explorer-mode', current.page === 'viewer');
  renderShell(current, current.page);
  mountCurrentPage();
}

// ---------------------------------------------------------------------------
// Theme + language
// ---------------------------------------------------------------------------
function applyTheme(theme) {
  const next = theme === 'light' ? 'light' : 'dark';
  document.documentElement.dataset.theme = next;
  for (const id of ['theme-icon', 'landing-theme-icon']) {
    const use = document.getElementById(id);
    if (use) use.setAttribute('href', next === 'dark' ? '#sun' : '#moon');
  }
  try { localStorage.setItem('kaspacell-theme', next); } catch {}
}

function initTheme() {
  let stored = null;
  try { stored = localStorage.getItem('kaspacell-theme'); } catch {}
  applyTheme(stored || 'dark');
}

function syncLandingChrome() {
  const languageButton = document.getElementById('landing-language');
  if (languageButton) languageButton.textContent = getLanguage() === 'pt' ? 'EN' : 'PT';
}

function toggleTheme() {
  applyTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
}

function applyLanguageToShell() {
  applyStaticTranslations();
  syncLandingChrome();
  const select = document.getElementById('language');
  if (select) select.value = getLanguage();
  renderTopbar();
  const current = parseLocation();
  renderShell(current, current.page);
}

// ---------------------------------------------------------------------------
// Wallet UI
// ---------------------------------------------------------------------------
function updateTopbar() {
  const button = document.getElementById('connect-button');
  const label = document.getElementById('connect-label');
  if (!button || !label) return;
  if (state.wallet) {
    button.classList.add('is-connected');
    button.innerHTML = `<span class="connect-dot"></span><span id="connect-label"></span>`;
    document.getElementById('connect-label').textContent = shortAddress(state.wallet.address, 6, 4);
    button.setAttribute('aria-label', `${state.wallet.name} · ${state.wallet.address}`);
  } else {
    button.classList.remove('is-connected');
    button.innerHTML = `<svg aria-hidden="true"><use href="#wallet"/></svg><span id="connect-label"></span>`;
    document.getElementById('connect-label').textContent = state.connecting ? t('connecting') : t('connect');
    button.setAttribute('aria-label', t('connect'));
  }
}
const renderTopbar = updateTopbar;

function updateBalanceDom() {
  if (!state.snapshot) return;
  const balance = `${cell.sompiToKas(state.snapshot.balanceSompi)} KAS`;
  for (const node of document.querySelectorAll('.account-strip .balance-pill b')) node.textContent = balance;
}

const dialog = () => document.getElementById('wallet-dialog');

function walletDialogHTML() {
  const detected = new Map(detectWallets().map((wallet) => [wallet.id, wallet]));
  if (state.wallet) {
    const wallet = state.wallet;
    const balance = state.snapshot ? `${cell.sompiToKas(state.snapshot.balanceSompi)} KAS` : t('walletBalanceReading');
    return `<div class="dialog-head"><span class="eyebrow">WALLET / TESTNET-10</span><button type="button" class="icon-button dialog-close" data-close-dialog aria-label="${esc(t('vaultClose'))}">${icon('close-icon')}</button></div>
      <h3>${esc(t('walletConnectedAs'))}</h3>
      <div class="wallet-account" style="margin-top:14px">
        <div class="account-avatar" aria-hidden="true">${esc(wallet.name.slice(0, 1))}</div>
        <div class="account-main"><strong>${esc(wallet.name)}</strong><code>${esc(wallet.address)}</code><div class="small" style="margin-top:3px"><b style="color:var(--teal)">${esc(balance)}</b></div></div>
      </div>
      <div class="wallet-options">
        <button type="button" class="wallet-option" data-disconnect-wallet><span class="w-symbol">${icon('icon-external')}</span><span class="w-text"><strong>${esc(t('disconnect'))}</strong><small>${esc(shortAddress(wallet.address, 10, 6))}</small></span></button>
      </div>
      <p class="dialog-feedback">${state.walletError ? esc(state.walletError) : ''}</p>
      <p class="dialog-footer">${t('walletFooter')}</p>`;
  }
  const options = KNOWN_WALLETS.map((known) => {
    const wallet = detected.get(known.id);
    const connecting = state.connecting === known.id;
    if (!wallet) return `<button type="button" class="wallet-option" disabled><span class="w-symbol">${esc(known.symbol)}</span><span class="w-text"><strong>${esc(known.name)}</strong><small>${esc(t('walletNotDetected'))}</small></span><span class="w-tag">${esc(t('walletNotDetected'))}</span></button>`;
    return `<button type="button" class="wallet-option" data-connect-wallet="${esc(known.id)}" ${state.connecting ? 'disabled' : ''}><span class="w-symbol">${esc(known.symbol)}</span><span class="w-text"><strong>${esc(known.name)}</strong><small>${connecting ? esc(t('connecting')) : esc(t('walletOptionHint'))}</small></span>${connecting ? '<span class="spinner"></span>' : '<span class="w-dot"></span>'}</button>`;
  }).join('');
  return `<div class="dialog-head"><span class="eyebrow">WALLET / TESTNET-10</span><button type="button" class="icon-button dialog-close" data-close-dialog aria-label="${esc(t('vaultClose'))}">${icon('close-icon')}</button></div>
    <h3>${esc(t('walletTitle'))}</h3>
    <p class="dialog-desc">${esc(t('walletDesc'))}</p>
    <div class="wallet-options">${options}</div>
    <p class="dialog-feedback" role="alert">${state.walletError ? esc(state.walletError) : ''}</p>
    <p class="dialog-footer">${t('walletFooter')}</p>`;
}

function renderWalletDialog() {
  const node = dialog();
  if (!node) return;
  node.innerHTML = walletDialogHTML();
}

function openWalletDialog() {
  const node = dialog();
  if (!node) return;
  state.walletError = null;
  renderWalletDialog();
  if (!node.open) node.showModal();
}

function closeWalletDialog() {
  const node = dialog();
  if (node?.open) node.close();
}

function handleWalletInvalidated() {
  const message = t('walletInvalidated');
  clearWallet(message);
  const node = dialog();
  if (node) { renderWalletDialog(); if (!node.open) node.showModal(); }
  toast(message);
}

function clearWallet(message = null) {
  try { state.wallet?.disconnect(); } catch {}
  state.wallet = null; state.snapshot = null; state.subscription = null; state.walletError = message; state.connecting = null;
  vault.resetVault();
  library.resetLibraryState();
  updateTopbar();
  const node = dialog();
  if (node?.open) renderWalletDialog();
  remountCurrentPage();
  ctx.refreshNavCount?.();
}

async function connect(id) {
  if (state.connecting) return;
  state.connecting = id; state.walletError = null;
  renderWalletDialog(); updateTopbar();
  let connected = null;
  try {
    const wallet = detectWallets().find((item) => item.id === id);
    if (!wallet) throw Error(t('walletNotFound'));
    connected = await connectWallet(wallet, {onInvalidate: handleWalletInvalidated});
    if (state.connecting !== id) { connected.disconnect(); return; }
    state.wallet = connected;
    state.connecting = null; state.walletError = null; state.snapshot = null; state.subscription = null;
    vault.resetVault(); library.resetLibraryState();
    updateTopbar();
    renderWalletDialog();
    closeWalletDialog();
    await refreshSubscription().catch(() => {});
    remountCurrentPage();
    toast(t('walletConnectedToast'));
    ctx.refreshBalance().catch(() => {});
    ctx.refreshNavCount?.();
  } catch (error) {
    if (connected) connected.disconnect();
    state.wallet = null; state.snapshot = null; state.connecting = null;
    state.walletError = walletErrorText(error);
    updateTopbar(); renderWalletDialog();
  }
}

function disconnectWallet() {
  clearWallet(null);
  closeWalletDialog();
  toast(t('walletDisconnectedToast'));
}

// ---------------------------------------------------------------------------
// Shared context passed to pages
// ---------------------------------------------------------------------------
async function refreshSubscription() {
  if (!state.wallet) { state.subscription = null; return null; }
  try {
    state.subscription = await catalog.subscription(state.wallet.address);
  } catch {
    state.subscription = null;
  }
  return state.subscription;
}

const ctx = {
  state, getSdk, ensureRpc, resetRpc, refreshSnapshot, refreshSubscription, remountCurrentPage, navigate, canGoBack, goBack, openWalletDialog, toggleTheme,
  async refreshBalance() {
    if (!state.wallet) return;
    try {
      await refreshSnapshot();
      updateBalanceDom();
      if (state.page === 'create' || state.page === 'vault') remountCurrentPage();
    } catch {}
  },
  refreshNavCount() { library.updateNavCount(ctx).catch(() => {}); },
};

// ---------------------------------------------------------------------------
// Shell events
// ---------------------------------------------------------------------------
function bindShellEvents() {
  const navigation = document.getElementById('navigation');
  navigation?.addEventListener('click', (event) => {
    const button = event.target.closest('[data-page]');
    if (!button) return;
    const meta = PAGES[button.dataset.page];
    if (meta) navigate(meta.path);
  });
  document.getElementById('connect-button')?.addEventListener('click', () => openWalletDialog());
  const dialogNode = dialog();
  dialogNode?.addEventListener('click', (event) => {
    if (event.target === dialogNode) return closeWalletDialog();
    if (event.target.closest('[data-close-dialog]')) return closeWalletDialog();
    const connectButton = event.target.closest('[data-connect-wallet]');
    if (connectButton) return connect(connectButton.dataset.connectWallet);
    if (event.target.closest('[data-disconnect-wallet]')) return disconnectWallet();
  });
  dialogNode?.addEventListener('cancel', (event) => { event.preventDefault(); closeWalletDialog(); });
  document.getElementById('menu-button')?.addEventListener('click', () => {
    if (document.body.classList.contains('side-open')) closeSidebar(); else openSidebar();
  });
  document.getElementById('sidebar-scrim')?.addEventListener('click', closeSidebar);
  bindSidebarSwipe();
  document.getElementById('language')?.addEventListener('change', (event) => {
    setLanguage(event.target.value);
    applyLanguageToShell();
    closeSidebar();
    remountCurrentPage();
    ctx.refreshNavCount?.();
  });
  document.getElementById('theme-button')?.addEventListener('click', toggleTheme);
  document.getElementById('landing-theme')?.addEventListener('click', toggleTheme);
  document.getElementById('landing-language')?.addEventListener('click', () => {
    setLanguage(getLanguage() === 'pt' ? 'en' : 'pt');
    applyLanguageToShell();
    remountCurrentPage();
    ctx.refreshNavCount?.();
  });
  document.addEventListener('click', (event) => {
    const link = event.target.closest('a[data-link]');
    if (!link) return;
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const href = link.getAttribute('href') || '';
    if (!href.startsWith('/')) return;
    event.preventDefault();
    closeSidebar();
    navigate(href);
  });
  window.addEventListener('popstate', () => { lastAppPath = null; route(); });
}

// ---------------------------------------------------------------------------
// Boot
// ---------------------------------------------------------------------------
async function init() {
  initLanguage();
  initTheme();
  document.getElementById('language').value = getLanguage();
  applyStaticTranslations();
  syncLandingChrome();
  updateTopbar();
  bindShellEvents();
  getSdk().catch(() => {});
  route();
  ctx.refreshNavCount?.();
}

init();

export {ctx};
