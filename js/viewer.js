// Public cell viewer (/c/<txid>) and the "Abrir" page. Reading never needs a wallet.
import * as cell from './cell.js';
import {catalog} from './api.js';
import {t} from './i18n.js';
import {esc, icon, bytesSize, shortTx, toast} from './ui.js';
import {loadRecentOpen, addRecentOpen} from './local.js';
import {tokensFor} from './templates.js';
import * as vaultCrypto from './vault-crypto.js';

const EXPLORER = 'https://tn10.kaspa.stream/txs/';
export const EXAMPLES = [
  {txid: '06e515ff76c15f18261bb0795b57869228bc1b1e4ad75f256bfef1efff829ab8', icon: 'icon-note', labelKey: 'openExamplePage', metaKey: 'openExampleMetaKaspire'},
  {txid: '489d05421b17414326d4795a4e5d19459d91428bec07a7bdb03cefb57ac2ec49', icon: 'icon-image', labelKey: 'openExampleImage', metaKey: 'openExampleMetaKasware'},
  {txid: '91c3eb430136f72fdce6e61890a5bd18c6ce2e2ee3a4a9b49474ceb09ff36b16', icon: 'icon-file', labelKey: 'openExamplePdf', metaKey: 'openExampleMetaKastle'},
];

let activeToken = 0;
let activeUrls = [];
let explorerBackAvailable = false;
function revokeUrls() { for (const url of activeUrls) { try { URL.revokeObjectURL(url); } catch {} } activeUrls = []; }

async function loadNode(ctx, txid) {
  try {
    const archived = await catalog.archived(txid);
    if (archived?.json) {
      const sdk = await ctx.getSdk();
      const payload = cell.verifySignedTransaction(sdk, txid, archived.json);
      return {source: 'archive', payload};
    }
  } catch (error) {
    if (error?.code === 'TXID_MISMATCH' || error?.code === 'INVALID_ARCHIVE') throw error;
  }
  const tx = await cell.fetchTransaction(txid);
  if (!tx) return null;
  return {source: 'chain', payload: cell.transactionPayload(tx), tx};
}

async function chainState(tx) {
  if (!tx) return {accepted: false, confirmations: 0};
  let confirmations = 0;
  if (tx.is_accepted === true) {
    try { confirmations = cell.transactionConfirmations(tx, await cell.fetchBlueScore()); } catch {}
  }
  return {accepted: tx.is_accepted === true, confirmations};
}

function acceptanceLabel(node, state) {
  if (node.source === 'archive') return t('viewerSealArchive');
  if (!state.accepted) return t('viewerNotAccepted');
  return state.confirmations > 0 ? t('viewerAccepted', {n: state.confirmations}) : t('viewerAccepting');
}

function sourceLabel(node) { return node.source === 'archive' ? t('viewerArchiveBadge') : t('viewerChainBadge'); }

function metaList(rows) {
  return `<dl class="meta-list">${rows.map(([key, value]) => `<dt>${esc(key)}</dt><dd>${value}</dd>`).join('')}</dl>`;
}
function seal(ok, title, text) {
  return `<div class="seal${ok ? '' : ' bad'}"><div class="seal-mark" aria-hidden="true">${ok ? '✓' : '✕'}</div><div><h2>${esc(title)}</h2><p>${esc(text)}</p></div></div>`;
}
function explorerLink(txid) { return `<a class="link" href="${EXPLORER}${esc(txid)}" target="_blank" rel="noopener">${t('viewerExplorerLink')}</a>`; }
function shell(content, {mode = 'viewer'} = {}) {
  return `<div class="explorer-shell">
    <header class="explorer-top">
      <a class="explorer-brand" href="/" data-link aria-label="Kaspa CellCloud"><span class="explorer-logo"><img src="/brand/cellcloud-nova-sidebar.png" alt="Kaspa CellCloud"></span></a>
      <div class="explorer-title-copy"><span class="explorer-kicker">${esc(t('explorerKicker'))}</span><h1>${esc(t('explorerTitle'))}</h1></div>
      <div class="explorer-tools">
        <span class="status-badge">Testnet-10</span>
        ${mode === 'viewer' && explorerBackAvailable ? `<button type="button" class="secondary small-btn" data-explorer-back>${esc(t('explorerBackApp'))}</button>` : ''}
        <a class="primary small-btn" href="/criar" data-link>${icon('icon-plus')} ${esc(t('viewerBackCreate'))}</a>
        <button class="icon-button explorer-theme" type="button" data-explorer-theme aria-label="${esc(t('themeToggle'))}">${icon('sun')}</button>
      </div>
    </header>
    <div class="cells-page">${content}</div>
  </div>`;
}

function bindExplorerChrome(root, ctx) {
  root.onclick = (event) => {
    const back = event.target.closest?.('[data-explorer-back]');
    if (back && root.contains(back)) { ctx.goBack?.(); return; }
    const button = event.target.closest?.('[data-explorer-theme]');
    if (!button || !root.contains(button)) return;
    ctx.toggleTheme?.();
    const use = button.querySelector('use');
    if (use) use.setAttribute('href', document.documentElement.dataset.theme === 'dark' ? '#sun' : '#moon');
  };
}

function loadingHTML(txid) {
  return shell(`<div class="viewer-layout">
    <div class="viewer-stage"><div class="viewer-loading"><span class="spinner"></span><span>${esc(t('viewerLoading', {tx: shortTx(txid)}))}</span></div></div>
    <aside class="viewer-side"><section class="surface seal-card">${seal(true, t('viewerVerifying'), t('viewerVerifyingText'))}</section></aside>
  </div>`);
}

function errorHTML(txid, code, message) {
  const titleKey = code === 'TX_NOT_FOUND' ? 'viewerNotFoundTitle' : code === 'NOT_A_CELL' ? 'viewerNotCellTitle' : code === 'CHUNKS_UNAVAILABLE' ? 'viewerMissingChunksTitle' : 'viewerErrorTitle';
  return shell(`<div class="viewer-layout">
    <div class="viewer-stage"><div class="viewer-error">
      <h2>${esc(t(titleKey))}</h2>
      <p>${esc(message)}</p>
      <p><code>${esc(txid)}</code></p>
      <div class="btn-row"><button type="button" class="secondary small-btn" data-retry="${esc(txid)}">${t('viewerRetry')}</button><a class="secondary small-btn" href="/criar" data-link>${t('viewerBackCreate')}</a></div>
    </div></div>
    <aside class="viewer-side"><section class="surface seal-card">${seal(false, t('viewerErrorTitle'), t('viewerNotFoundTitle'))}</section></aside>
  </div>`);
}

function pageHTML(txid, node, payload, parsed, state) {
  const title = (/<title>([^<]{1,80})<\/title>/i.exec(parsed.html)?.[1] || 'Página').trim();
  return shell(`<div class="viewer-layout">
    <div class="viewer-stage"><iframe class="stage-frame" sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox allow-downloads" title="${esc(t('viewerPageFrame', {title}))}" srcdoc="${esc(parsed.html)}"></iframe></div>
    <aside class="viewer-side">
      <section class="surface seal-card">
        ${seal(true, t('viewerVerifiedPage'), node.source === 'archive' ? t('viewerSealArchiveText') : t('viewerVerifiedPageText'))}
        ${metaList([
          [t('viewerMetaType'), t('kindPage')],
          [t('viewerMetaSize'), `${esc(bytesSize(payload.length))} · ${esc(t('oneTransaction'))}`],
          [t('viewerMetaTx'), `<code>${esc(txid)}</code>`],
          [t('viewerMetaState'), esc(acceptanceLabel(node, state))],
          [t('viewerMetaSource'), esc(sourceLabel(node))],
          [t('viewerMetaExplorer'), explorerLink(txid)],
        ])}
        <p class="tiny" style="margin-top:12px">${t('viewerNoServerNote')}</p>
      </section>
    </aside>
  </div>`);
}

function chunkHTML(txid, node, payload, parsed, state) {
  return shell(`<div class="viewer-layout">
    <div class="viewer-stage"><div class="stage-simple"><h3>${t('viewerChunkTitle')}</h3><p>${t('viewerChunkBody')}</p></div></div>
    <aside class="viewer-side"><section class="surface seal-card">
      ${seal(true, t('viewerChunkTitle'), t('viewerChunkBody'))}
      ${metaList([
        [t('viewerMetaIndex'), String(parsed.index)],
        [t('viewerMetaData'), esc(bytesSize(parsed.data.length))],
        [t('viewerMetaTx'), `<code>${esc(txid)}</code>`],
        [t('viewerMetaState'), esc(acceptanceLabel(node, state))],
        [t('viewerMetaSource'), esc(sourceLabel(node))],
        [t('viewerMetaExplorer'), explorerLink(txid)],
      ])}
    </section></aside>
  </div>`);
}

function lockedHTML(txid, node, payload, parsed, state, manifest) {
  const isManifest = parsed.type === 'vault-manifest';
  return shell(`<div class="viewer-layout">
    <div class="viewer-stage"><div class="stage-simple">
      ${icon('vault-icon')}
      <h3>${t('viewerLockedTitle')}</h3>
      <p>${t('viewerLockedBody')}</p>
      <div class="btn-row"><a class="primary small-btn" href="/cofre" data-link>${icon('vault-icon')} ${t('viewerOpenVault')}</a></div>
    </div></div>
    <aside class="viewer-side"><section class="surface seal-card">
      ${seal(true, t('viewerLockedTitle'), isManifest ? t('viewerLockedManifest') : t('viewerLockedBody'))}
      ${metaList([
        [t('viewerMetaType'), isManifest ? esc(t('kindVaultManifest')) : esc(t('kindVault'))],
        [t('viewerMetaSize'), esc(bytesSize(payload.length))],
        [t('viewerMetaTx'), `<code>${esc(txid)}</code>`],
        [t('viewerMetaState'), esc(acceptanceLabel(node, state))],
        [t('viewerMetaSource'), esc(sourceLabel(node))],
        [t('viewerMetaExplorer'), explorerLink(txid)],
      ])}
      <p class="tiny" style="margin-top:12px">${t('viewerVaultNote')}</p>
    </section></aside>
  </div>`);
}

async function manifestHTML(ctx, txid, node, payload, parsed, state) {
  const manifest = parsed.manifest;
  const chunkNodes = await Promise.all(manifest.chunks.map(async (chunk) => {
    try { return await loadNode(ctx, chunk.txid); } catch { return null; }
  }));
  const missing = chunkNodes.filter((chunk) => !chunk);
  if (missing.length) {
    const error = new cell.CellError('CHUNKS_UNAVAILABLE', t('viewerMissingChunksBody', {n: missing.length, total: manifest.chunks.length}));
    error.retry = true;
    throw error;
  }
  const file = await cell.verifyFile(manifest, chunkNodes.map((chunk) => chunk.payload));
  const blob = new Blob([file], {type: manifest.mime});
  const url = URL.createObjectURL(blob);
  activeUrls.push(url);
  const safeName = manifest.name.replace(/[^\w.\-() ]+/g, '_') || 'ficheiro';
  let stage;
  if (manifest.mime.startsWith('image/')) stage = `<div class="stage-image-wrap"><img src="${url}" alt="${esc(manifest.name)}"></div>`;
  else if (manifest.mime === 'application/pdf') stage = `<iframe class="stage-pdf" src="${url}" title="${esc(manifest.name)}"></iframe>`;
  else stage = `<div class="stage-simple"><h3>${esc(manifest.name)}</h3><p>${t('viewerSimpleFile')}</p><a class="primary" href="${url}" download="${esc(safeName)}">${t('viewerDownload')}</a></div>`;
  const parts = manifest.chunks.map((chunk, index) => `<li><span class="p-ok">${icon('icon-check')}</span><span class="p-name">${esc(t('viewerPart', {i: index + 1, size: bytesSize(chunk.size)}))}</span><a class="p-tx" href="${EXPLORER}${esc(chunk.txid)}" target="_blank" rel="noopener">${esc(shortTx(chunk.txid))} ↗</a></li>`).join('');
  return shell(`<div class="viewer-layout">
    <div class="viewer-stage">${stage}</div>
    <aside class="viewer-side">
      <section class="surface seal-card">
        ${seal(true, t('viewerVerifiedFile'), t('viewerVerifiedFileText', {n: manifest.chunks.length}))}
        <div class="btn-row" style="margin-top:14px"><a class="primary small-btn" href="${url}" download="${esc(safeName)}">${icon('icon-download')} ${t('viewerDownload')}</a></div>
        ${metaList([
          [t('viewerMetaFile'), `${esc(manifest.name)} · ${esc(bytesSize(manifest.size))}`],
          [t('viewerMetaType'), esc(manifest.mime)],
          [t('viewerMetaSha'), `<code>${esc(manifest.sha256)}</code>`],
          [t('viewerMetaManifest'), `<code>${esc(txid)}</code>`],
          [t('viewerMetaState'), esc(acceptanceLabel(node, state))],
          [t('viewerMetaSource'), esc(sourceLabel(node))],
          [t('viewerMetaExplorer'), explorerLink(txid)],
        ])}
      </section>
      <section class="surface parts-panel">
        <h3>${t('viewerParts')}<span>${t('viewerPartsCount', {n: manifest.chunks.length + 1})}</span></h3>
        <ul class="parts">${parts}</ul>
      </section>
    </aside>
  </div>`);
}

function galleryMarkup(photos) {
  return photos.map((photo, index) => photo.ok
    ? `<button type="button" class="album-photo" data-album-photo="${index}" aria-label="${esc(photo.caption || 'Foto ' + (index + 1))}"><img src="${photo.url}" alt="${esc(photo.caption || 'Foto ' + (index + 1))}" loading="lazy">${photo.caption ? `<figcaption>${esc(photo.caption)}</figcaption>` : ''}</button>`
    : `<div class="album-photo missing">${esc(t('viewerAlbumMissing'))}${photo.caption ? `<br>${esc(photo.caption)}` : ''}</div>`).join('');
}

async function albumView(ctx, txid, node, parsed, state) {
  const album = parsed.album;
  const x = tokensFor({palette: album.palette, look: album.look});
  const photos = await Promise.all(album.photos.map(async (photo, index) => {
    try {
      const photoNode = await loadNode(ctx, photo.txid);
      if (!photoNode) throw Error('missing');
      const manifestCell = cell.parseCell(photoNode.payload);
      if (manifestCell?.type !== 'manifest' || !manifestCell.manifest.mime.startsWith('image/')) throw Error('not an image');
      const chunkNodes = await Promise.all(manifestCell.manifest.chunks.map(async (chunk) => { try { return await loadNode(ctx, chunk.txid); } catch { return null; } }));
      if (chunkNodes.some((chunk) => !chunk)) throw Error('missing chunks');
      const file = await cell.verifyFile(manifestCell.manifest, chunkNodes.map((chunk) => chunk.payload));
      const url = URL.createObjectURL(new Blob([file], {type: manifestCell.manifest.mime}));
      activeUrls.push(url);
      return {ok: true, url, caption: photo.caption || '', size: file.length, mime: manifestCell.manifest.mime, index};
    } catch {
      return {ok: false, caption: photo.caption || '', index};
    }
  }));
  const okCount = photos.filter((photo) => photo.ok).length;
  const allOk = okCount === photos.length;
  const totalBytes = photos.reduce((sum, photo) => sum + (photo.size || 0), 0);
  const countLabel = photos.length === 1 ? t('albumGalleryCountOne') : t('albumGalleryCount', {n: photos.length});
  const html = shell(`<div class="viewer-layout">
    <div class="viewer-stage"><div class="album-view" style="--album-bg:${x.bg};--album-card:${x.card};--album-ink:${x.ink};--album-muted:${x.muted};--album-accent:${x.accent};--album-line:${x.line}">
      <div class="album-head"><span class="album-count">${esc(countLabel)}</span><h2>${esc(album.title)}</h2>${album.description ? `<p>${esc(album.description)}</p>` : ''}</div>
      <div class="album-gallery">${galleryMarkup(photos)}</div>
    </div></div>
    <aside class="viewer-side">
      <section class="surface seal-card">
        ${seal(allOk, allOk ? t('viewerVerifiedAlbum') : t('viewerAlbumPartial'), allOk ? t('viewerVerifiedAlbumText', {n: photos.length}) : t('viewerAlbumPartialText', {ok: okCount, total: photos.length}))}
        ${metaList([
          [t('viewerMetaType'), t('kindAlbum')],
          [t('viewerMetaPhotos'), String(photos.length)],
          [t('viewerMetaSize'), esc(bytesSize(totalBytes))],
          [t('viewerMetaManifest'), `<code>${esc(txid)}</code>`],
          [t('viewerMetaState'), esc(acceptanceLabel(node, state))],
          [t('viewerMetaSource'), esc(sourceLabel(node))],
          [t('viewerMetaExplorer'), explorerLink(txid)],
        ])}
        <p class="tiny" style="margin-top:12px">${t('albumPublicWarning')}</p>
      </section>
    </aside>
  </div>`);
  return {html, photos};
}

function bindAlbumLightbox(root, photos) {
  const host = document.getElementById('vault-dialog-host');
  for (const button of root.querySelectorAll('[data-album-photo]')) {
    button.addEventListener('click', () => {
      const photo = photos[Number(button.dataset.albumPhoto)];
      if (!photo?.ok || !host) return;
      host.innerHTML = '';
      const dialog = document.createElement('dialog');
      dialog.className = 'vault-dialog album-dialog';
      dialog.innerHTML = `<div class="dialog-head"><strong>${esc(photo.caption || 'Foto')}</strong><button type="button" class="icon-btn" data-close aria-label="${esc(t('viewerAlbumClose'))}">${icon('close-icon')}</button></div>
        <div class="dialog-body"><img src="${photo.url}" alt="${esc(photo.caption || 'Foto')}">${photo.caption ? `<div class="album-caption">${esc(photo.caption)}</div>` : ''}
        <div class="btn-row"><a class="primary small-btn" href="${photo.url}" download="kaspacell-foto-${photo.index + 1}.${photo.mime === 'image/png' ? 'png' : photo.mime === 'image/webp' ? 'webp' : 'jpg'}">${icon('icon-download')} ${t('viewerAlbumDownload')}</a><button type="button" class="secondary small-btn" data-close>${t('viewerAlbumClose')}</button></div></div>`;
      host.append(dialog);
      const close = () => { dialog.close(); dialog.remove(); };
      dialog.addEventListener('click', (event) => { if (event.target === dialog || event.target.closest('[data-close]')) close(); });
      dialog.addEventListener('cancel', (event) => { event.preventDefault(); close(); });
      dialog.showModal();
    });
  }
}

async function decryptSharePhoto(ctx, txid, key) {
  const photoNode = await loadNode(ctx, txid);
  if (!photoNode) throw Error('missing');
  const parsed = cell.parseCell(photoNode.payload);
  let iv, ciphertext;
  if (parsed?.type === 'vault') { iv = parsed.iv; ciphertext = parsed.ciphertext; }
  else if (parsed?.type === 'vault-manifest') {
    const chunkNodes = await Promise.all(parsed.manifest.chunks.map(async (chunk) => { try { return await loadNode(ctx, chunk.txid); } catch { return null; } }));
    if (chunkNodes.some((chunk) => !chunk)) throw Error('missing chunks');
    ciphertext = await cell.verifyFile(parsed.manifest, chunkNodes.map((chunk) => chunk.payload));
    iv = cell.hexToBytes(parsed.manifest.iv);
  } else throw Error('not a vault cell');
  return vaultCrypto.decryptVaultEntry(key, iv, ciphertext);
}

async function sharedGallery(ctx, txid, node, state, meta, key) {
  const x = tokensFor({palette: 'teal', look: 'cream'});
  const list = Array.isArray(meta?.photos) ? meta.photos : [];
  const photos = await Promise.all(list.map(async (photo, index) => {
    try {
      const decoded = await decryptSharePhoto(ctx, photo.txid, key);
      if (decoded.kind !== 'file' || !(decoded.data instanceof Uint8Array) || !String(decoded.mime || '').startsWith('image/')) throw Error('not an image');
      const url = URL.createObjectURL(new Blob([decoded.data], {type: decoded.mime}));
      activeUrls.push(url);
      return {ok: true, url, caption: photo.caption || '', size: decoded.data.length, mime: decoded.mime, index};
    } catch { return {ok: false, caption: photo.caption || '', index}; }
  }));
  const okCount = photos.filter((photo) => photo.ok).length;
  const allOk = okCount === photos.length && photos.length > 0;
  const totalBytes = photos.reduce((sum, photo) => sum + (photo.size || 0), 0);
  const title = typeof meta.title === 'string' && meta.title ? meta.title.slice(0, 80) : t('kindSharedAlbum');
  const description = typeof meta.description === 'string' ? meta.description.slice(0, 300) : '';
  const countLabel = photos.length === 1 ? t('albumGalleryCountOne') : t('albumGalleryCount', {n: photos.length});
  const html = shell(`<div class="viewer-layout">
    <div class="viewer-stage"><div class="album-view" style="--album-bg:${x.bg};--album-card:${x.card};--album-ink:${x.ink};--album-muted:${x.muted};--album-accent:${x.accent};--album-line:${x.line}">
      <div class="album-head"><span class="album-count">${esc(countLabel)} · ${esc(t('kindSharedAlbum'))}</span><h2>${esc(title)}</h2>${description ? `<p>${esc(description)}</p>` : ''}</div>
      <div class="album-gallery">${galleryMarkup(photos)}</div>
    </div></div>
    <aside class="viewer-side">
      <section class="surface seal-card">
        ${seal(allOk, allOk ? t('viewerShareVerified') : t('viewerSharePartial'), allOk ? t('viewerShareVerifiedText', {n: photos.length}) : t('viewerSharePartial'))}
        ${metaList([
          [t('viewerMetaType'), esc(t('kindSharedAlbum'))],
          [t('viewerMetaPhotos'), String(photos.length)],
          [t('viewerMetaSize'), esc(bytesSize(totalBytes))],
          [t('viewerMetaManifest'), `<code>${esc(txid)}</code>`],
          [t('viewerMetaState'), esc(acceptanceLabel(node, state))],
          [t('viewerMetaSource'), esc(sourceLabel(node))],
          [t('viewerMetaExplorer'), explorerLink(txid)],
        ])}
        <p class="tiny" style="margin-top:12px">${t('viewerShareNote')}</p>
      </section>
    </aside>
  </div>`);
  return {html, photos};
}

function shareGateHTML(txid, node, state) {
  return shell(`<div class="viewer-layout">
    <div class="viewer-stage"><div class="stage-simple" style="padding:26px">
      <div class="share-lock-card" style="margin:0;max-width:560px">
        <div class="vault-lock-emblem" aria-hidden="true">${icon('vault-icon')}</div>
        <h2>${t('viewerShareTitle')}</h2>
        <p>${t('viewerShareBody')}</p>
        <form id="share-form" autocomplete="off">
          <label class="field"><span class="field-label">${t('sharePasswordLabel')}</span><input id="share-password" type="password" autocomplete="off" placeholder="${esc(t('vaultPasswordPlaceholder'))}"></label>
          <p class="share-error" id="share-error" role="alert" hidden></p>
          <button type="submit" class="primary wide" id="share-unlock-btn" style="margin-top:12px">${icon('icon-lock-open')} ${t('viewerShareUnlock')}</button>
        </form>
      </div>
    </div></div>
    <aside class="viewer-side"><section class="surface seal-card">
      ${seal(true, t('viewerShareTitle'), t('viewerShareNote'))}
      ${metaList([
        [t('viewerMetaType'), esc(t('kindSharedAlbum'))],
        [t('viewerMetaManifest'), `<code>${esc(txid)}</code>`],
        [t('viewerMetaState'), esc(acceptanceLabel(node, state))],
        [t('viewerMetaSource'), esc(sourceLabel(node))],
        [t('viewerMetaExplorer'), explorerLink(txid)],
      ])}
      <p class="tiny" style="margin-top:12px">${t('viewerShareNote')}</p>
    </section></aside>
  </div>`);
}

function bindShareGate(root, ctx, txid, node, state, parsed) {
  const share = parsed.share;
  const form = root.querySelector('#share-form');
  const input = root.querySelector('#share-password');
  const error = root.querySelector('#share-error');
  const button = root.querySelector('#share-unlock-btn');
  const token = activeToken;
  if (!form) return;
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (button.disabled) return;
    const password = input.value || '';
    if (password.length < 8) { error.hidden = false; error.textContent = t('viewerShareWrong'); return; }
    error.hidden = true; button.disabled = true;
    button.innerHTML = `<span class="spinner"></span> ${t('viewerShareDeriving')}`;
    try {
      const key = await vaultCrypto.deriveShareKey(password, share.salt, share.iterations);
      const meta = await vaultCrypto.decryptShareMeta(key, share.meta);
      if (token !== activeToken) return;
      button.innerHTML = `<span class="spinner"></span> ${t('viewerSharePreparing')}`;
      const built = await sharedGallery(ctx, txid, node, state, meta, key);
      if (token !== activeToken) return;
      root.innerHTML = built.html;
      bindAlbumLightbox(root, built.photos);
      addRecentOpen({txid, title: meta.title || t('kindSharedAlbum'), kind: 'album', at: Date.now()});
    } catch (err) {
      if (token !== activeToken) return;
      error.hidden = false;
      error.textContent = err?.code === 'SHARE_WRONG_PASSWORD' ? t('viewerShareWrong') : (err?.message || t('viewerShareWrong'));
      button.disabled = false;
      button.innerHTML = `${icon('icon-lock-open')} ${t('viewerShareUnlock')}`;
    }
  });
}

export async function mountViewer(root, ctx, txid) {
  const token = ++activeToken;
  revokeUrls();
  explorerBackAvailable = Boolean(ctx?.canGoBack?.());
  bindExplorerChrome(root, ctx);
  root.innerHTML = loadingHTML(txid);
  try {
    const node = await loadNode(ctx, txid);
    if (token !== activeToken) return;
    if (!node) { root.innerHTML = errorHTML(txid, 'TX_NOT_FOUND', t('viewerNotFoundBody')); bindRetry(root, ctx, txid); return; }
    const parsed = cell.parseCell(node.payload);
    if (!parsed) { root.innerHTML = errorHTML(txid, 'NOT_A_CELL', t('viewerNotCellBody')); bindRetry(root, ctx, txid); return; }
    const state = node.source === 'chain' ? await chainState(node.tx) : {accepted: true, confirmations: null};
    if (token !== activeToken) return;
    let html;
    let albumPhotos = null;
    let shareGate = false;
    if (parsed.type === 'share') {
      html = shareGateHTML(txid, node, state);
      shareGate = true;
    } else if (parsed.type === 'page') {
      html = pageHTML(txid, node, node.payload, parsed, state);
      addRecentOpen({txid, title: (/<title>([^<]{1,80})<\/title>/i.exec(parsed.html)?.[1] || 'Página').trim(), kind: 'page', at: Date.now()});
    } else if (parsed.type === 'album') {
      const built = await albumView(ctx, txid, node, parsed, state);
      html = built.html; albumPhotos = built.photos;
      addRecentOpen({txid, title: parsed.album.title, kind: 'album', at: Date.now()});
    } else if (parsed.type === 'manifest') {
      html = await manifestHTML(ctx, txid, node, node.payload, parsed, state);
      addRecentOpen({txid, title: parsed.manifest.name, kind: 'file', at: Date.now()});
    } else if (parsed.type === 'chunk') html = chunkHTML(txid, node, node.payload, parsed, state);
    else html = lockedHTML(txid, node, node.payload, parsed, state, parsed.manifest);
    if (token !== activeToken) return;
    root.innerHTML = html;
    if (albumPhotos) bindAlbumLightbox(root, albumPhotos);
    if (shareGate) bindShareGate(root, ctx, txid, node, state, parsed);
  } catch (error) {
    if (token !== activeToken) return;
    if (error?.code === 'CHUNKS_UNAVAILABLE') { root.innerHTML = errorHTML(txid, 'CHUNKS_UNAVAILABLE', error.message); bindRetry(root, ctx, txid); return; }
    if (error?.code === 'TXID_MISMATCH' || error?.code === 'INVALID_ARCHIVE') { root.innerHTML = errorHTML(txid, 'ARCHIVE_MISMATCH', t('viewerArchiveMismatch')); bindRetry(root, ctx, txid); return; }
    const networkCodes = ['API_UNAVAILABLE', 'RPC_UNAVAILABLE', 'RPC_WRONG_NETWORK', 'RPC_NOT_READY', 'TIMEOUT'];
    root.innerHTML = errorHTML(txid, 'ERROR', networkCodes.includes(error?.code) ? t('viewerNetworkError') : (error?.message || String(error))); bindRetry(root, ctx, txid);
  }
}

function bindRetry(root, ctx, txid) {
  const button = root.querySelector('[data-retry]');
  if (button) button.addEventListener('click', () => mountViewer(root, ctx, txid));
}

// ---------------------------------------------------------------------------
// /abrir
// ---------------------------------------------------------------------------
export function mountOpen(root, ctx) {
  activeToken++;
  revokeUrls();
  const recent = loadRecentOpen().slice(0, 6);
  root.innerHTML = `<div class="cells-page open-page">
    <div class="page-intro compact"><div><span class="eyebrow">${esc(t('openEyebrow'))}</span><h1>${esc(t('openTitle'))}</h1><p>${esc(t('openIntro'))}</p></div></div>
    <div class="surface open-surface">
      <form class="open-form" id="open-form" autocomplete="off">
        <input id="open-input" type="text" placeholder="${esc(t('openPlaceholder'))}" aria-label="${esc(t('openTitle'))}" spellcheck="false">
        <button type="submit" class="primary">${icon('icon-search')} ${esc(t('openBtn'))}</button>
      </form>
      <p class="vault-error danger" id="open-error" style="font-size:10.5px;margin:10px 0 0" hidden></p>
      <h3 style="margin:24px 0 0;font-size:12px;font-weight:500">${esc(t('openExamples'))}</h3>
      <ul class="examples-list">
        ${EXAMPLES.map((item) => `<li><a href="/c/${item.txid}" data-link>${icon(item.icon)}<span>${esc(t(item.labelKey))}</span><em>${esc(t(item.metaKey))}</em></a></li>`).join('')}
      </ul>
      ${recent.length ? `<h3 style="margin:24px 0 0;font-size:12px;font-weight:500">${esc(t('openRecent'))}</h3>${recent.map((item) => `<ul class="examples-list"><li><a href="/c/${esc(item.txid)}" data-link>${icon(item.kind === 'page' ? 'icon-note' : 'icon-file')}<span>${esc(item.title || shortTx(item.txid))}</span><em>${esc(shortTx(item.txid))}</em></a></li></ul>`).join('')}` : ''}
    </div>
  </div>`;
  root.onclick = null;
  const form = root.querySelector('#open-form');
  const error = root.querySelector('#open-error');
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const value = root.querySelector('#open-input').value.trim();
    const match = /([a-f0-9]{64})/i.exec(value);
    if (!match) { error.hidden = false; error.textContent = t('openInvalid'); return; }
    error.hidden = true;
    ctx.navigate('/c/' + match[1].toLowerCase());
  });
}
