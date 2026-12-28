// "As minhas células": cells published by the connected wallet (catalog) merged with this browser's local list.
import {catalog} from './api.js';
import {t} from './i18n.js';
import {esc, icon, bytesSize, shortTx, shortAddress, timeAgo, toast, copyText, confirmDialog} from './ui.js';
import {loadLocalCells, loadHidden, hideCell, removeLocalCell} from './local.js';
import {downloadCopyFromArchive} from './backup.js';

const state = {query: '', filter: 'all', catalogEntries: [], localEntries: [], loading: false, error: null, loadedFor: null};

function linkFor(txid) { return `${location.origin}/c/${txid}`; }

function kindOf(entry) {
  if (entry.kind === 'page') return 'page';
  if (entry.kind === 'album' || entry.kind === 'share') return 'album';
  if ((entry.mime || '').startsWith('image/')) return 'image';
  if (entry.mime === 'application/pdf') return 'pdf';
  return 'file';
}
function kindLabel(entry) {
  if (entry.kind === 'share') return t('kindSharedAlbum');
  const kind = kindOf(entry);
  return t(kind === 'page' ? 'kindPage' : kind === 'album' ? 'kindAlbum' : kind === 'image' ? 'kindImage' : kind === 'pdf' ? 'kindPdf' : 'kindFile');
}
function iconFor(entry) {
  const kind = kindOf(entry);
  return kind === 'page' ? 'icon-note' : kind === 'album' ? 'icon-album' : kind === 'image' ? 'icon-image' : 'icon-file';
}

function merged() {
  const map = new Map();
  for (const entry of state.localEntries) map.set(entry.txid, {...entry, _source: 'local'});
  for (const entry of state.catalogEntries) {
    if (entry.kind === 'vault') continue;
    map.set(entry.txid, {...(map.get(entry.txid) || {}), ...entry, _source: 'catalog'});
  }
  const hidden = new Set(loadHidden());
  return [...map.values()].filter((entry) => !hidden.has(entry.txid)).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
}

function filtered() {
  const query = state.query.trim().toLowerCase();
  return merged().filter((entry) => {
    const kind = kindOf(entry);
    if (state.filter !== 'all' && kind !== state.filter) return false;
    if (query && !`${entry.title || ''} ${entry.txid || ''} ${entry.mime || ''}`.toLowerCase().includes(query)) return false;
    return true;
  });
}

function cardHTML(entry) {
  const kind = kindOf(entry);
  const cells = Number(entry.cells) || 1;
  const txid = entry.txid;
  const source = entry._source === 'local' ? t('cellsBadgeLocal') : t('cellsBadgeCatalog');
  return `<article class="cell-card" data-txid="${esc(txid)}">
    <div class="cell-icon" aria-hidden="true">${icon(iconFor(entry))}</div>
    <div class="cell-body">
      <h3>${esc(entry.title || kindLabel(entry))}</h3>
      <div class="cell-meta">
        <span>${esc(kindLabel(entry))}</span><span class="sep">·</span>
        <span>${esc(bytesSize(entry.size || 0))}</span><span class="sep">·</span>
        <span>${esc(cells === 1 ? t('cellsCountOne') : t('cellsCountLabel', {n: cells}))}</span><span class="sep">·</span>
        <span>${esc(timeAgo(entry.createdAt || Date.now()))}</span><span class="sep">·</span>
        <span>${esc(source)}</span>
      </div>
      <div class="cell-txid" title="${esc(txid)}">${esc(txid)}</div>
      <div class="cell-actions">
        <a class="primary small-btn" href="/c/${esc(txid)}" data-link>${icon('icon-eye')} ${t('actionOpen')}</a>
        <button type="button" class="secondary small-btn" data-copy="${esc(txid)}">${icon('copy')} ${t('actionCopy')}</button>
        <button type="button" class="secondary small-btn" data-backup="${esc(txid)}" data-title="${esc(entry.title || '')}">${icon('icon-download')} ${t('actionDownload')}</button>
        <button type="button" class="text-btn" data-hide="${esc(txid)}">${t('actionHide')}</button>
      </div>
    </div>
  </article>`;
}

function listHTML(ctx) {
  if (state.loading && !merged().length) {
    return `<div class="empty-state"><span class="spinner"></span><p>${t('metricsEstimating')}</p></div>`;
  }
  const entries = filtered();
  if (!entries.length) {
    const all = merged().length;
    if (!all) {
      return `<div class="empty-state">${icon('grid')}<h3>${t('cellsEmptyTitle')}</h3><p>${t('cellsEmptyBody')}</p><a class="primary small-btn" href="/criar" data-link>${icon('icon-plus')} ${t('cellsEmptyCta')}</a></div>`;
    }
    return `<div class="empty-state">${icon('icon-search')}<p>${t('cellsNoMatch')}</p></div>`;
  }
  return `<div class="library-grid">${entries.map(cardHTML).join('')}</div>`;
}

function accountHTML(ctx) {
  const wallet = ctx.state.wallet;
  if (!wallet) {
    return `<div class="access-note">${icon('wallet')}<div><strong>${t('cellsConnectNoteTitle')}</strong><p class="small" style="margin:3px 0 0">${t('cellsConnectNoteBody')}</p></div><div class="btn-row"><button type="button" class="secondary small-btn" data-open-wallet>${icon('wallet')} ${t('connectPromptBtn')}</button></div></div>`;
  }
  const count = merged().length;
  return `<div class="account-strip">
    <div class="account-avatar" aria-hidden="true">${esc(wallet.name.slice(0, 1))}</div>
    <div class="account-main"><strong>${esc(wallet.name)} · ${t('walletConnectedAs')}</strong><code>${esc(wallet.address)}</code></div>
    <div class="account-side"><span class="balance-pill"><b>${esc(count === 1 ? t('cellsCountOne') : t('cellsCountLabel', {n: count}))}</b></span></div>
  </div>`;
}

function shellHTML(ctx) {
  return `<div class="cells-page">
    <div class="page-intro">
      <div><span class="eyebrow">${t('cellsEyebrow')}</span><h1>${t('cellsTitle')}</h1><p>${t('cellsIntro')}</p></div>
      <div class="intro-actions"><a class="primary" href="/criar" data-link>${icon('icon-plus')} ${t('navCreate')}</a></div>
    </div>
    ${accountHTML(ctx)}
    ${state.error ? `<div class="access-note"><div><strong>${t('errCatalog')}</strong><p class="small" style="margin:3px 0 0">${esc(state.error)}</p></div></div>` : ''}
    <div class="library-toolbar">
      <div class="list-toolbar"><input id="library-search" type="search" placeholder="${esc(t('cellsSearch'))}" aria-label="${esc(t('cellsSearch'))}" value="${esc(state.query)}" autocomplete="off"></div>
      <div class="filter-pills" role="group">
        ${[['all', 'filterAll'], ['page', 'filterPages'], ['image', 'filterImages'], ['album', 'filterAlbums'], ['file', 'filterFiles']].map(([id, key]) => `<button type="button" data-filter="${id}" aria-pressed="${state.filter === id}">${t(key)}</button>`).join('')}
      </div>
    </div>
    <div id="library-list">${listHTML(ctx)}</div>
  </div>`;
}

function paintList(root, ctx) {
  const container = root.querySelector('#library-list');
  if (container) container.innerHTML = listHTML(ctx);
  const account = root.querySelector('.account-strip');
  if (account && ctx.state.wallet) {
    const count = merged().length;
    const pill = account.querySelector('.balance-pill b');
    if (pill) pill.textContent = count === 1 ? t('cellsCountOne') : t('cellsCountLabel', {n: count});
  }
}

async function load(root, ctx) {
  state.localEntries = loadLocalCells();
  const owner = ctx.state.wallet?.address || null;
  state.loadedFor = owner;
  state.error = null;
  if (owner) {
    state.loading = true;
    try {
      const result = await catalog.list(owner);
      if (state.loadedFor !== owner) return;
      state.catalogEntries = Array.isArray(result?.cells) ? result.cells : [];
    } catch (error) {
      if (state.loadedFor !== owner) return;
      state.catalogEntries = [];
      state.error = error.message || String(error);
    }
    state.loading = false;
  } else {
    state.catalogEntries = [];
    state.loading = false;
  }
  if (root.isConnected && ctx.state.page === 'cells') {
    // Re-render only the dynamic parts; the outer shell was rendered on mount.
    const dynamic = root.querySelector('#library-list');
    if (dynamic) paintList(root, ctx);
    else mount(root, ctx);
  }
}

export function mount(root, ctx) {
  state.localEntries = loadLocalCells();
  root.innerHTML = shellHTML(ctx);
  paintList(root, ctx);

  root.onclick = async (event) => {
    const target = event.target.closest('button');
    if (target && root.contains(target)) {
      if (target.dataset.openWallet !== undefined) return ctx.openWalletDialog();
      if (target.dataset.filter) { state.filter = target.dataset.filter; setPressed(root, '[data-filter]', 'filter', state.filter); return paintList(root, ctx); }
      if (target.dataset.copy) {
        const ok = await copyText(linkFor(target.dataset.copy));
        if (ok) { toast(t('linkCopied')); target.innerHTML = `${icon('copy')} ${t('copied')}`; setTimeout(() => { if (target.isConnected) target.innerHTML = `${icon('copy')} ${t('actionCopy')}`; }, 1500); }
        return;
      }
      if (target.dataset.backup) {
        const original = target.innerHTML;
        target.disabled = true; target.innerHTML = `<span class="spinner"></span>`;
        try { await downloadCopyFromArchive(target.dataset.backup, target.dataset.title || 'celula'); toast(t('copyDownloaded')); }
        catch (error) { toast(error.message || t('errCatalog')); }
        finally { if (target.isConnected) { target.disabled = false; target.innerHTML = original; } }
        return;
      }
      if (target.dataset.hide) {
        const ok = await confirmDialog({message: t('removeConfirm'), confirmLabel: t('actionHide')});
        if (!ok) return;
        hideCell(target.dataset.hide);
        removeLocalCell(target.dataset.hide);
        state.localEntries = loadLocalCells();
        state.catalogEntries = state.catalogEntries.filter((entry) => entry.txid !== target.dataset.hide);
        paintList(root, ctx);
        toast(t('hideToast'));
        ctx.refreshNavCount?.();
        return;
      }
    }
  };

  root.oninput = (event) => {
    if (event.target.id === 'library-search') { state.query = event.target.value; paintList(root, ctx); }
  };

  load(root, ctx);
}

function setPressed(root, selector, dataKey, value) {
  for (const button of root.querySelectorAll(selector)) button.setAttribute('aria-pressed', String(button.dataset[dataKey] === value));
}

export async function updateNavCount(ctx) {
  const badge = document.getElementById('nav-cells-count');
  if (!badge) return;
  const local = loadLocalCells();
  const hidden = new Set(loadHidden());
  let ids = new Set(local.map((entry) => entry.txid).filter((txid) => !hidden.has(txid)));
  if (ctx.state.wallet) {
    try {
      const result = await catalog.list(ctx.state.wallet.address);
      for (const entry of result?.cells || []) if (entry.kind !== 'vault' && !hidden.has(entry.txid)) ids.add(entry.txid);
    } catch {}
  }
  badge.textContent = String(ids.size);
  badge.hidden = ids.size === 0;
  return ids.size;
}

export function resetLibraryState() { state.catalogEntries = []; state.loadedFor = null; state.error = null; }
