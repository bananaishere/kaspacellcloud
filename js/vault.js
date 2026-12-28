// "Cofre": private notes, expenses, bookmarks and files (with albums). Content is encrypted in the browser
// with a password-derived key and published as vault cells; the catalog lists vault entries by wallet address.
import * as cell from './cell.js';
import * as vaultCrypto from './vault-crypto.js';
import {catalog} from './api.js';
import {t, getLanguage} from './i18n.js';
import {esc, icon, bytesSize, shortTx, timeAgo, toast, copyText} from './ui.js';
import {publishSteps} from './publish.js';
import {downloadBlob, loadLocalVault, addLocalVault, addLocalCell} from './local.js';
import {optimizeImage} from './images.js';
import {PER_PUBLICATION_SOMPI, TREASURY_ADDRESS, formatKasFixed, isSubscriptionActive} from './pricing.js';
import {planBoxHTML, handlePlanClick, planUIKey, getPlanSelection} from './plan-ui.js';
import {walletErrorText} from './wallet.js';

const CATEGORY_KEYS = {food: 'catFood', home: 'catHome', transport: 'catTransport', health: 'catHealth', leisure: 'catLeisure', work: 'catWork', shopping: 'catShopping', other: 'catOther'};
const CURRENCY_SUGGESTIONS = ['EUR', 'USD', 'GBP', 'BRL', 'KAS', 'BTC', 'USDT'];

function todayISO() { const now = new Date(); return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`; }
function blankExpense() { return {amount: '', currency: 'EUR', date: todayISO(), place: '', category: 'other', note: ''}; }
const categoryLabel = (code) => (CATEGORY_KEYS[code] ? t(CATEGORY_KEYS[code]) : String(code || ''));
function parseAmount(value) { const number = Number(String(value ?? '').replace(',', '.').trim()); return Number.isFinite(number) ? number : NaN; }
function formatNumber(value, currency) {
  const fiat = ['EUR', 'USD', 'GBP', 'BRL'].includes(String(currency).toUpperCase());
  const options = fiat ? {minimumFractionDigits: 2, maximumFractionDigits: 2} : {maximumFractionDigits: Math.abs(value) < 1 ? 8 : 2};
  try { return Number(value).toLocaleString(getLanguage() === 'en' ? 'en-GB' : 'pt-PT', options); } catch { return String(value); }
}
function formatAmount(amount, currency) { const value = parseAmount(amount); return `${Number.isFinite(value) ? formatNumber(value, currency) : amount} ${currency || ''}`.trim(); }
function shortHost(url) { try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return String(url || '').slice(0, 40); } }

const state = {
  owner: null, entries: [], loading: false, loadingError: null,
  key: null, unlocked: false, creating: false, deriving: false, passwordError: null,
  mode: 'idle',
  noteDraft: {title: '', text: ''}, expenseDraft: blankExpense(), bookmarkDraft: {title: '', url: '', note: ''},
  receiptFile: null,
  shareAlbum: null, shareDraft: {title: '', description: '', password: '', confirm: ''},
  pendingFile: null, pendingAlbum: '',
  metaByTxid: {}, hydrating: false, hydrateToken: 0,
  filter: 'all', albumFilter: null,
  estimate: {status: 'empty'}, estimateTimer: 0, estimateSeq: 0,
  publishing: false, steps: null, stepStates: {}, result: null, resume: null, busyItem: null,
};

export function resetVault() {
  state.hydrateToken++;
  state.owner = null; state.entries = []; state.loading = false; state.loadingError = null;
  state.key = null; state.unlocked = false; state.creating = false; state.deriving = false; state.passwordError = null;
  state.mode = 'idle'; state.noteDraft = {title: '', text: ''}; state.expenseDraft = blankExpense(); state.bookmarkDraft = {title: '', url: '', note: ''};
  state.receiptFile = null; state.shareAlbum = null; state.shareDraft = {title: '', description: '', password: '', confirm: ''};
  state.pendingFile = null; state.pendingAlbum = '';
  state.metaByTxid = {}; state.hydrating = false; state.filter = 'all'; state.albumFilter = null;
  state.estimate = {status: 'empty'}; state.publishing = false; state.steps = null; state.stepStates = {}; state.result = null; state.resume = null; state.busyItem = null;
}

function vaultErrorText(error) {
  const code = error?.code || '';
  if (code === 'VAULT_WRONG_PASSWORD') return t('vaultWrongPassword');
  if (code === 'WEAK_PASSWORD') return t('vaultPasswordShort');
  if (code === 'INVALID_AMOUNT') return t('vaultAmountInvalid');
  if (code === 'INVALID_URL') return t('vaultUrlInvalid');
  if (code === 'FILE_TOO_LARGE') return t('errFileTooBig');
  if (code === 'NO_FUNDS') return t('errNoFunds');
  if (code === 'TRANSACTION_TOO_LARGE') return t('errTxTooLarge');
  if (code === 'TX_NOT_ACCEPTED') return t('errTxNotAccepted');
  if (code === 'WALLET_TIMEOUT') return t('walletTimeout');
  if (code === 'SIGNATURE_IN_PROGRESS') return t('walletSignatureBusy');
  if (error?.source === 'wallet' || code === 4001) return walletErrorText(error);
  const message = String(error?.message || error || '');
  const lower = message.toLowerCase();
  if (error?.code === 4001 || /cancel|reject|denied|recus|user.*(abort|declin)/.test(lower)) return t('walletErrorCanceled');
  return message || t('vaultError');
}

function metaOf(entry) {
  const base = {kind: entry.kind, name: entry.name || '', mime: entry.mime || 'application/octet-stream', created: entry.created};
  if (entry.kind === 'file') return {...base, size: entry.size ?? (entry.data?.length || 0), album: entry.album || ''};
  if (entry.kind === 'bookmark') return {...base, url: entry.url || '', note: entry.note || ''};
  if (entry.kind === 'expense') return {...base, amount: entry.amount || '', currency: entry.currency || 'EUR', date: entry.date || '', place: entry.place || '', category: entry.category || 'other', note: entry.note || '', receiptTxid: entry.receiptTxid || null};
  return {...base};
}

function ownerEntries(owner) {
  const map = new Map();
  for (const entry of loadLocalVault()) if (!entry.owner || entry.owner === owner) map.set(entry.txid, {...entry, _source: 'local'});
  for (const entry of state.entries) map.set(entry.txid, {...(map.get(entry.txid) || {}), ...entry, _source: entry._source || 'catalog'});
  return [...map.values()].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
}

async function refreshEntries(root, ctx) {
  const owner = ctx.state.wallet?.address;
  if (!owner) return;
  let remote = [];
  let error = null;
  try {
    const result = await catalog.list(owner);
    remote = (result?.cells || []).filter((entry) => entry.kind === 'vault');
  } catch (err) { error = err.message || String(err); }
  if (state.owner !== owner) return;
  state.entries = remote.map((entry) => ({...entry, _source: 'catalog'}));
  state.loadingError = error;
  state.loading = false;
  if (root.isConnected && ctx.state.page === 'vault') render(root, ctx);
}

// ---------------------------------------------------------------------------
// Item loading / decryption
// ---------------------------------------------------------------------------
async function loadCellPayload(ctx, txid) {
  const archived = await catalog.archived(txid).catch(() => null);
  if (archived?.json) {
    const sdk = await ctx.getSdk();
    return cell.verifySignedTransaction(sdk, txid, archived.json);
  }
  const tx = await cell.fetchTransaction(txid);
  if (!tx) throw new cell.CellError('NOT_FOUND', t('viewerNotFoundBody'));
  return cell.transactionPayload(tx);
}

async function decryptByTxid(ctx, txid, key) {
  const payload = await loadCellPayload(ctx, txid);
  const parsed = cell.parseCell(payload);
  let iv, ciphertext;
  if (parsed?.type === 'vault') {
    iv = parsed.iv; ciphertext = parsed.ciphertext;
  } else if (parsed?.type === 'vault-manifest') {
    const chunks = await Promise.all(parsed.manifest.chunks.map(async (chunk) => {
      try { return await loadCellPayload(ctx, chunk.txid); } catch { throw new cell.CellError('CHUNKS_UNAVAILABLE', t('viewerMissingChunksTitle')); }
    }));
    ciphertext = await cell.verifyFile(parsed.manifest, chunks);
    iv = cell.hexToBytes(parsed.manifest.iv);
  } else {
    throw new cell.CellError('NOT_VAULT', t('vaultOwnerWrong'));
  }
  return vaultCrypto.decryptVaultEntry(key, iv, ciphertext);
}

async function hydrate(root, ctx) {
  if (state.hydrating || !state.unlocked || !state.key || !state.owner) return;
  state.hydrating = true;
  const token = ++state.hydrateToken;
  const owner = state.owner;
  try {
    for (const entry of ownerEntries(owner)) {
      if (state.metaByTxid[entry.txid]) continue;
      if (!state.unlocked || state.owner !== owner || token !== state.hydrateToken) break;
      try {
        const decoded = await decryptByTxid(ctx, entry.txid, state.key);
        state.metaByTxid[entry.txid] = metaOf(decoded);
        if (root.isConnected && ctx.state.page === 'vault') paintDynamic(root, ctx);
      } catch (error) {
        if (error?.code === 'VAULT_WRONG_PASSWORD') break;
      }
    }
  } finally {
    state.hydrating = false;
    if (root.isConnected && ctx.state.page === 'vault' && token === state.hydrateToken) paintDynamic(root, ctx);
  }
}

async function openItem(root, ctx, txid) {
  if (!state.unlocked || !state.key || state.busyItem) return;
  state.busyItem = txid;
  paintDynamic(root, ctx);
  try {
    const entry = await decryptByTxid(ctx, txid, state.key);
    state.metaByTxid[txid] = metaOf(entry);
    if (entry.kind === 'expense' && entry.receiptTxid) {
      try {
        const receipt = await decryptByTxid(ctx, entry.receiptTxid, state.key);
        if (receipt.kind === 'file' && receipt.data instanceof Uint8Array) entry.receipt = receipt;
      } catch {}
    }
    showItemDialog(entry, txid);
  } catch (error) {
    toast(vaultErrorText(error), {duration: 4200});
  } finally {
    state.busyItem = null;
    if (root.isConnected) paintDynamic(root, ctx);
  }
}

function showItemDialog(entry, txid) {
  const host = document.getElementById('vault-dialog-host');
  if (!host) return;
  host.innerHTML = '';
  const dialog = document.createElement('dialog');
  dialog.className = 'vault-dialog';
  let url = null;
  let receiptUrl = null;
  let body = '';
  const closeButton = `<button type="button" class="icon-btn" data-close aria-label="${esc(t('vaultClose'))}">${icon('close-icon')}</button>`;
  if (entry.kind === 'note') {
    body = `<div class="vault-item-text">${esc(entry.text || '')}</div><div class="btn-row">${copyButtonHTML('vault-copy-note', t('vaultCopyText'))}</div>`;
  } else if (entry.kind === 'expense') {
    const rows = [];
    if (entry.date) rows.push(`<dt>${t('fDate')}</dt><dd>${esc(entry.date)}</dd>`);
    if (entry.place) rows.push(`<dt>${t('fPlace')}</dt><dd>${esc(entry.place)}</dd>`);
    rows.push(`<dt>${t('fCategory')}</dt><dd>${esc(categoryLabel(entry.category))}</dd>`);
    let receiptHTML = '';
    if (entry.receipt) {
      const receipt = entry.receipt;
      receiptUrl = URL.createObjectURL(new Blob([receipt.data], {type: receipt.mime || 'application/octet-stream'}));
      const isImage = (receipt.mime || '').startsWith('image/');
      receiptHTML = `<div class="receipt-preview"><div class="tiny" style="margin-bottom:6px">${esc(t('receiptLabel'))}${receipt.name ? ' · ' + esc(receipt.name) : ''}</div>${isImage ? `<img src="${receiptUrl}" alt="${esc(t('receiptLabel'))}">` : `<p class="small">${esc(receipt.name || '')}</p>`}<div class="btn-row" style="margin-top:8px"><a class="secondary small-btn" href="${receiptUrl}" download="${esc(receipt.name || 'recibo.jpg')}">${icon('icon-download')} ${t('receiptDownload')}</a></div></div>`;
    } else if (entry.receiptTxid) {
      receiptHTML = `<p class="tiny">${esc(t('receiptMissing'))}</p>`;
    }
    body = `<div class="vault-detail"><div class="detail-amount">${esc(formatNumber(parseAmount(entry.amount) || 0, entry.currency))}<small>${esc(entry.currency)}</small></div><dl>${rows.join('')}</dl>${entry.note ? `<div class="detail-note">${esc(entry.note)}</div>` : ''}${receiptHTML}</div>`;
  } else if (entry.kind === 'bookmark') {
    body = `<div class="vault-detail"><div class="detail-link"><a href="${esc(entry.url)}" target="_blank" rel="noopener">${esc(entry.url)}</a></div>${entry.note ? `<div class="detail-note">${esc(entry.note)}</div>` : ''}<div class="btn-row">${copyButtonHTML('vault-copy-link', t('copyLink'))}<a class="secondary small-btn" href="${esc(entry.url)}" target="_blank" rel="noopener">${icon('icon-external')} ${t('vaultOpenLink')}</a></div></div>`;
  } else if ((entry.mime || '').startsWith('image/')) {
    url = URL.createObjectURL(new Blob([entry.data], {type: entry.mime}));
    body = `<img src="${url}" alt="${esc(entry.name)}">`;
  } else if (entry.mime === 'application/pdf') {
    url = URL.createObjectURL(new Blob([entry.data], {type: 'application/pdf'}));
    body = `<iframe src="${url}" title="${esc(entry.name)}"></iframe>`;
  } else {
    body = `<p class="small">${esc(t('viewerSimpleFile'))}</p>`;
  }
  const canDownload = entry.kind === 'file';
  const title = entry.kind === 'expense' ? (entry.place || entry.name || t('vaultItemExpense')) : entry.kind === 'bookmark' ? (entry.name || shortHost(entry.url)) : (entry.name || t('vaultItemNote'));
  dialog.innerHTML = `<div class="dialog-head"><strong>${esc(title)}</strong>${closeButton}</div>
    <div class="dialog-body">${body}
      <div class="btn-row">${canDownload ? `<button type="button" class="primary small-btn" data-download>${icon('icon-download')} ${t('vaultDownload')}</button>` : ''}<button type="button" class="secondary small-btn" data-close>${t('vaultClose')}</button></div>
    </div>`;
  host.append(dialog);
  const close = () => {
    dialog.close(); dialog.remove();
    for (const value of [url, receiptUrl]) if (value) { try { URL.revokeObjectURL(value); } catch {} }
  };
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) return close();
    if (event.target.closest('[data-close]')) return close();
    if (event.target.closest('[data-download]')) {
      const target = url ? url : URL.createObjectURL(new Blob([entry.data], {type: entry.mime || 'application/octet-stream'}));
      const a = document.createElement('a'); a.href = target; a.download = entry.name || 'ficheiro'; a.click();
      if (!url) setTimeout(() => URL.revokeObjectURL(target), 3000);
      return;
    }
    if (event.target.closest('#vault-copy-note')) { copyText(entry.text || '').then((ok) => { if (ok) toast(t('linkCopied')); }); return; }
    if (event.target.closest('#vault-copy-link')) { copyText(entry.url || '').then((ok) => { if (ok) toast(t('linkCopied')); }); return; }
  });
  dialog.addEventListener('cancel', (event) => { event.preventDefault(); close(); });
  dialog.showModal();
}
function copyButtonHTML(id, label) { return `<button type="button" class="secondary small-btn" id="${id}">${icon('copy')} ${esc(label)}</button>`; }

// ---------------------------------------------------------------------------
// Lock / unlock
// ---------------------------------------------------------------------------
async function submitLockForm(root, ctx) {
  if (state.deriving) return;
  const password = root.querySelector('#vault-password')?.value || '';
  const confirm = root.querySelector('#vault-password2')?.value || '';
  state.passwordError = null;
  const creating = state.creating || ownerEntries(state.owner || '').length === 0;
  if (creating && password.length < 8) { state.passwordError = t('vaultPasswordShort'); return render(root, ctx); }
  if (creating && password !== confirm) { state.passwordError = t('vaultPasswordMismatch'); return render(root, ctx); }
  state.deriving = true;
  render(root, ctx);
  try {
    const key = await vaultCrypto.deriveVaultKey(password, ctx.state.wallet.address);
    if (!creating) {
      const entries = ownerEntries(ctx.state.wallet.address);
      if (entries.length) {
        try {
          const meta = await decryptByTxid(ctx, entries[0].txid, key);
          state.metaByTxid[entries[0].txid] = metaOf(meta);
        } catch (error) {
          if (error?.code === 'VAULT_WRONG_PASSWORD') { state.passwordError = t('vaultWrongPassword'); state.deriving = false; return render(root, ctx); }
        }
      }
    }
    state.key = key;
    state.unlocked = true;
    state.creating = false;
  } catch (error) {
    state.passwordError = vaultErrorText(error);
  } finally {
    state.deriving = false;
  }
  render(root, ctx);
}

function lock(root, ctx) {
  state.hydrateToken++;
  state.key = null; state.unlocked = false; state.mode = 'idle'; state.pendingFile = null; state.pendingAlbum = '';
  state.noteDraft = {title: '', text: ''}; state.expenseDraft = blankExpense(); state.bookmarkDraft = {title: '', url: '', note: ''};
  state.receiptFile = null; state.shareAlbum = null; state.shareDraft = {title: '', description: '', password: '', confirm: ''};
  state.steps = null; state.stepStates = {}; state.result = null; state.resume = null; state.estimate = {status: 'empty'}; state.passwordError = null;
  state.metaByTxid = {}; state.hydrating = false; state.filter = 'all'; state.albumFilter = null;
  render(root, ctx);
}

// ---------------------------------------------------------------------------
// Compose + estimate
// ---------------------------------------------------------------------------
function draftEntry() {
  const created = 1700000000000;
  if (state.mode === 'note') {
    const text = String(state.noteDraft.text ?? '');
    if (!text.trim()) return null;
    return {kind: 'note', name: String(state.noteDraft.title || '').trim() || 'Nota', text, created};
  }
  if (state.mode === 'expense') {
    const amount = String(state.expenseDraft.amount ?? '').trim();
    if (!(parseAmount(amount) > 0)) return null;
    const currency = String(state.expenseDraft.currency || 'EUR').trim().toUpperCase() || 'EUR';
    return {kind: 'expense', name: String(state.expenseDraft.place || '').trim() || 'Despesa', amount, currency, date: state.expenseDraft.date || todayISO(), place: state.expenseDraft.place || '', category: state.expenseDraft.category || 'other', note: state.expenseDraft.note || '', created};
  }
  if (state.mode === 'bookmark') {
    const url = vaultCrypto.normalizeBookmarkUrl(state.bookmarkDraft.url);
    if (!url) return null;
    return {kind: 'bookmark', name: String(state.bookmarkDraft.title || '').trim(), url, note: state.bookmarkDraft.note || '', created};
  }
  if (state.mode === 'file' && state.pendingFile) {
    return {kind: 'file', name: state.pendingFile.name, mime: state.pendingFile.mime, data: state.pendingFile.bytes, album: String(state.pendingAlbum || '').trim(), created};
  }
  return null;
}

function shareImageFiles() {
  if (!state.owner || !state.shareAlbum) return [];
  return ownerEntries(state.owner)
    .map((entry) => ({entry, meta: state.metaByTxid[entry.txid]}))
    .filter(({meta}) => meta?.kind === 'file' && meta.album === state.shareAlbum && String(meta.mime || '').startsWith('image/'));
}
function shareAlbumHasFiles() {
  if (!state.owner || !state.shareAlbum) return false;
  return ownerEntries(state.owner).some((entry) => { const meta = state.metaByTxid[entry.txid]; return meta?.kind === 'file' && meta.album === state.shareAlbum; });
}

function draftIssue() {
  if (state.mode === 'bookmark' && String(state.bookmarkDraft.url || '').trim() && !vaultCrypto.normalizeBookmarkUrl(state.bookmarkDraft.url)) return t('vaultUrlInvalid');
  if (state.mode === 'expense' && String(state.expenseDraft.amount || '').trim() && !(parseAmount(state.expenseDraft.amount) > 0)) return t('vaultAmountInvalid');
  if (state.mode === 'share') {
    if (!shareImageFiles().length) return shareAlbumHasFiles() ? t('shareNoImages') : t('shareNoFiles');
    const draft = state.shareDraft;
    if (draft.password && draft.password.length < 8) return t('sharePasswordShort');
    if (draft.confirm && draft.confirm !== draft.password) return t('sharePasswordMismatch');
    if (!String(draft.title || '').trim()) return t('albumNeedTitle');
  }
  return '';
}

function planPending(ctx) {
  return getPlanSelection() === 'monthly' && !isSubscriptionActive(ctx?.state?.subscription);
}

function draftReady() {
  if (state.mode === 'note') return Boolean(String(state.noteDraft.text || '').trim());
  if (state.mode === 'expense') return parseAmount(state.expenseDraft.amount) > 0;
  if (state.mode === 'bookmark') return Boolean(vaultCrypto.normalizeBookmarkUrl(state.bookmarkDraft.url));
  if (state.mode === 'file') return Boolean(state.pendingFile);
  if (state.mode === 'share') {
    const draft = state.shareDraft;
    return Boolean(String(draft.title || '').trim() && draft.password.length >= 8 && draft.confirm === draft.password && shareImageFiles().length);
  }
  return false;
}

function draftEstimate() {
  if (state.mode === 'share') {
    const files = shareImageFiles();
    if (!files.length) return null;
    const lengths = [];
    let byteSize = 0;
    for (const {meta} of files) {
      const size = Math.max(1, Number(meta.size) || 1);
      const estimate = vaultCrypto.estimateVaultPayloads({kind: 'file', name: meta.name || 'foto.jpg', mime: meta.mime || 'image/jpeg', data: new Uint8Array(size), created: 1700000000000});
      lengths.push(...estimate.payloads);
      byteSize += size;
    }
    const metadata = {v: 1, title: String(state.shareDraft.title || '').trim() || 'Album', description: String(state.shareDraft.description || '').trim(), photos: files.map((_, index) => ({txid: (index + 1).toString(16).padStart(64, 'a'), caption: ''}))};
    const metaPlainBytes = vaultCrypto.shareMetaPlainBytes(metadata);
    const shareManifestLength = cell.encodeShare({v: 1, kind: 'share', kdf: 'PBKDF2-SHA256', iterations: vaultCrypto.PBKDF2_ITERATIONS, salt: '0'.repeat(32), meta: '0'.repeat((12 + metaPlainBytes + 16) * 2), created: 1700000000000}).length;
    lengths.push(shareManifestLength);
    return {payloads: lengths, ciphertextBytes: byteSize};
  }
  const entry = draftEntry();
  if (!entry) return null;
  if (state.mode === 'expense' && state.receiptFile) {
    const expense = vaultCrypto.estimateVaultPayloads(entry);
    const receipt = vaultCrypto.estimateVaultPayloads({kind: 'file', name: state.receiptFile.name, mime: state.receiptFile.mime, data: state.receiptFile.bytes, created: 1700000000000});
    return {payloads: [...receipt.payloads, ...expense.payloads], ciphertextBytes: receipt.ciphertextBytes + expense.ciphertextBytes};
  }
  return vaultCrypto.estimateVaultPayloads(entry);
}

async function recomputeEstimate(root, ctx) {
  const seq = ++state.estimateSeq;
  if (!state.unlocked || !ctx.state.wallet) { state.estimate = {status: 'empty'}; paintCompose(root, ctx); return; }
  let est = null;
  try { est = draftEstimate(); } catch (error) { state.estimate = {status: 'error', error}; paintCompose(root, ctx); return; }
  if (!est) { state.estimate = {status: 'empty'}; paintCompose(root, ctx); return; }
  try {
    if (!ctx.state.snapshot) { state.estimate = {status: 'need-wallet', cellsCount: est.payloads.length, ciphertextBytes: est.ciphertextBytes}; paintCompose(root, ctx); return; }
    state.estimate = {status: 'loading', cellsCount: est.payloads.length, ciphertextBytes: est.ciphertextBytes};
    paintCompose(root, ctx);
    const sdk = await ctx.getSdk();
    const chargeAppFee = !isSubscriptionActive(ctx.state.subscription);
    const appFeeSompi = chargeAppFee ? PER_PUBLICATION_SOMPI : 0n;
    let feeSompi = 0n;
    for (let index = 0; index < est.payloads.length; index++) {
      const length = est.payloads[index];
      const plan = cell.estimateCellPlan({
        sdk, address: ctx.state.wallet.address, snapshot: ctx.state.snapshot, payloadBytes: length,
        ...(chargeAppFee && index === 0 ? {appFeeSompi, feeAddress: TREASURY_ADDRESS} : {}),
      });
      feeSompi += BigInt(plan.feeSompi);
    }
    if (seq !== state.estimateSeq) return;
    state.estimate = {
      status: 'ready', feeSompi: feeSompi.toString(), networkFeeSompi: feeSompi.toString(),
      appFeeSompi: appFeeSompi.toString(), totalFeeSompi: (feeSompi + appFeeSompi).toString(),
      cellsCount: est.payloads.length, ciphertextBytes: est.ciphertextBytes,
    };
  } catch (error) {
    if (seq !== state.estimateSeq) return;
    state.estimate = {status: 'error', error};
  }
  paintCompose(root, ctx);
}

function scheduleEstimate(root, ctx) {
  clearTimeout(state.estimateTimer);
  state.estimateTimer = setTimeout(() => { if (root.isConnected) recomputeEstimate(root, ctx); }, 240);
}

function composeEstimateText() {
  const issue = draftIssue();
  if (issue) return issue;
  const est = state.estimate;
  if (est.status === 'ready') {
    const network = est.networkFeeSompi ?? est.feeSompi;
    const app = est.appFeeSompi || '0';
    const total = est.totalFeeSompi ?? (BigInt(network) + BigInt(app)).toString();
    const base = `${cell.sompiToKas(total)} KAS · ${est.cellsCount === 1 ? t('oneTransaction') : est.cellsCount + ' ' + t('metricsCells')}`;
    return BigInt(app) > 0n ? `${base} · ${t('vaultEstimateBreakdown', {network: cell.sompiToKas(network), app: formatKasFixed(app)})}` : base;
  }
  if (est.status === 'loading') return t('metricsEstimating');
  if (est.status === 'error') return vaultErrorText(est.error);
  if (est.status === 'need-wallet') return t('metricsNoWallet');
  return '';
}

// ---------------------------------------------------------------------------
// Publishing
// ---------------------------------------------------------------------------
async function publishVaultItem(root, ctx, kind) {
  if (state.publishing) return;
  if (!state.unlocked || !state.key) { toast(t('vaultNoKey')); return; }
  if (!ctx.state.wallet) { ctx.openWalletDialog(); return; }
  if (planPending(ctx)) { toast(t('planPendingPublish'), {duration: 5200}); return; }
  const createdAt = Date.now();
  let entryData;
  let receiptEntry = null;
  if (kind === 'note') {
    const text = String(state.noteDraft.text ?? '');
    if (!text.trim()) { toast(t('vaultNoteText')); return; }
    entryData = {kind: 'note', name: String(state.noteDraft.title || '').trim() || (t('vaultItemNote') + ' · ' + todayISO()), text, created: createdAt};
  } else if (kind === 'expense') {
    const amount = String(state.expenseDraft.amount ?? '').trim();
    if (!(parseAmount(amount) > 0)) { toast(t('vaultAmountInvalid')); return; }
    entryData = {kind: 'expense', name: String(state.expenseDraft.place || '').trim() || t('vaultItemExpense'), amount, currency: String(state.expenseDraft.currency || 'EUR').trim().toUpperCase() || 'EUR', date: state.expenseDraft.date || todayISO(), place: String(state.expenseDraft.place || '').trim(), category: state.expenseDraft.category || 'other', note: String(state.expenseDraft.note || ''), created: createdAt};
    if (state.receiptFile) receiptEntry = {kind: 'file', name: state.receiptFile.name, mime: state.receiptFile.mime, data: state.receiptFile.bytes, created: createdAt};
  } else if (kind === 'bookmark') {
    const url = vaultCrypto.normalizeBookmarkUrl(state.bookmarkDraft.url);
    if (!url) { toast(t('vaultUrlInvalid')); return; }
    entryData = {kind: 'bookmark', name: String(state.bookmarkDraft.title || '').trim() || shortHost(url), url, note: String(state.bookmarkDraft.note || ''), created: createdAt};
  } else {
    if (!state.pendingFile) { toast(t('errNoFile')); return; }
    entryData = {kind: 'file', name: state.pendingFile.name, mime: state.pendingFile.mime, data: state.pendingFile.bytes, album: String(state.pendingAlbum || '').trim(), created: createdAt};
  }
  state.publishing = true; state.steps = [{id: 'vault-prepare', label: t('vaultEncrypting')}]; state.stepStates = {}; state.result = null;
  paintCompose(root, ctx);
  let receiptSteps = null;
  let finalEntry = entryData;
  if (receiptEntry) {
    try { receiptSteps = (await vaultCrypto.prepareVaultSteps(state.key, receiptEntry)).steps; }
    catch (error) { state.publishing = false; state.steps = null; state.result = {error}; paintCompose(root, ctx); return; }
  }
  let steps = [];
  if (receiptSteps) {
    const receiptParts = receiptSteps.length;
    steps = receiptSteps.map((st, k) => ({id: 'receipt-' + k, label: k < receiptParts - 1 ? t('receiptPart', {i: k + 1, n: receiptParts}) : t('receiptItem'), payload: st.payload}));
    steps.push({
      id: 'vault-item', label: t('stepLabelVault'),
      payload: async (txids) => {
        const receiptTxid = txids[txids.length - 1];
        finalEntry = {...entryData, receiptTxid};
        const encrypted = await vaultCrypto.prepareVaultSteps(state.key, finalEntry);
        return encrypted.steps[0].payload();
      },
    });
  } else {
    let prepared;
    try { prepared = await vaultCrypto.prepareVaultSteps(state.key, entryData); }
    catch (error) { state.publishing = false; state.steps = null; state.result = {error}; paintCompose(root, ctx); return; }
    const total = prepared.steps.length;
    steps = prepared.steps.map((step, index) => ({
      id: step.id,
      label: prepared.mode === 'single' ? t('stepLabelVault') : (index === total - 1 ? t('stepLabelVaultManifest') : t('stepLabelVaultChunk', {i: index + 1, n: total - 1})),
      payload: step.payload,
    }));
  }
  state.steps = steps.map((step) => ({id: step.id, label: step.label}));
  state.stepStates = {};
  paintCompose(root, ctx);
  const metaSize = receiptEntry ? receiptEntry.data.length : 0;
  const resume = state.resume;
  try {
    const outcome = await publishSteps(ctx, steps, {kind: 'vault', title: '', mime: 'application/x-kaspacell-vault', size: metaSize}, (id, stepState, info = {}) => {
      state.stepStates[id] = {state: stepState, txid: info.txid, feeSompi: info.feeSompi};
      paintCompose(root, ctx);
    }, {resume});
    state.resume = null;
    state.result = {txid: outcome.rootTxid, cells: outcome.cells, totalFeeSompi: outcome.totalFeeSompi, networkFeeSompi: outcome.networkFeeSompi, appFeeSompi: outcome.appFeeSompi, totalMs: outcome.totalMs};
    state.metaByTxid[outcome.rootTxid] = metaOf(finalEntry);
    addLocalVault({txid: outcome.rootTxid, owner: outcome.owner, kind: 'vault', cells: outcome.cells, size: metaSize, feeSompi: outcome.totalFeeSompi, createdAt: outcome.createdAt});
    if (kind === 'note') state.noteDraft = {title: '', text: ''};
    else if (kind === 'expense') {
      state.expenseDraft = blankExpense();
      if (state.receiptFile?.url) { try { URL.revokeObjectURL(state.receiptFile.url); } catch {} }
      state.receiptFile = null;
    } else if (kind === 'bookmark') state.bookmarkDraft = {title: '', url: '', note: ''};
    else { state.pendingFile = null; state.pendingAlbum = ''; }
    state.mode = 'idle';
    if (!outcome.registered) toast(t('errCatalog'), {duration: 4200});
    refreshEntries(root, ctx);
  } catch (error) {
    state.resume = error?.partial || null;
    state.result = {error};
  } finally {
    state.publishing = false;
    if (root.isConnected) { paintDynamic(root, ctx); paintCompose(root, ctx); }
    ctx.refreshBalance?.();
  }
}

async function publishShareAlbum(root, ctx) {
  if (state.publishing) return;
  if (!state.unlocked || !state.key) { toast(t('vaultNoKey')); return; }
  if (!ctx.state.wallet) { ctx.openWalletDialog(); return; }
  if (planPending(ctx)) { toast(t('planPendingPublish'), {duration: 5200}); return; }
  const album = state.shareAlbum;
  const files = shareImageFiles();
  if (!files.length) { toast(shareAlbumHasFiles() ? t('shareNoImages') : t('shareNoFiles')); return; }
  const title = String(state.shareDraft.title || '').trim() || album || t('kindAlbum');
  const description = String(state.shareDraft.description || '').trim();
  const password = state.shareDraft.password || '';
  if (password.length < 8) { toast(t('sharePasswordShort')); return; }
  if (password !== state.shareDraft.confirm) { toast(t('sharePasswordMismatch')); return; }
  const createdAt = Date.now();
  state.publishing = true; state.steps = [{id: 'share-prepare', label: t('sharePreparing')}]; state.stepStates = {}; state.result = null;
  paintCompose(root, ctx);
  try {
    const saltHex = vaultCrypto.randomShareSalt();
    const shareKey = await vaultCrypto.deriveShareKey(password, saltHex, vaultCrypto.PBKDF2_ITERATIONS);
    const preparedPhotos = [];
    let albumBytes = 0;
    for (const {entry, meta} of files) {
      const decoded = await decryptByTxid(ctx, entry.txid, state.key);
      if (decoded.kind !== 'file' || !(decoded.data instanceof Uint8Array) || !String(decoded.mime || '').startsWith('image/')) continue;
      const prep = await vaultCrypto.prepareVaultSteps(shareKey, {kind: 'file', name: decoded.name, mime: decoded.mime, data: decoded.data, created: createdAt});
      preparedPhotos.push({name: decoded.name, mime: decoded.mime, steps: prep.steps});
      albumBytes += decoded.data.length;
    }
    if (!preparedPhotos.length) throw new cell.CellError('SHARE_NO_IMAGES', t('shareNoImages'));
    const steps = [];
    const photoEndIndexes = [];
    preparedPhotos.forEach((photo, p) => {
      const count = photo.steps.length;
      photo.steps.forEach((st, k) => {
        const isLast = k === count - 1;
        const label = count === 1 ? t('sharePhotoSingle', {p: p + 1, n: preparedPhotos.length}) : isLast ? t('sharePhotoManifest', {p: p + 1, n: preparedPhotos.length}) : t('sharePhotoPart', {p: p + 1, n: preparedPhotos.length, i: k + 1, m: count - 1});
        steps.push({id: 'share-' + p + '-' + k, label, payload: st.payload});
      });
      photoEndIndexes.push(steps.length - 1);
    });
    steps.push({
      id: 'share-manifest', label: t('shareManifestLabel'),
      payload: async (txids) => {
        const metadata = {v: 1, title, description, photos: preparedPhotos.map((photo, index) => ({txid: txids[photoEndIndexes[index]], caption: ''}))};
        const metaHex = await vaultCrypto.encryptShareMeta(shareKey, metadata);
        return cell.encodeShare({v: 1, kind: 'share', kdf: 'PBKDF2-SHA256', iterations: vaultCrypto.PBKDF2_ITERATIONS, salt: saltHex, meta: metaHex, created: createdAt});
      },
    });
    state.steps = steps.map((step) => ({id: step.id, label: step.label}));
    state.stepStates = {};
    paintCompose(root, ctx);
    const resume = state.resume;
    const outcome = await publishSteps(ctx, steps, {kind: 'share', title, mime: 'application/x-kaspacell-share', size: albumBytes}, (id, stepState, info = {}) => {
      state.stepStates[id] = {state: stepState, txid: info.txid, feeSompi: info.feeSompi};
      paintCompose(root, ctx);
    }, {resume});
    state.resume = null;
    state.result = {txid: outcome.rootTxid, cells: outcome.cells, totalFeeSompi: outcome.totalFeeSompi, networkFeeSompi: outcome.networkFeeSompi, appFeeSompi: outcome.appFeeSompi, totalMs: outcome.totalMs, shareLink: location.origin + '/c/' + outcome.rootTxid};
    addLocalCell({txid: outcome.rootTxid, kind: 'share', title, mime: 'application/x-kaspacell-share', size: albumBytes, cells: outcome.cells, feeSompi: outcome.totalFeeSompi, createdAt: outcome.createdAt});
    state.mode = 'idle';
    state.shareDraft = {title: '', description: '', password: '', confirm: ''};
    state.shareAlbum = null;
    if (!outcome.registered) toast(t('errCatalog'), {duration: 4200});
    ctx.refreshNavCount?.();
  } catch (error) {
    state.resume = error?.partial || null;
    state.result = {error};
  } finally {
    state.publishing = false;
    if (root.isConnected) { paintDynamic(root, ctx); paintCompose(root, ctx); }
    ctx.refreshBalance?.();
  }
}

// ---------------------------------------------------------------------------
// Markup: shell + dynamic parts
// ---------------------------------------------------------------------------
function introHTML() {
  return `<div class="page-intro compact">
    <div><span class="eyebrow">${t('vaultEyebrow')}</span><h1>${t('vaultTitle')}</h1><p>${t('vaultIntro')}</p></div>
  </div>`;
}

function connectHTML() {
  return `${introHTML()}
  <div class="surface vault-lock-card">
    <div class="vault-lock-emblem" aria-hidden="true">${icon('vault-icon')}</div>
    <h2>${t('vaultConnectTitle')}</h2>
    <p>${t('vaultConnectBody')}</p>
    <div class="btn-row"><button type="button" class="primary" id="vault-connect">${icon('wallet')} ${t('connectPromptBtn')}</button></div>
  </div>`;
}

function lockCardHTML(creating) {
  return `<div class="surface vault-lock-card">
    <div class="vault-lock-emblem" aria-hidden="true">${icon('vault-icon')}</div>
    <h2>${creating ? t('vaultCreateTitle') : t('vaultUnlockTitle')}</h2>
    <p>${creating ? t('vaultCreateBody') : t('vaultUnlockBody')}</p>
    <form id="vault-lock-form" autocomplete="off">
      <label class="field"><span class="field-label">${t('vaultPassword')}</span><input id="vault-password" type="password" autocomplete="new-password" placeholder="${esc(t('vaultPasswordPlaceholder'))}" ${state.deriving ? 'disabled' : ''}></label>
      ${creating ? `<label class="field" style="margin-top:12px"><span class="field-label">${t('vaultPasswordConfirm')}</span><input id="vault-password2" type="password" autocomplete="new-password" ${state.deriving ? 'disabled' : ''}></label>` : ''}
      ${creating ? `<p class="warn">${t('vaultWarn')}</p>` : ''}
      ${state.passwordError ? `<p class="vault-error danger" role="alert" style="font-size:10.5px;margin:2px 0 0">${esc(state.passwordError)}</p>` : ''}
      <button type="submit" class="primary wide" style="margin-top:14px" ${state.deriving ? 'disabled' : ''}>${state.deriving ? `<span class="spinner"></span> ${t('vaultDeriving')}` : icon('vault-icon') + ' ' + (creating ? t('vaultCreateBtn') : t('vaultUnlockBtn'))}</button>
    </form>
    <p class="tiny">${t('vaultFilesHint')}</p>
  </div>`;
}

function albumsList() {
  const set = new Set();
  for (const meta of Object.values(state.metaByTxid)) if (meta?.kind === 'file' && meta.album) set.add(meta.album);
  return [...set].sort((a, b) => a.localeCompare(b));
}

function filteredEntries(owner) {
  return ownerEntries(owner).filter((entry) => {
    const meta = state.metaByTxid[entry.txid];
    if (state.albumFilter) {
      if (!meta || meta.kind !== 'file' || meta.album !== state.albumFilter) return false;
      return true;
    }
    if (state.filter !== 'all') {
      if (!meta || meta.kind !== state.filter) return false;
      return true;
    }
    return true;
  });
}

function expensePairs(owner) {
  return ownerEntries(owner).map((entry) => [entry, state.metaByTxid[entry.txid]]).filter(([, meta]) => meta?.kind === 'expense');
}
function expenseTotals(owner) {
  const totals = new Map();
  for (const [entry, meta] of expensePairs(owner)) {
    const value = parseAmount(meta.amount) || 0;
    totals.set(meta.currency, (totals.get(meta.currency) || 0) + value);
  }
  return [...totals.entries()].sort((a, b) => a[0].localeCompare(b[0]));
}

function cardsHTML(owner) {
  const all = ownerEntries(owner);
  if (!all.length) return `<div class="empty-state">${icon('vault-icon')}<h3>${t('vaultEmptyTitle')}</h3><p>${t('vaultEmptyBody')}</p></div>`;
  const entries = filteredEntries(owner);
  if (!entries.length) {
    const reading = state.hydrating && (state.filter !== 'all' || state.albumFilter);
    return `<div class="empty-state">${reading ? '<span class="spinner"></span>' : icon('icon-search')}<p>${reading ? t('vaultReadingItems') : t('vaultNoMatch')}</p></div>`;
  }
  return `<div class="library-grid">${entries.map((entry) => {
    const meta = state.metaByTxid[entry.txid];
    const busy = state.busyItem === entry.txid;
    let glyph = 'vault-icon', title = t('vaultItemEncrypted'), line = t('vaultItemEncryptedHint');
    if (meta) {
      if (meta.kind === 'note') { glyph = 'icon-note'; title = meta.name || t('vaultItemNote'); line = t('vaultItemNote'); }
      else if (meta.kind === 'file') { glyph = (meta.mime || '').startsWith('image/') ? 'icon-image' : 'icon-file'; title = meta.name || t('vaultItemFile'); line = `${meta.album ? esc(meta.album) + ' · ' : ''}${t('vaultItemFile')} · ${bytesSize(meta.size || 0)}`; }
      else if (meta.kind === 'bookmark') { glyph = 'icon-bookmark'; title = meta.name || shortHost(meta.url); line = `${t('vaultItemBookmark')} · ${esc(shortHost(meta.url))}`; }
      else if (meta.kind === 'expense') { glyph = 'icon-receipt'; title = meta.place || meta.name || t('vaultItemExpense'); line = `${esc(formatAmount(meta.amount, meta.currency))} · ${esc(meta.date || '')} · ${esc(categoryLabel(meta.category))}`; }
    }
    return `<article class="cell-card">
      <div class="cell-icon" aria-hidden="true">${icon(glyph)}</div>
      <div class="cell-body">
        <h3>${esc(title)}</h3>
        <div class="cell-meta"><span>${meta ? line : esc(line)}</span><span class="sep">·</span><span>${esc(timeAgo(entry.createdAt || Date.now()))}</span></div>
        <div class="cell-txid" title="${esc(entry.txid)}">${esc(entry.txid)}</div>
        <div class="cell-actions"><button type="button" class="primary small-btn" data-vault-open="${esc(entry.txid)}" ${busy ? 'disabled' : ''}>${busy ? '<span class="spinner"></span>' : icon('icon-eye')} ${t('actionOpen')}</button></div>
      </div>
    </article>`;
  }).join('')}</div>`;
}

function toolsHTML(owner) {
  const filters = [['all', 'filterAll'], ['note', 'vaultFilterNotes'], ['expense', 'vaultFilterExpenses'], ['bookmark', 'vaultFilterBookmarks'], ['file', 'vaultFilterFiles']];
  const albums = albumsList();
  return `<div class="surface vault-tools">
    <div class="filter-pills" role="group" aria-label="${esc(t('vaultFiltersLabel'))}">
      ${filters.map(([id, key]) => `<button type="button" data-vault-filter="${id}" aria-pressed="${state.filter === id && !state.albumFilter}">${t(key)}</button>`).join('')}
    </div>
    ${albums.length ? `<div class="vault-album-row"><span>${t('vaultAlbumsLabel')}</span>${albums.map((album) => `<button type="button" class="album-chip" data-vault-album="${esc(album)}" aria-pressed="${state.albumFilter === album}">${esc(album)}</button>`).join('')}${state.albumFilter ? `<button type="button" class="primary small-btn" id="vault-share-album">${icon('icon-share')} ${t('shareAlbumBtn')}</button>` : ''}</div>` : ''}
  </div>`;
}

function totalsHTML(owner) {
  const pairs = expensePairs(owner);
  if (!pairs.length && state.filter !== 'expense') return '';
  const totals = expenseTotals(owner);
  return `<div class="surface" style="padding:18px 20px">
    <div class="surface-title-row" style="margin-bottom:8px"><h3>${t('vaultExpensesTitle')}</h3><button type="button" class="secondary small-btn" id="vault-export-csv" ${pairs.length ? '' : 'disabled'}>${icon('icon-download')} ${t('vaultExportCsv')}</button></div>
    <div class="totals-row">${totals.length ? totals.map(([currency, value]) => `<span class="total-chip"><b>${esc(formatNumber(value, currency))}</b> ${esc(currency)}</span>`).join('') : `<span class="small">${t('vaultNoExpenses')}</span>`}</div>
  </div>`;
}

function paintDynamic(root, ctx) {
  const container = root.querySelector('#vault-dynamic');
  if (!container || !ctx.state.wallet) return;
  const owner = ctx.state.wallet.address;
  const hasEntries = ownerEntries(owner).length > 0;
  container.innerHTML = (hasEntries ? toolsHTML(owner) : '') + totalsHTML(owner) + `<div id="vault-items">${cardsHTML(owner)}</div>`;
}

function resultFeeNote(result) {
  return BigInt(result?.appFeeSompi || '0') > 0n
    ? `<p class="tiny">${t('feeResultBreakdown', {network: cell.sompiToKas(result.networkFeeSompi || '0'), app: formatKasFixed(result.appFeeSompi)})}</p>`
    : '';
}

function stepsHTML(ctx) {
  if (!state.steps) return '';
  const list = `<ol class="steps-list">${state.steps.map((step) => {
    const info = state.stepStates[step.id] || {state: 'pending'};
    const spinning = state.publishing && (['sign', 'submit', 'accept'].includes(info.state) || step.id === 'vault-prepare');
    const iconHTML = spinning ? '<span class="spinner"></span>' : (info.state === 'done' ? '✓' : info.state === 'error' ? '✕' : '·');
    const meta = info.txid ? shortTx(info.txid) + (info.state === 'done' && info.feeSompi ? ' · ' + cell.sompiToKas(info.feeSompi) + ' KAS' : '') : '';
    return `<li data-state="${esc(info.state)}"><span class="st-icon">${iconHTML}</span><span class="st-main">${esc(step.label)}</span><span class="st-meta">${esc(meta)}</span></li>`;
  }).join('')}</ol>`;
  let extra = '';
  if (state.result?.error) {
    const canResume = Boolean(state.resume?.results?.length);
    extra = `<div class="result-box error"><div class="result-head"><span class="st-icon">✕</span><strong>${t('publishErrorTitle')}</strong></div><p>${esc(vaultErrorText(state.result.error))}</p>${canResume ? `<div class="btn-row"><button type="button" class="secondary small-btn" id="vault-resume-publish">${t('resumePublishBtn')}</button><button type="button" class="text-btn" data-vault-cancel>${t('vaultCancel')}</button></div><p class="tiny">${t('resumePublishNote')}</p>` : `<div class="btn-row"><button type="button" class="text-btn" data-vault-cancel>${t('vaultCancel')}</button></div>`}</div>`;
  }
  else if (state.result?.shareLink) extra = `<div class="result-box"><div class="result-head"><span class="st-icon">✓</span><strong>${t('shareResultTitle')}</strong></div><p>${t('shareResultNote')}</p><div class="link-row"><input id="vault-share-link" type="text" readonly value="${esc(state.result.shareLink)}" aria-label="${esc(t('shareLinkLabel'))}"><button type="button" class="primary small-btn" id="vault-copy-share">${t('copyLink')}</button><a class="secondary small-btn" href="/c/${esc(state.result.txid)}" data-link>${t('openCell')}</a></div><p>${t('publishMeta', {n: state.result.cells, fee: `<b>${cell.sompiToKas(state.result.totalFeeSompi)} KAS</b>`, seconds: (state.result.totalMs / 1000).toFixed(1)})} <code>${esc(state.result.txid)}</code></p>${resultFeeNote(state.result)}<div class="btn-row"><button type="button" class="secondary small-btn" id="vault-new-item">${t('vaultNewItem')}</button></div></div>`;
  else if (state.result) extra = `<div class="result-box"><div class="result-head"><span class="st-icon">✓</span><strong>${t('publishResultVault')}</strong></div><p>${t('publishResultVaultNote')}</p><p>${t('publishMeta', {n: state.result.cells, fee: `<b>${cell.sompiToKas(state.result.totalFeeSompi)} KAS</b>`, seconds: (state.result.totalMs / 1000).toFixed(1)})} <code>${esc(state.result.txid)}</code></p>${resultFeeNote(state.result)}<div class="btn-row"><button type="button" class="secondary small-btn" id="vault-new-item">${t('vaultNewItem')}</button></div></div>`;
  return `<div class="surface vault-create-panel" data-compose-key="${esc(composeKey(ctx))}">${list}${extra}</div>`;
}

function expenseFormHTML() {
  const d = state.expenseDraft;
  return `<div class="field-grid">
    <label class="field"><span class="field-label">${t('fAmount')}</span><input id="vault-expense-amount" type="text" inputmode="decimal" autocomplete="off" placeholder="0,00" value="${esc(d.amount)}"></label>
    <label class="field"><span class="field-label">${t('fCurrency')}</span><input id="vault-expense-currency" type="text" list="vault-currencies" maxlength="12" autocomplete="off" value="${esc(d.currency)}"></label>
    <label class="field"><span class="field-label">${t('fDate')}</span><input id="vault-expense-date" type="date" value="${esc(d.date)}"></label>
    <label class="field"><span class="field-label">${t('fCategory')}</span><select id="vault-expense-category">${Object.keys(CATEGORY_KEYS).map((code) => `<option value="${code}" ${d.category === code ? 'selected' : ''}>${esc(categoryLabel(code))}</option>`).join('')}</select></label>
    <label class="field full"><span class="field-label">${t('fPlace')}</span><input id="vault-expense-place" type="text" maxlength="120" autocomplete="off" placeholder="${esc(t('fPlacePlaceholder'))}" value="${esc(d.place)}"></label>
    <label class="field full"><span class="field-label">${t('fNoteOptional')}</span><textarea id="vault-expense-note" rows="2" maxlength="1000">${esc(d.note)}</textarea></label>
  </div>
  <datalist id="vault-currencies">${CURRENCY_SUGGESTIONS.map((code) => `<option value="${code}"></option>`).join('')}</datalist>`;
}

function receiptBlockHTML() {
  const receipt = state.receiptFile;
  return `<div class="field" style="margin-top:12px">
    <span class="field-label"><span>${t('receiptLabel')}</span><span class="tiny">${esc(t('receiptHint'))}</span></span>
    <input id="vault-receipt-input" type="file" accept="image/*" hidden>
    ${receipt ? `<div class="file-card" style="margin-top:0"><div class="file-thumb"><img src="${receipt.url}" alt=""></div><div class="file-meta"><strong>${esc(receipt.name)}</strong><span class="small">${bytesSize(receipt.bytes.length)}${receipt.optimized ? ` · ${esc(t('albumPhotoOptimized', {before: bytesSize(receipt.originalBytes), after: bytesSize(receipt.bytes.length)}))}` : ''}</span></div><button type="button" class="text-btn" data-receipt-remove>${t('receiptRemove')}</button></div>` : `<div class="receipt-row"><button type="button" class="secondary small-btn" id="vault-add-receipt">${icon('icon-receipt')} ${t('receiptAttach')}</button></div>`}
  </div>`;
}

function shareFormHTML() {
  const draft = state.shareDraft;
  return `<div class="field-grid">
    <label class="field full"><span class="field-label">${t('albumTitle')}</span><input id="vault-share-title" type="text" maxlength="80" value="${esc(draft.title)}" autocomplete="off"></label>
    <label class="field full"><span class="field-label">${t('albumDescription')}</span><textarea id="vault-share-description" rows="2" maxlength="300">${esc(draft.description)}</textarea></label>
    <label class="field"><span class="field-label">${t('sharePasswordLabel')}</span><input id="vault-share-password" type="password" autocomplete="new-password" placeholder="${esc(t('vaultPasswordPlaceholder'))}" value="${esc(draft.password)}"></label>
    <label class="field"><span class="field-label">${t('sharePasswordConfirm')}</span><input id="vault-share-confirm" type="password" autocomplete="new-password" value="${esc(draft.confirm)}"></label>
  </div>`;
}

function bookmarkFormHTML() {
  const d = state.bookmarkDraft;
  return `<div class="field-grid">
    <label class="field full"><span class="field-label">${t('fUrl')}</span><input id="vault-bookmark-url" type="url" maxlength="600" autocomplete="off" spellcheck="false" placeholder="https://…" value="${esc(d.url)}"></label>
    <label class="field full"><span class="field-label">${t('fTitleOptional')}</span><input id="vault-bookmark-title" type="text" maxlength="120" autocomplete="off" value="${esc(d.title)}"></label>
    <label class="field full"><span class="field-label">${t('fNoteOptional')}</span><textarea id="vault-bookmark-note" rows="2" maxlength="1000">${esc(d.note)}</textarea></label>
  </div>`;
}

function composeHTML(ctx) {
  const est = composeEstimateText();
  if (state.steps) return stepsHTML(ctx);
  if (state.mode === 'idle') return '';
  const key = composeKey(ctx);
  const planBlock = `${planBoxHTML(ctx, {compact: true})}${planPending(ctx) ? `<p class="plan-pending-note">${t('planPendingPublish')}</p>` : ''}<p class="tiny" style="margin-top:12px" id="vault-estimate">${esc(est)}</p>`;
  if (state.mode === 'note') {
    return `<div class="surface vault-create-panel" data-compose-key="${esc(key)}">
      <div class="surface-title-row"><h3>${t('vaultAddNote')}</h3><button type="button" class="text-btn" data-vault-cancel>${t('vaultCancel')}</button></div>
      <div class="field-grid">
        <label class="field full"><span class="field-label">${t('vaultNoteTitle')}</span><input id="vault-note-title" type="text" maxlength="120" value="${esc(state.noteDraft.title)}" autocomplete="off"></label>
        <label class="field full"><span class="field-label">${t('vaultNoteText')}</span><textarea id="vault-note-text" rows="6" maxlength="60000">${esc(state.noteDraft.text)}</textarea></label>
      </div>
      ${planBlock}
      <button type="button" class="primary wide" id="vault-save-note" ${draftReady() && state.estimate.status === 'ready' && !planPending(ctx) && !state.publishing ? '' : 'disabled'}>${icon('vault-icon')} ${t('vaultSaveNote')}</button>
    </div>`;
  }
  if (state.mode === 'expense') {
    return `<div class="surface vault-create-panel" data-compose-key="${esc(key)}">
      <div class="surface-title-row"><h3>${t('vaultAddExpense')}</h3><button type="button" class="text-btn" data-vault-cancel>${t('vaultCancel')}</button></div>
      ${expenseFormHTML()}
      ${receiptBlockHTML()}
      ${planBlock}
      <button type="button" class="primary wide" id="vault-save-expense" ${draftReady() && state.estimate.status === 'ready' && !planPending(ctx) && !state.publishing ? '' : 'disabled'}>${icon('vault-icon')} ${t('vaultSaveExpense')}</button>
    </div>`;
  }
  if (state.mode === 'share') {
    return `<div class="surface vault-create-panel" data-compose-key="${esc(key)}">
      <div class="surface-title-row"><h3>${t('shareAlbumTitle')}${state.shareAlbum ? ' · ' + esc(state.shareAlbum) : ''}</h3><button type="button" class="text-btn" data-vault-cancel>${t('vaultCancel')}</button></div>
      <p class="small">${t('shareAlbumIntro')}</p>
      ${shareFormHTML()}
      <p class="public-warning">${t('shareWarning')}</p>
      ${planBlock}
      <button type="button" class="primary wide" id="vault-save-share" ${draftReady() && state.estimate.status === 'ready' && !planPending(ctx) && !state.publishing ? '' : 'disabled'}>${icon('icon-share')} ${t('shareSaveBtn')}</button>
    </div>`;
  }
  if (state.mode === 'bookmark') {
    return `<div class="surface vault-create-panel" data-compose-key="${esc(key)}">
      <div class="surface-title-row"><h3>${t('vaultAddBookmark')}</h3><button type="button" class="text-btn" data-vault-cancel>${t('vaultCancel')}</button></div>
      ${bookmarkFormHTML()}
      ${planBlock}
      <button type="button" class="primary wide" id="vault-save-bookmark" ${draftReady() && state.estimate.status === 'ready' && !planPending(ctx) && !state.publishing ? '' : 'disabled'}>${icon('vault-icon')} ${t('vaultSaveBookmark')}</button>
    </div>`;
  }
  const file = state.pendingFile;
  const albums = albumsList();
  return `<div class="surface vault-create-panel" data-compose-key="${esc(key)}">
    <div class="surface-title-row"><h3>${t('vaultAddFile')}</h3><button type="button" class="text-btn" data-vault-cancel>${t('vaultCancel')}</button></div>
    ${file ? `<div class="file-card" style="margin-top:0"><div class="file-thumb">${(file.mime || '').startsWith('image/') ? `<img src="${file.url}" alt="">` : (file.mime === 'application/pdf' ? 'PDF' : icon('icon-file'))}</div><div class="file-meta"><strong>${esc(file.name)}</strong><span class="small">${bytesSize(file.bytes.length)}</span></div></div>` : ''}
    <label class="field full" style="margin-top:12px"><span class="field-label">${t('fAlbumOptional')}</span><input id="vault-file-album" type="text" list="vault-albums" maxlength="40" autocomplete="off" placeholder="${esc(t('fAlbumPlaceholder'))}" value="${esc(state.pendingAlbum)}"></label>
    <datalist id="vault-albums">${albums.map((album) => `<option value="${esc(album)}"></option>`).join('')}</datalist>
    ${planBlock}
    <button type="button" class="primary wide" id="vault-save-file" ${draftReady() && state.estimate.status === 'ready' && !planPending(ctx) && !state.publishing ? '' : 'disabled'}>${icon('vault-icon')} ${t('vaultSaveFile')}</button>
  </div>`;
}

function composeKey(ctx) {
  if (state.steps) {
    const states = state.steps.map((step) => `${step.id}:${state.stepStates[step.id]?.state || ''}:${state.stepStates[step.id]?.txid || ''}`).join(',');
    const tail = state.result ? (state.result.error ? 'err' : 'ok') : (state.publishing ? 'run' : 'idle');
    return `steps|${states}|${tail}`;
  }
  if (state.mode === 'idle') return 'idle';
  const planKey = ctx ? planUIKey(ctx) : '';
  if (state.mode === 'file') return `file|form|${state.pendingFile?.name || ''}|${state.pendingFile?.bytes?.length || 0}|${planKey}`;
  return `${state.mode}|form|${planKey}`;
}

function unlockedHTML(ctx) {
  const owner = ctx.state.wallet.address;
  const entries = ownerEntries(owner);
  const countText = entries.length === 0 ? t('vaultNoEntriesYet') : (entries.length === 1 ? t('vaultItemOne') : t('vaultItemsCount', {n: entries.length}));
  return `${introHTML()}
  <div class="vault-shell">
    <div class="vault-unlocked-bar">
      <div class="vault-state">${icon('icon-lock-open')}<span><b>${t('vaultUnlockedLabel')}</b> · ${esc(countText)}</span></div>
      <div class="btn-row">
        <button type="button" class="secondary small-btn" id="vault-new-note">${icon('icon-note')} ${t('vaultAddNote')}</button>
        <button type="button" class="secondary small-btn" id="vault-new-expense">${icon('icon-receipt')} ${t('vaultAddExpenseShort')}</button>
        <button type="button" class="secondary small-btn" id="vault-new-bookmark">${icon('icon-bookmark')} ${t('vaultAddBookmarkShort')}</button>
        <button type="button" class="secondary small-btn" id="vault-add-file">${icon('icon-plus')} ${t('vaultAddFileShort')}</button>
        <button type="button" class="primary small-btn" id="vault-lock">${icon('vault-icon')} ${t('vaultLockBtn')}</button>
      </div>
    </div>
    <input type="file" id="vault-file-input" hidden>
    <div id="vault-compose-slot"></div>
    <div class="vault-dynamic" id="vault-dynamic"></div>
    <p class="tiny">${t('vaultLocalNote')}</p>
  </div>`;
}

function render(root, ctx) {
  const wallet = ctx.state.wallet;
  if (!wallet) { root.innerHTML = `<div class="cells-page">${connectHTML()}</div>`; return; }
  if (state.owner !== wallet.address) {
    resetVault();
    state.owner = wallet.address;
    state.loading = true;
  }
  let content;
  if (state.loading) content = `${introHTML()}<div class="empty-state"><span class="spinner"></span><p>${t('metricsEstimating')}</p></div>`;
  else if (!state.unlocked) {
    const entries = ownerEntries(wallet.address);
    state.creating = entries.length === 0;
    content = `${introHTML()}${state.loadingError ? `<div class="access-note" style="margin-bottom:14px"><div><strong>${t('errCatalog')}</strong></div></div>` : ''}${lockCardHTML(state.creating)}`;
  } else content = unlockedHTML(ctx);
  root.innerHTML = `<div class="cells-page">${content}</div>`;
  if (state.unlocked) {
    paintCompose(root, ctx);
    paintDynamic(root, ctx);
    recomputeEstimate(root, ctx);
    const missing = ownerEntries(wallet.address).some((entry) => !state.metaByTxid[entry.txid]);
    if (missing && !state.hydrating) hydrate(root, ctx);
  }
}

function paintCompose(root, ctx) {
  const slot = root.querySelector('#vault-compose-slot');
  if (!slot) return;
  const existing = slot.querySelector('.vault-create-panel');
  const key = composeKey(ctx);
  const sameStructure = existing && existing.dataset.composeKey === key;
  if (!sameStructure) {
    const html = composeHTML(ctx);
    slot.innerHTML = html;
  }
  const estEl = root.querySelector('#vault-estimate');
  if (estEl) estEl.textContent = composeEstimateText();
  const noteButton = root.querySelector('#vault-save-note');
  if (noteButton) noteButton.disabled = !(draftReady() && state.estimate.status === 'ready' && !planPending(ctx) && !state.publishing);
  const expenseButton = root.querySelector('#vault-save-expense');
  if (expenseButton) expenseButton.disabled = !(draftReady() && state.estimate.status === 'ready' && !planPending(ctx) && !state.publishing);
  const bookmarkButton = root.querySelector('#vault-save-bookmark');
  if (bookmarkButton) bookmarkButton.disabled = !(draftReady() && state.estimate.status === 'ready' && !planPending(ctx) && !state.publishing);
  const fileButton = root.querySelector('#vault-save-file');
  if (fileButton) fileButton.disabled = !(draftReady() && state.estimate.status === 'ready' && !planPending(ctx) && !state.publishing);
  const shareButton = root.querySelector('#vault-save-share');
  if (shareButton) shareButton.disabled = !(draftReady() && state.estimate.status === 'ready' && !planPending(ctx) && !state.publishing);
}

// ---------------------------------------------------------------------------
// CSV export
// ---------------------------------------------------------------------------
function exportCsv(owner) {
  const rows = expensePairs(owner).filter(([, meta]) => meta?.kind === 'expense').sort((a, b) => String(a[1].date || '').localeCompare(String(b[1].date || '')));
  if (!rows.length) { toast(t('vaultNoExpenses')); return; }
  const cellCsv = (value) => '"' + String(value ?? '').replace(/"/g, '""') + '"';
  const lines = [['data', 'valor', 'moeda', 'local', 'categoria', 'nota', 'txid'].join(';')];
  for (const [entry, meta] of rows) lines.push([meta.date, String(meta.amount).replace('.', getLanguage() === 'pt' ? ',' : '.'), meta.currency, meta.place || meta.name || '', categoryLabel(meta.category), meta.note || '', entry.txid].map(cellCsv).join(';'));
  downloadBlob(`kaspacell-despesas-${todayISO()}.csv`, new Blob(['\uFEFF' + lines.join('\r\n')], {type: 'text/csv;charset=utf-8'}));
  toast(t('vaultCsvExported'));
}

// ---------------------------------------------------------------------------
// Mount / events
// ---------------------------------------------------------------------------
export function mount(root, ctx) {
  render(root, ctx);
  if (ctx.state.wallet) refreshEntries(root, ctx);

  root.onsubmit = (event) => {
    if (event.target.id === 'vault-lock-form') { event.preventDefault(); submitLockForm(root, ctx); }
  };

  root.onclick = async (event) => {
    const target = event.target.closest('button');
    if (!target || !root.contains(target)) return;
    if (await handlePlanClick(target, root, ctx, () => { if (!state.publishing && root.isConnected) render(root, ctx); })) return;
    if (target.id === 'vault-connect') return ctx.openWalletDialog();
    if (target.id === 'vault-lock') return lock(root, ctx);
    const clearReceipt = () => { if (state.receiptFile?.url) { try { URL.revokeObjectURL(state.receiptFile.url); } catch {} } state.receiptFile = null; };
    const startMode = (mode) => { clearReceipt(); state.shareAlbum = null; state.mode = mode; state.steps = null; state.stepStates = {}; state.result = null; state.resume = null; render(root, ctx); };
    if (target.id === 'vault-new-note') return startMode('note');
    if (target.id === 'vault-new-expense') return startMode('expense');
    if (target.id === 'vault-new-bookmark') return startMode('bookmark');
    if (target.id === 'vault-add-file') { return root.querySelector('#vault-file-input')?.click(); }
    if (target.id === 'vault-add-receipt') { return root.querySelector('#vault-receipt-input')?.click(); }
    if (target.dataset.receiptRemove !== undefined) { clearReceipt(); return render(root, ctx); }
    if (target.dataset.vaultCancel !== undefined) { clearReceipt(); state.shareAlbum = null; state.mode = 'idle'; state.pendingFile = null; state.steps = null; state.stepStates = {}; state.result = null; state.resume = null; return render(root, ctx); }
    if (target.id === 'vault-save-note') return publishVaultItem(root, ctx, 'note');
    if (target.id === 'vault-save-expense') return publishVaultItem(root, ctx, 'expense');
    if (target.id === 'vault-save-bookmark') return publishVaultItem(root, ctx, 'bookmark');
    if (target.id === 'vault-save-file') return publishVaultItem(root, ctx, 'file');
    if (target.id === 'vault-new-item') { state.mode = 'idle'; state.steps = null; state.stepStates = {}; state.result = null; state.resume = null; return render(root, ctx); }
    if (target.id === 'vault-resume-publish') { if (state.mode === 'share') return publishShareAlbum(root, ctx); return publishVaultItem(root, ctx, state.mode); }
    if (target.dataset.vaultFilter) { state.filter = target.dataset.vaultFilter; state.albumFilter = null; paintDynamic(root, ctx); return; }
    if (target.dataset.vaultAlbum) { state.filter = 'file'; state.albumFilter = target.dataset.vaultAlbum; paintDynamic(root, ctx); return; }
    if (target.id === 'vault-share-album') {
      if (!state.albumFilter) return;
      clearReceipt();
      state.mode = 'share'; state.steps = null; state.stepStates = {}; state.result = null; state.resume = null;
      state.shareAlbum = state.albumFilter;
      state.shareDraft = {title: state.albumFilter, description: '', password: '', confirm: ''};
      return render(root, ctx);
    }
    if (target.id === 'vault-save-share') return publishShareAlbum(root, ctx);
    if (target.id === 'vault-copy-share') { if (state.result?.shareLink) { const ok = await copyText(state.result.shareLink); if (ok) { toast(t('linkCopied')); target.textContent = t('copied'); setTimeout(() => { if (target.isConnected) target.textContent = t('copyLink'); }, 1600); } } return; }
    if (target.id === 'vault-export-csv') { if (ctx.state.wallet) exportCsv(ctx.state.wallet.address); return; }
    if (target.dataset.vaultOpen) return openItem(root, ctx, target.dataset.vaultOpen);
  };

  root.onchange = async (event) => {
    const target = event.target;
    if (target.id === 'vault-expense-category') { state.expenseDraft.category = target.value; return; }
    if (target.id === 'vault-expense-currency') { state.expenseDraft.currency = target.value; scheduleEstimate(root, ctx); return; }
    if (target.id === 'vault-receipt-input' && target.files?.[0]) {
      const file = target.files[0];
      target.value = '';
      try {
        const optimized = await optimizeImage(file, {maxSide: 2000, quality: 0.85});
        if (optimized.bytes.length > cell.MAX_FILE_BYTES) { toast(t('errFileTooBig')); return; }
        if (state.receiptFile?.url) { try { URL.revokeObjectURL(state.receiptFile.url); } catch {} }
        state.receiptFile = {name: optimized.name || file.name || 'recibo.jpg', mime: optimized.mime || 'image/jpeg', bytes: optimized.bytes, originalBytes: optimized.originalBytes || optimized.bytes.length, optimized: Boolean(optimized.optimized), url: URL.createObjectURL(new Blob([optimized.bytes], {type: optimized.mime || 'image/jpeg'}))};
        render(root, ctx);
      } catch { toast(t('vaultError')); }
      return;
    }
    if (target.id === 'vault-file-input' && target.files?.[0]) {
      const file = target.files[0];
      target.value = '';
      if (file.size > cell.MAX_FILE_BYTES - 1024) { toast(t('errFileTooBig')); return; }
      try {
        const bytes = new Uint8Array(await file.arrayBuffer());
        state.pendingFile = {name: file.name || 'ficheiro', mime: file.type || 'application/octet-stream', bytes, url: URL.createObjectURL(new Blob([bytes], {type: file.type || 'application/octet-stream'}))};
        state.mode = 'file'; state.steps = null; state.stepStates = {}; state.result = null; state.resume = null;
        render(root, ctx);
      } catch { toast(t('vaultError')); }
    }
  };

  root.oninput = (event) => {
    const target = event.target;
    const id = target.id;
    if (!id) return;
    let changed = true;
    if (id === 'vault-note-title') state.noteDraft.title = target.value;
    else if (id === 'vault-note-text') state.noteDraft.text = target.value;
    else if (id === 'vault-expense-amount') state.expenseDraft.amount = target.value;
    else if (id === 'vault-expense-currency') state.expenseDraft.currency = target.value;
    else if (id === 'vault-expense-date') state.expenseDraft.date = target.value;
    else if (id === 'vault-expense-place') state.expenseDraft.place = target.value;
    else if (id === 'vault-expense-note') state.expenseDraft.note = target.value;
    else if (id === 'vault-bookmark-url') state.bookmarkDraft.url = target.value;
    else if (id === 'vault-bookmark-title') state.bookmarkDraft.title = target.value;
    else if (id === 'vault-bookmark-note') state.bookmarkDraft.note = target.value;
    else if (id === 'vault-file-album') state.pendingAlbum = target.value;
    else if (id === 'vault-share-title') state.shareDraft.title = target.value;
    else if (id === 'vault-share-description') state.shareDraft.description = target.value;
    else if (id === 'vault-share-password') state.shareDraft.password = target.value;
    else if (id === 'vault-share-confirm') state.shareDraft.confirm = target.value;
    else changed = false;
    if (changed) scheduleEstimate(root, ctx);
  };
}
