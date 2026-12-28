// "Criar" page: template editor with live preview, fee estimate and publishing.
import * as cell from './cell.js';
import {TEMPLATES, templateById, renderTemplate, PALETTES, LOOKS, FIELD_LABELS, tokensFor} from './templates.js';
import {t, getLanguage} from './i18n.js';
import {esc, icon, bytesSize, shortTx, toast, copyText} from './ui.js';
import {qrDataUrl} from './qr.js';
import {publishSteps} from './publish.js';
import {downloadCopyFromTxs} from './backup.js';
import {addLocalCell} from './local.js';
import {optimizeImage} from './images.js';
import {PER_PUBLICATION_SOMPI, TREASURY_ADDRESS, sompiToKas, formatKasFixed, isSubscriptionActive} from './pricing.js';
import {planBoxHTML, handlePlanClick, getPlanSelection} from './plan-ui.js';
import {walletErrorText} from './wallet.js';

let photoSeq = 0;
const IMAGE_QUALITIES = {
  original: {labelKey: 'qualityOriginal', hintKey: 'qualityOriginalHint'},
  high: {labelKey: 'qualityHigh', hintKey: 'qualityHighHint', maxSide: 1600, quality: 0.82},
  medium: {labelKey: 'qualityMedium', hintKey: 'qualityMediumHint', maxSide: 1200, quality: 0.72},
  small: {labelKey: 'qualitySmall', hintKey: 'qualitySmallHint', maxSide: 900, quality: 0.62},
};
const state = {
  mode: 'page',
  templateId: 'card',
  templatesExpanded: false,
  styleExpanded: false,
  forms: {},
  device: 'phone',
  imageQuality: 'high',
  file: null,
  album: {title: '', description: '', palette: 'teal', look: 'cream', quality: 'high', photos: []},
  publishing: false,
  steps: null,
  stepStates: {},
  result: null,
  resume: null,
  estimate: {status: 'empty'},
  timer: 0,
  estimateSeq: 0,
};

function albumPhotoCountLabel(count) { return count === 1 ? t('albumGalleryCountOne') : t('albumGalleryCount', {n: count}); }
function albumTotalTxs(album = state.album) { return album.photos.reduce((sum, photo) => sum + Math.ceil(photo.bytes.length / cell.CHUNK_BYTES) + 1, 1); }
function albumReady(album = state.album) { return Boolean(String(album.title || '').trim() && album.photos.length); }

const L = (label) => (typeof label === 'string' ? t(label) : (getLanguage() === 'en' ? label.en : label.pt));
const truthy = (value) => value === true || value === '1' || value === 'true' || value === 'on';

function templateState(id) {
  if (!state.forms[id]) {
    const template = templateById(id);
    state.forms[id] = structuredClone(template.defaults);
  }
  return state.forms[id];
}
const currentTemplate = () => templateById(state.templateId);
const currentValues = () => templateState(state.templateId);

function currentHtml() {
  return renderTemplate(state.templateId, currentValues());
}

function pageTitle(html) {
  const match = /<title>([^<]{1,80})<\/title>/i.exec(html || '');
  return (match?.[1] || L(currentTemplate().labelKey)).trim();
}

export function friendlyError(error) {
  const code = error?.code || '';
  if (code === 'NO_FUNDS') return t('errNoFunds');
  if (code === 'TRANSACTION_TOO_LARGE') return t('errTxTooLarge');
  if (code === 'PAGE_TOO_LARGE') return t('errPageTooLarge');
  if (code === 'EMPTY_PAGE' || code === 'INVALID_PAYLOAD') return t('errEmptyPage');
  if (code === 'TX_NOT_ACCEPTED') return t('errTxNotAccepted');
  if (code === 'FILE_TOO_LARGE') return t('errFileTooBig');
  if (code === 'EMPTY_FILE') return t('errEmptyPage');
  if (code === 'NO_WALLET') return t('errNoWallet');
  if (code === 'WALLET_TIMEOUT') return t('walletTimeout');
  if (code === 'SIGNATURE_IN_PROGRESS') return t('walletSignatureBusy');
  if (error?.source === 'wallet' || code === 4001) return walletErrorText(error);
  if (code === 'RPC_UNAVAILABLE' || code === 'RPC_WRONG_NETWORK' || code === 'RPC_NOT_READY' || code === 'TIMEOUT') return t('errRpc');
  if (code === 'API_UNAVAILABLE') return t('viewerNetworkError');
  const message = String(error?.message || error || '');
  const lower = message.toLowerCase();
  if (error?.code === 4001 || /cancel|reject|denied|recus|user.*(abort|declin)/.test(lower)) return t('walletErrorCanceled');
  return message || t('publishErrorTitle');
}

function resetProgress() {
  if (state.publishing) return;
  state.steps = null;
  state.stepStates = {};
  state.result = null;
  state.resume = null;
}

function guessMime(name) {
  const ext = String(name || '').toLowerCase().split('.').pop();
  const map = {pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', svg: 'image/svg+xml', txt: 'text/plain', md: 'text/markdown', json: 'application/json', zip: 'application/zip', html: 'text/html', htm: 'text/html'};
  return map[ext] || 'application/octet-stream';
}

// ---------------------------------------------------------------------------
// Markup builders
// ---------------------------------------------------------------------------
function pageIntro() {
  return `<div class="page-intro compact">
    <div>
      <span class="eyebrow">${t('createEyebrow')}</span>
      <h1>${t('createTitle')}</h1>
      <p>${t('createIntro')}</p>
    </div>
  </div>`;
}

function walletStrip(ctx) {
  const wallet = ctx.state.wallet;
  if (!wallet) {
    return `<div class="access-note">${icon('wallet')}<div><strong>${t('connectPromptTitle')}</strong><p class="small" style="margin:3px 0 0">${t('connectPromptBody')}</p></div><div class="btn-row"><button type="button" class="secondary small-btn" data-open-wallet>${icon('wallet')} ${t('connectPromptBtn')}</button></div></div>`;
  }
  const balance = ctx.state.snapshot ? `${cell.sompiToKas(ctx.state.snapshot.balanceSompi)} KAS` : t('walletBalanceReading');
  return `<div class="account-strip">
    <div class="account-avatar" aria-hidden="true">${esc(wallet.name.slice(0, 1))}</div>
    <div class="account-main"><strong>${esc(wallet.name)} · ${t('walletConnectedAs')}</strong><code>${esc(wallet.address)}</code></div>
    <div class="account-side"><span class="balance-pill"><b>${esc(balance)}</b></span><span class="net-pill"><i></i>Testnet-10</span></div>
  </div>`;
}

function modeCards() {
  const modes = [
    {id: 'page', icon: 'icon-note', label: t('modePage'), desc: t('modePageDesc')},
    {id: 'album', icon: 'icon-album', label: t('modeAlbum'), desc: t('modeAlbumDesc')},
    {id: 'image', icon: 'icon-image', label: t('modeImage'), desc: t('modeImageDesc')},
    {id: 'file', icon: 'icon-file', label: t('modeFile'), desc: t('modeFileDesc')},
  ];
  return `<div class="mode-cards" role="group" aria-label="${esc(t('createEyebrow'))}">${modes.map((mode) => `<button type="button" class="mode-card" data-mode="${mode.id}" aria-pressed="${state.mode === mode.id}">${icon(mode.icon)}<span><b>${mode.label}</b><small>${mode.desc}</small></span></button>`).join('')}</div>`;
}

const FEATURED_TEMPLATE_IDS = ['card', 'simple', 'menu', 'links', 'event', 'qr'];

function orderedTemplates() {
  const featured = FEATURED_TEMPLATE_IDS.map((id) => templateById(id));
  const rest = TEMPLATES.filter((template) => !FEATURED_TEMPLATE_IDS.includes(template.id));
  return {featured, all: [...featured, ...rest]};
}

function templatePanel() {
  const {featured, all} = orderedTemplates();
  const selectedHidden = !featured.some((template) => template.id === state.templateId);
  const visible = state.templatesExpanded ? all : (selectedHidden ? [...featured, templateById(state.templateId)] : featured);
  const collapsed = !state.templatesExpanded;
  const moreCount = all.length - visible.length;
  return `<div class="surface template-panel">
    <div class="surface-title-row template-head">
      <div class="step-label"><b>01</b><span>${t('stepTemplates')}</span></div>
      <span class="tiny">${t('templatesShown', {shown: visible.length, total: all.length})}</span>
    </div>
    <div class="template-grid">${visible.map((template) => `<button type="button" class="template-card" data-template="${template.id}" aria-pressed="${state.templateId === template.id}"><span class="template-icon">${icon(template.icon)}</span><b>${t(template.labelKey)}</b><small>${t(template.descKey)}</small></button>`).join('')}</div>
    <div class="template-more-row">
      <button type="button" class="secondary small-btn" data-toggle-templates aria-expanded="${!collapsed}">${collapsed ? t('templatesShowAll', {n: all.length}) : t('templatesShowLess')}</button>
      ${collapsed && moreCount > 0 ? `<span class="tiny">${t('templatesMoreHint', {n: moreCount})}</span>` : ''}
    </div>
  </div>`;
}

function checkboxField(field, value) {
  return `<div class="field full"><label class="check-line"><input type="checkbox" data-field="${field.key}" ${truthy(value) ? 'checked' : ''}><span>${esc(L(field.label))}</span></label></div>`;
}

function listField(field, rows) {
  const list = Array.isArray(rows) ? rows : [];
  const two = field.type === 'links';
  const cols = field.columns.length;
  const rowClass = cols === 1 ? 'one' : cols === 2 ? 'two' : (field.columns.some((col) => col.key === 'price') ? 'price' : 'three');
  return `<div class="field full">
    <span class="field-label">${esc(L(field.label))}</span>
    <div class="list-field" data-list="${field.key}">
      ${list.map((row, index) => `<div class="list-row ${rowClass}">
        ${field.columns.map((col) => `<input type="text" class="${two && col.key === 'url' ? 'row-url' : (two ? 'row-label' : (col.key === 'price' ? 'row-price' : ''))}" data-field="${field.key}" data-index="${index}" data-key="${col.key}" maxlength="${col.max || 200}" placeholder="${esc(L(col.label))}" aria-label="${esc(L(col.label))}" value="${esc(row?.[col.key] ?? '')}" autocomplete="off">`).join('')}
        <button type="button" class="icon-btn" data-remove-row="${field.key}" data-index="${index}" aria-label="${esc(t('fRemove'))}" title="${esc(t('fRemove'))}">${icon('icon-trash')}</button>
      </div>`).join('')}
    </div>
    ${list.length < (field.max || 8) ? `<div class="btn-row" style="margin-top:2px"><button type="button" class="secondary small-btn" data-add-row="${field.key}">${icon('icon-plus')} ${esc(L(field.addLabel))}</button></div>` : ''}
  </div>`;
}

function imageField(field, value) {
  const has = typeof value === 'string' && /^data:image\//.test(value);
  return `<div class="field full">
    <span class="field-label"><span>${esc(L(field.label))}</span></span>
    <div class="image-field">
      ${has ? `<img class="image-field-preview" src="${esc(value)}" alt="">` : ''}
      <div class="image-field-body">
        <div class="btn-row">
          <label class="secondary small-btn image-pick-btn">${icon('icon-image')} ${esc(t(has ? 'imageChange' : 'imagePick'))}<input type="file" accept="image/*" data-image-field="${field.key}"></label>
          ${has ? `<button type="button" class="text-btn" data-clear-image="${field.key}">${esc(t('imageRemove'))}</button>` : ''}
        </div>
        <p class="tiny">${esc(t('imageHint'))}</p>
      </div>
    </div>
  </div>`;
}

function fieldsPanel(template, values) {
  const html = template.fields.map((field) => {
    if (field.type === 'checkbox') return checkboxField(field, values[field.key]);
    if (field.type === 'items' || field.type === 'links') return listField(field, values[field.key]);
    if (field.type === 'image') return imageField(field, values[field.key]);
    const max = field.max || 200;
    const label = `<span class="field-label"><span>${esc(L(field.label))}</span><span class="counter" data-counter="${field.key}">${String(values[field.key] ?? '').length}/${max}</span></span>`;
    if (field.type === 'textarea') return `<label class="field ${field.full ? 'full' : ''}">${label}<textarea data-field="${field.key}" data-max="${max}" maxlength="${max}" rows="${field.rows || 3}">${esc(values[field.key] ?? '')}</textarea></label>`;
    const type = ['date', 'time', 'email', 'tel', 'url'].includes(field.type) ? field.type : 'text';
    return `<label class="field ${field.full ? 'full' : ''}">${label}<input type="${type}" data-field="${field.key}" data-max="${max}" maxlength="${max}" value="${esc(values[field.key] ?? '')}" autocomplete="off" spellcheck="false"></label>`;
  }).join('');
  return `<div class="field-grid">${html}</div>`;
}

const FONT_TYPES = [
  {id: 'default', key: 'typeDefault'}, {id: 'sans', key: 'typeSans'}, {id: 'classic', key: 'typeClassic'},
  {id: 'round', key: 'typeRound'}, {id: 'mono', key: 'typeMono'},
];
const TEXTURES = [
  {id: 'plain', key: 'texturePlain'}, {id: 'gradient', key: 'textureGradient'}, {id: 'dots', key: 'textureDots'}, {id: 'lines', key: 'textureLines'},
];
const SHAPES = [{id: 'round', key: 'shapeRound'}, {id: 'square', key: 'shapeSquare'}];
const TEXTURE_TARGETS = [{id: 'page', key: 'targetPage'}, {id: 'card', key: 'targetCard'}, {id: 'both', key: 'targetBoth'}];

function pillGroup(attr, labelKey, options, current) {
  const active = options.some((option) => option.id === current) ? current : options[0].id;
  return `<div class="option-group">
    <span>${t(labelKey)}</span>
    <div class="look-pills">${options.map((option) => `<button type="button" data-${attr.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase())}="${option.id}" aria-pressed="${active === option.id}">${esc(t(option.key))}</button>`).join('')}</div>
  </div>`;
}

function styleOptions(values, {full = false} = {}) {
  const accent = tokensFor(values).accent;
  const custom = /^#[0-9a-f]{6}$/i.test(String(values.customAccent || '')) ? values.customAccent : accent;
  const extraCount = [
    values.type && values.type !== 'default',
    values.texture && values.texture !== 'plain',
    values.textureTarget && values.textureTarget !== 'page',
    values.shape === 'square',
    Boolean(values.customAccent),
  ].filter(Boolean).length;
  const secondary = `${pillGroup('type', 'typeLabel', FONT_TYPES, values.type)}
    ${pillGroup('texture', 'textureLabel', TEXTURES, values.texture)}
    ${pillGroup('textureTarget', 'textureTargetLabel', TEXTURE_TARGETS, values.textureTarget || 'page')}
    ${pillGroup('shape', 'shapeLabel', SHAPES, values.shape)}
    <div class="option-group">
      <span>${t('customColorLabel')}</span>
      <div class="color-field"><input type="color" data-style-color="customAccent" value="${esc(custom)}" aria-label="${esc(t('customColorLabel'))}">${values.customAccent ? `<button type="button" class="text-btn" data-clear-accent>${t('styleReset')}</button>` : ''}</div>
    </div>`;
  return `<div class="options-row">
    <div class="option-group">
      <span>${t('paletteLabel')}</span>
      <div class="swatches">${PALETTES.map((palette) => `<button type="button" class="swatch" data-palette="${palette.id}" style="--sw:${palette.accent}" title="${esc(t(palette.nameKey))}" aria-label="${esc(t(palette.nameKey))}" aria-pressed="${values.palette === palette.id}"></button>`).join('')}</div>
    </div>
    <div class="option-group">
      <span>${t('lookLabel')}</span>
      <div class="look-pills">${LOOKS.map((look) => `<button type="button" data-look="${look.id}" aria-pressed="${values.look === look.id}">${esc(t(look.nameKey))}</button>`).join('')}</div>
    </div>
    ${full ? `<div class="option-group style-toggle-group">
      <span>${t('styleMoreGroup')}</span>
      <button type="button" class="secondary small-btn style-toggle" data-toggle-style aria-expanded="${state.styleExpanded}">${esc(t('styleMore'))}${extraCount ? ` · ${extraCount}` : ''} <span class="style-caret" aria-hidden="true">${state.styleExpanded ? '▴' : '▾'}</span></button>
    </div>` : ''}
  </div>
  ${full ? `<div class="style-more" id="style-more" ${state.styleExpanded ? '' : 'hidden'}><div class="options-row">${secondary}</div></div>` : ''}`;
}

function customizePanel() {
  const template = currentTemplate();
  const values = currentValues();
  return `<div class="surface">
    <div class="surface-title-row">
      <div class="step-label"><b>02</b><span>${t('stepCustomize')}</span></div>
      <button type="button" class="text-btn" id="reset-template">${t('htmlReset')}</button>
    </div>
    ${fieldsPanel(template, values)}
    ${template.stylable ? styleOptions(values, {full: true}) : ''}
  </div>`;
}

function filePanel(ctx) {
  const isImage = state.mode === 'image';
  const accept = isImage ? 'image/*' : 'application/pdf,image/*,text/plain,.pdf,.txt,.md,.json,.zip,.doc,.docx,.xls,.xlsx,.csv';
  const file = state.file;
  const card = file ? `<div class="file-card">
    <div class="file-thumb">${file.mime.startsWith('image/') ? `<img src="${file.url}" alt="">` : (file.mime === 'application/pdf' ? 'PDF' : icon('icon-file'))}</div>
    <div class="file-meta"><strong>${esc(file.name)}</strong><span class="small">${t(file.prepared.chunks.length === 1 ? 'fileCardInfoOne' : 'fileCardInfo', {size: bytesSize(file.prepared.size), cells: file.prepared.chunks.length})}</span><span class="file-hash">${t('fileSha')} ${esc(file.prepared.sha256)}</span></div>
    <button type="button" class="text-btn" id="clear-file">${t('changeFile')}</button>
  </div>` : '';
  return `<div class="surface">
    <div class="step-label"><b>01</b><span>${isImage ? t('modeImage') : t('modeFile')}</span></div>
    <label class="dropzone" id="dropzone" for="file-input">
      ${icon('icon-image')}
      <strong>${t('dropTitle')}</strong>
      <span>${t('dropBody')}</span>
      <span class="tiny">${t(isImage ? 'dropNoteImage' : 'dropNoteFile')}</span>
      <input id="file-input" type="file" accept="${accept}" aria-label="${esc(t('dropTitle'))}">
    </label>
    <div class="example-row"><span>${t('examplesLabel')}</span><button type="button" class="text-btn" data-example="image">${t('exampleImage')}</button><button type="button" class="text-btn" data-example="pdf">${t('examplePdf')}</button></div>
    ${isImage ? `<div class="quality-box">
      <div class="option-group">
        <span>${t('imageQualityLabel')}</span>
        <div class="look-pills quality-pills">${Object.entries(IMAGE_QUALITIES).map(([id, q]) => `<button type="button" data-image-quality="${id}" aria-pressed="${state.imageQuality === id}">${esc(t(q.labelKey))}</button>`).join('')}</div>
      </div>
      <p class="tiny">${esc(t(IMAGE_QUALITIES[state.imageQuality].hintKey))}${file ? ` ${esc(t('imageQualitySignatures', {n: file.prepared.chunks.length + 1}))}` : ''}</p>
    </div>` : ''}
    ${card}
  </div>`;
}

function albumPanel() {
  const album = state.album;
  const photos = album.photos;
  return `<div class="surface">
      <div class="step-label"><b>01</b><span>${t('albumStepPhotos')}</span></div>
      <label class="dropzone" id="album-dropzone" for="album-input">
        ${icon('icon-album')}
        <strong>${t('albumDropTitle')}</strong>
        <span>${t('albumDropBody')}</span>
        <span class="tiny">${t('albumDropNote')}</span>
        <input id="album-input" type="file" accept="image/*" multiple aria-label="${esc(t('albumDropTitle'))}">
      </label>
      <div class="quality-box">
        <div class="option-group">
          <span>${t('albumQualityLabel')}</span>
          <div class="look-pills quality-pills">${['high', 'medium', 'small'].map((id) => `<button type="button" data-album-quality="${id}" aria-pressed="${album.quality === id}">${esc(t(IMAGE_QUALITIES[id].labelKey))}</button>`).join('')}</div>
        </div>
        <p class="tiny">${esc(t(IMAGE_QUALITIES[album.quality]?.hintKey || 'qualityHighHint'))}${photos.length ? ` ${esc(t('albumQualitySignatures', {photos: photos.length, n: albumTotalTxs()}))}` : ''}</p>
      </div>
      ${photos.length ? `<div class="album-photo-grid">${photos.map((photo) => `<div class="album-photo-card" data-photo="${photo.id}">
        <div class="album-photo-thumb"><img src="${photo.url}" alt=""><button type="button" class="album-photo-remove" data-album-remove="${photo.id}" aria-label="${esc(t('fRemove'))}" title="${esc(t('fRemove'))}">${icon('icon-trash')}</button></div>
        <input type="text" data-album-caption="${photo.id}" maxlength="160" placeholder="${esc(t('albumPhotoCaption'))}" aria-label="${esc(t('albumPhotoCaption'))}" value="${esc(photo.caption)}" autocomplete="off">
        <span class="album-photo-meta">${esc(photo.name)} · ${bytesSize(photo.bytes.length)}${photo.optimized ? ` · ${esc(t('albumPhotoOptimized', {before: bytesSize(photo.originalBytes), after: bytesSize(photo.bytes.length)}))}` : ''}</span>
      </div>`).join('')}</div>` : ''}
      <p class="tiny" style="margin-top:10px">${photos.length}/${cell.MAX_ALBUM_PHOTOS} · ${esc(t('albumLimit', {n: cell.MAX_ALBUM_PHOTOS}))}</p>
    </div>
    <div class="surface">
      <div class="step-label"><b>02</b><span>${t('albumStepDetails')}</span></div>
      <div class="field-grid">
        <label class="field full"><span class="field-label"><span>${t('albumTitle')}</span><span class="counter" id="album-title-counter">${album.title.length}/80</span></span><input id="album-title" type="text" maxlength="80" placeholder="${esc(t('albumTitlePlaceholder'))}" value="${esc(album.title)}" autocomplete="off"></label>
        <label class="field full"><span class="field-label"><span>${t('albumDescription')}</span><span class="counter" id="album-description-counter">${album.description.length}/300</span></span><textarea id="album-description" rows="3" maxlength="300" placeholder="${esc(t('albumDescriptionPlaceholder'))}">${esc(album.description)}</textarea></label>
      </div>
      ${styleOptions({palette: album.palette, look: album.look})}
      <p class="public-warning">${t('albumPublicWarning')}</p>
    </div>`;
}

function previewPanel() {
  const isPage = state.mode === 'page';
  const subKey = isPage ? 'previewNote' : state.mode === 'album' ? 'previewAlbumNote' : (state.mode === 'image' ? 'modeImageDesc' : 'modeFileDesc');
  return `<div class="surface preview-surface">
    <div class="preview-head">
      <div><h3>${t('previewTitle')}</h3><div class="small">${t(subKey)}</div></div>
      ${isPage ? `<div class="device-toggle" role="group" aria-label="${t('previewTitle')}"><button type="button" data-device="phone" aria-pressed="${state.device === 'phone'}">${t('previewPhone')}</button><button type="button" data-device="desktop" aria-pressed="${state.device === 'desktop'}">${t('previewDesktop')}</button></div>` : ''}
    </div>
    <div class="preview-stage" id="preview-stage"></div>
    <div class="preview-foot"><div class="preview-metrics" id="preview-metrics"></div><span class="tiny">${t(isPage ? 'metricsFee' : state.mode === 'album' ? 'albumDropNote' : 'modeFileDesc')}</span></div>
  </div>`;
}

function publishPanelShell(ctx) {
  return `<div class="surface publish-surface">
    <div class="step-label"><b>03</b><span>${t('stepPublish')}</span></div>
    ${planBoxHTML(ctx)}
    <div id="publish-body"></div>
  </div>`;
}

function summaryHTML(ctx) {
  const est = state.estimate;
  const rows = [];
  let txCount = 0;
  if (state.mode === 'page') {
    rows.push(`<span><b>${t('publishSummaryPage')}</b></span>`);
    if (est.byteSize) rows.push(`<span>${bytesSize(est.byteSize)}</span>`);
    txCount = 1;
  } else if (state.mode === 'album') {
    const album = state.album;
    txCount = album.photos.length ? albumTotalTxs(album) : 0;
    if (!album.photos.length) rows.push(`<span><b>${t('albumNeedPhotos')}</b></span>`);
    else rows.push(`<span><b>${t(album.photos.length === 1 ? 'publishSummaryAlbumOne' : 'publishSummaryAlbum', {n: album.photos.length, tx: txCount})}</b> · ${bytesSize(est.byteSize || 0)}</span>`);
    if (!String(album.title || '').trim()) rows.push(`<span class="fee-line">${t('albumNeedTitle')}</span>`);
  } else if (state.file) {
    const n = state.file.prepared.chunks.length;
    rows.push(`<span><b>${t(n === 1 ? 'publishSummaryFileOne' : 'publishSummaryFile', {n, tx: n + 1})}</b> · ${bytesSize(state.file.prepared.size)}</span>`);
    txCount = n + 1;
  } else {
    rows.push(`<span><b>${t('errNoFile')}</b></span>`);
  }
  if (est.status === 'ready') {
    const network = est.networkFeeSompi ?? est.feeSompi;
    const app = est.appFeeSompi || '0';
    const total = est.totalFeeSompi ?? (BigInt(network) + BigInt(app)).toString();
    rows.push(`<span class="fee-line">${t('feeNetworkLine', {fee: `<b>${cell.sompiToKas(network)} KAS</b>`})}</span>`);
    rows.push(`<span class="fee-line">${BigInt(app) > 0n ? t('feeAppLine', {fee: `<b>${formatKasFixed(app)} KAS</b>`}) : esc(t('feeAppIncluded'))}</span>`);
    rows.push(`<span class="fee-line fee-total">${t('feeTotalLine', {total: `<b>${cell.sompiToKas(total)} KAS</b>`})}</span>`);
  }
  else if (est.status === 'need-wallet') rows.push(`<span class="fee-line">${t('metricsNoWallet')}</span>`);
  else if (est.status === 'loading') rows.push(`<span class="fee-line">${t('metricsEstimating')}</span>`);
  else if (est.status === 'error') rows.push(`<span class="fee-line" style="color:#e7ab90">${esc(friendlyError(est.error))}</span>`);
  if (txCount > 1) rows.push(`<span class="tiny">${t('publishSummarySign', {tx: txCount})}</span>`);
  return rows.join('');
}

function stepItemHTML(step) {
  const info = state.stepStates[step.id] || {state: 'pending'};
  let iconHTML = '·';
  let meta = '';
  if (['sign', 'submit', 'accept'].includes(info.state)) iconHTML = '<span class="spinner"></span>';
  else if (info.state === 'done') iconHTML = '✓';
  else if (info.state === 'error') iconHTML = '✕';
  if (info.txid) meta = shortTx(info.txid);
  if (info.state === 'done' && info.feeSompi && state.mode !== 'vault') meta += ` · ${cell.sompiToKas(info.feeSompi)} KAS`;
  return `<li data-step="${esc(step.id)}" data-state="${esc(info.state)}"><span class="st-icon">${iconHTML}</span><span class="st-main">${esc(step.label)}</span><span class="st-meta">${esc(meta)}</span></li>`;
}

function contentReady() {
  if (state.mode === 'album') return albumReady();
  if (state.mode === 'image' || state.mode === 'file') return Boolean(state.file);
  return true;
}

function planPending(ctx) {
  return getPlanSelection() === 'monthly' && !isSubscriptionActive(ctx?.state?.subscription);
}

function resultHTML(result) {
  const isVault = result.kind === 'vault';
  const titleKey = isVault ? 'publishResultVault' : result.kind === 'page' ? 'publishResultPage' : result.kind === 'album' ? 'publishResultAlbum' : 'publishResultFile';
  let qr = '';
  if (!isVault) {
    try { qr = `<div class="result-qr"><img src="${qrDataUrl(result.link, {cellSize: 3, margin: 1})}" alt="QR do link" width="76" height="76"><span class="tiny">${t('qrHint')}</span></div>`; } catch {}
  }
  const next = result.kind === 'page'
    ? `<div class="result-next"><span>${t('nextImageHint')}</span><button type="button" class="secondary small-btn" data-try="image">${t('tryImage')}</button><button type="button" class="secondary small-btn" data-try="file">${t('tryFile')}</button></div>`
    : '';
  return `<div class="result-box" id="publish-result-box">
    <div class="result-head"><span class="st-icon">✓</span><strong>${t(titleKey)}</strong></div>
    <p>${t('publishMeta', {n: result.cells, fee: `<b>${cell.sompiToKas(result.totalFeeSompi)} KAS</b>`, seconds: (result.totalMs / 1000).toFixed(1)})} <code>${esc(result.txid)}</code></p>
    ${BigInt(result.appFeeSompi || '0') > 0n ? `<p class="tiny">${t('feeResultBreakdown', {network: cell.sompiToKas(result.networkFeeSompi || '0'), app: formatKasFixed(result.appFeeSompi)})}</p>` : ''}
    ${isVault ? `<p>${t('publishResultVaultNote')}</p>` : `
    <div class="link-row"><input id="result-link" type="text" readonly value="${esc(result.link)}" aria-label="Link"><button type="button" class="primary small-btn" id="copy-result-link">${t('copyLink')}</button><a class="secondary small-btn" href="/c/${esc(result.txid)}" data-link>${t('openCell')}</a></div>
    ${qr}
    <div class="result-actions"><button type="button" class="secondary small-btn" id="download-result-copy">${icon('icon-download')} ${t('downloadCopy')}</button><button type="button" class="text-btn" data-new-cell>${t('newCell')}</button></div>
    ${next}`}
  </div>`;
}

function publishBodyHTML(ctx) {
  if (state.steps) {
    const list = `<ol class="steps-list" id="publish-steps">${state.steps.map(stepItemHTML).join('')}</ol>`;
    let extra = '';
    if (state.result?.error) extra = `<div class="result-box error"><div class="result-head"><span class="st-icon">✕</span><strong>${t('publishErrorTitle')}</strong></div><p>${esc(friendlyError(state.result.error))}</p></div>`;
    else if (state.result) extra = resultHTML(state.result);
    let button = '';
    const resuming = Boolean(state.result?.error && state.resume?.results?.length);
    if (!state.result || state.result.error) {
      const ready = Boolean(ctx.state.wallet && state.estimate.status === 'ready' && contentReady() && !planPending(ctx) && !state.publishing);
      button = `<button type="button" class="primary wide" id="publish-button" ${ready ? '' : 'disabled'}>${state.publishing ? `<span class="spinner"></span> ${t('publishWorking')}` : `${icon('upload')} ${resuming ? t('resumePublishBtn') : t('publishBtn')}`}</button>${resuming ? `<p class="tiny" style="margin-top:8px">${t('resumePublishNote')}</p>` : ''}`;
    }
    return list + extra + button;
  }
  const ready = Boolean(ctx.state.wallet && state.estimate.status === 'ready' && contentReady() && !planPending(ctx));
  const txHint = state.mode === 'page' ? 1 : state.mode === 'album' ? albumTotalTxs() : (state.file ? state.file.prepared.chunks.length + 1 : 1);
  return `<div class="publish-summary" id="publish-summary">${summaryHTML(ctx)}</div>
    ${planPending(ctx) ? `<p class="plan-pending-note">${t('planPendingPublish')}</p>` : ''}
    <button type="button" class="primary wide" id="publish-button" ${ready ? '' : 'disabled'}>${icon('upload')} ${t('publishBtn')}</button>
    <p class="tiny" style="margin-top:10px">${t('publishSummarySign', {tx: txHint})}</p>`;
}

function fileStageHTML() {
  const file = state.file;
  if (!file) {
    return `<div class="empty-state" style="background:transparent">${icon(state.mode === 'image' ? 'icon-image' : 'icon-file')}<h3>${t('dropTitle')}</h3><p>${t(state.mode === 'image' ? 'dropNoteImage' : 'dropNoteFile')}</p></div>`;
  }
  if (file.mime.startsWith('image/')) return `<div class="preview-frame-wrap" style="background:#0b1011"><img src="${file.url}" alt="${esc(file.name)}" style="width:100%;height:100%;object-fit:contain;display:block"></div>`;
  if (file.mime === 'application/pdf') return `<div class="preview-frame-wrap"><iframe class="preview-frame" src="${file.url}" title="${esc(t('filePreviewPdf'))}"></iframe></div>`;
  return `<div class="stage-simple"><h3>${esc(file.name)}</h3><p>${bytesSize(file.bytes.length)}</p></div>`;
}

// ---------------------------------------------------------------------------
// Painters (DOM updates without full re-render)
// ---------------------------------------------------------------------------
function paintAlbumPreview(stage) {
  const album = state.album;
  const sig = JSON.stringify([album.title, album.description, album.palette, album.look, album.photos.map((photo) => photo.url)]);
  if (stage._sig === sig && stage.querySelector('.album-preview-card')) return;
  stage._sig = sig;
  const x = tokensFor({palette: album.palette, look: album.look});
  const photos = album.photos;
  stage.innerHTML = `<div class="album-preview-card" style="background:${x.card};border-color:${x.line};color:${x.ink}">
    <div><div style="font-size:9px;letter-spacing:.1em;text-transform:uppercase;color:${x.accent};font-weight:650">${esc(photos.length ? albumPhotoCountLabel(photos.length) : t('modeAlbum'))}</div>
    <h3 style="margin-top:5px">${esc(album.title.trim() || t('albumTitlePlaceholder'))}</h3>
    ${album.description.trim() ? `<p style="margin-top:4px">${esc(album.description.trim())}</p>` : ''}</div>
    ${photos.length ? `<div class="album-preview-grid">${photos.slice(0, 9).map((photo) => `<img src="${photo.url}" alt="">`).join('')}</div>` : `<div class="album-preview-empty">${t('albumPreviewEmpty')}</div>`}
  </div>`;
}

function paintPreview(root) {
  const stage = root.querySelector('#preview-stage');
  if (!stage) return;
  if (state.mode === 'album') {
    stage.classList.remove('phone');
    paintAlbumPreview(stage);
    return;
  }
  if (state.mode === 'page') {
    let wrap = stage.querySelector('#preview-frame-wrap');
    let frame = stage.querySelector('#preview-frame');
    if (!frame || !wrap) {
      stage.innerHTML = `<div class="preview-frame-wrap" id="preview-frame-wrap"><iframe class="preview-frame" id="preview-frame" title="${esc(t('previewTitle'))}" sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox"></iframe></div>`;
      wrap = stage.querySelector('#preview-frame-wrap');
      frame = stage.querySelector('#preview-frame');
    }
    stage.classList.toggle('phone', state.device === 'phone');
    const html = currentHtml();
    if (frame._html !== html) { frame._html = html; frame.srcdoc = html || '<!doctype html><html><body style="font-family:sans-serif;color:#888;padding:24px">—</body></html>'; }
  } else {
    stage.classList.remove('phone');
    const file = state.file;
    const sig = file ? file.url : 'none:' + state.mode;
    if (stage._sig !== sig) { stage._sig = sig; stage.innerHTML = fileStageHTML(); }
  }
  for (const button of root.querySelectorAll('[data-device]')) button.setAttribute('aria-pressed', String(button.dataset.device === state.device));
}

function paintMetrics(root, ctx) {
  const el = root.querySelector('#preview-metrics');
  if (!el) return;
  const est = state.estimate;
  const parts = [];
  if (est.cellsCount) { parts.push(`<span><b>${est.cellsCount}</b> ${t(est.cellsCount === 1 ? 'metricsCellOne' : 'metricsCells')}</span>`); parts.push(`<span><b>${bytesSize(est.byteSize)}</b></span>`); }
  if (est.status === 'ready') {
    const network = est.networkFeeSompi ?? est.feeSompi;
    const app = BigInt(est.appFeeSompi || '0');
    parts.push(`<span class="fee">${t('metricsFee')} ≈ <b>${cell.sompiToKas(network)} KAS</b></span>`);
    if (app > 0n) parts.push(`<span class="fee">${t('metricsAppFee')} <b>${formatKasFixed(app)} KAS</b></span>`);
    else if (isSubscriptionActive(ctx?.state?.subscription)) parts.push(`<span>${t('metricsPlanIncluded')}</span>`);
  }
  else if (est.status === 'need-wallet') parts.push(`<span>${t('metricsNoWallet')}</span>`);
  else if (est.status === 'loading') parts.push(`<span>${t('metricsEstimating')}</span>`);
  else if (est.status === 'error') parts.push(`<span>${esc(friendlyError(est.error))}</span>`);
  el.innerHTML = parts.join('');
}

function paintPublishPanel(root, ctx) {
  const body = root.querySelector('#publish-body');
  if (body) body.innerHTML = publishBodyHTML(ctx);
}

function paintAll(root, ctx) {
  paintPreview(root);
  paintMetrics(root, ctx);
  paintPublishPanel(root, ctx);
}

// ---------------------------------------------------------------------------
// Estimate
// ---------------------------------------------------------------------------
function estimateInputs() {
  if (state.mode === 'album') {
    const album = state.album;
    if (!album.photos.length) return {empty: true};
    try {
      const lengths = [];
      let byteSize = 0;
      for (const photo of album.photos) {
        byteSize += photo.bytes.length;
        const chunks = [];
        let offset = 0, index = 0;
        while (offset < photo.bytes.length) {
          const size = Math.min(cell.CHUNK_BYTES, photo.bytes.length - offset);
          chunks.push({txid: index.toString(16).padStart(64, '0'), sha256: '0'.repeat(64), size});
          lengths.push(7 + size);
          offset += size; index++;
        }
        lengths.push(cell.encodeManifest({v: 1, kind: 'file', name: photo.name, mime: photo.mime, size: photo.bytes.length, sha256: '0'.repeat(64), created: 1700000000000, chunks}).length);
      }
      lengths.push(cell.encodeAlbum({v: 1, kind: 'album', title: String(album.title || '').trim() || 'Album', description: String(album.description || '').trim(), palette: album.palette, look: album.look, created: 1700000000000, photos: album.photos.map((photo, index) => ({txid: (index + 1).toString(16).padStart(64, 'a'), caption: String(photo.caption || '').trim().slice(0, 160), ...(photo.width && photo.height ? {width: photo.width, height: photo.height} : {})}))}).length);
      return {lengths, cellsCount: lengths.length, byteSize};
    } catch (error) { return {error}; }
  }
  if (state.mode === 'page') {
    let html;
    try { html = currentHtml(); } catch { html = ''; }
    let payload;
    try { payload = cell.encodePage(html); } catch (error) { return {error}; }
    return {lengths: [payload.length], cellsCount: 1, byteSize: payload.length};
  }
  const prepared = state.file?.prepared;
  if (!prepared) return {empty: true};
  try {
    const created = 1700000000000;
    const dummy = {v: 1, kind: 'file', name: prepared.name, mime: prepared.mime, size: prepared.size, sha256: prepared.sha256, created, chunks: prepared.chunks.map((chunk, index) => ({txid: index.toString(16).padStart(64, '0'), sha256: chunk.sha256, size: chunk.data.length}))};
    const lengths = [...prepared.chunks.map((chunk) => 7 + chunk.data.length), cell.encodeManifest(dummy).length];
    return {lengths, cellsCount: prepared.chunks.length + 1, byteSize: prepared.size};
  } catch (error) { return {error}; }
}

async function recomputeEstimate(root, ctx) {
  const seq = ++state.estimateSeq;
  const inputs = estimateInputs();
  if (inputs.error) { state.estimate = {status: 'error', error: inputs.error}; if (seq === state.estimateSeq) { paintMetrics(root, ctx); paintPublishPanel(root, ctx); } return; }
  if (inputs.empty) { state.estimate = {status: 'empty'}; if (seq === state.estimateSeq) { paintMetrics(root, ctx); paintPublishPanel(root, ctx); } return; }
  if (!ctx.state.wallet || !ctx.state.snapshot) {
    state.estimate = {status: ctx.state.wallet ? 'loading' : 'need-wallet', cellsCount: inputs.cellsCount, byteSize: inputs.byteSize};
    if (seq === state.estimateSeq) { paintMetrics(root, ctx); paintPublishPanel(root, ctx); }
    return;
  }
  state.estimate = {status: 'loading', cellsCount: inputs.cellsCount, byteSize: inputs.byteSize};
  paintMetrics(root, ctx);
  let next;
  try {
    const sdk = await ctx.getSdk();
    const chargeAppFee = !isSubscriptionActive(ctx.state.subscription);
    const appFeeSompi = chargeAppFee ? PER_PUBLICATION_SOMPI : 0n;
    let networkFeeSompi = 0n;
    for (let index = 0; index < inputs.lengths.length; index++) {
      const length = inputs.lengths[index];
      const plan = cell.estimateCellPlan({
        sdk, address: ctx.state.wallet.address, snapshot: ctx.state.snapshot, payloadBytes: length,
        ...(chargeAppFee && index === 0 ? {appFeeSompi, feeAddress: TREASURY_ADDRESS} : {}),
      });
      networkFeeSompi += BigInt(plan.feeSompi);
    }
    next = {
      status: 'ready', feeSompi: networkFeeSompi.toString(), networkFeeSompi: networkFeeSompi.toString(),
      appFeeSompi: appFeeSompi.toString(), totalFeeSompi: (networkFeeSompi + appFeeSompi).toString(),
      cellsCount: inputs.cellsCount, byteSize: inputs.byteSize,
    };
  } catch (error) {
    next = {status: 'error', error, cellsCount: inputs.cellsCount, byteSize: inputs.byteSize};
  }
  if (seq !== state.estimateSeq) return;
  state.estimate = next;
  paintMetrics(root, ctx);
  paintPublishPanel(root, ctx);
}

// ---------------------------------------------------------------------------
// Editing handlers
// ---------------------------------------------------------------------------
let updateTimer = 0;
function scheduleUpdate(root, ctx, {immediate = false} = {}) {
  resetProgress();
  paintPreview(root);
  paintPublishPanel(root, ctx);
  clearTimeout(updateTimer);
  updateTimer = setTimeout(() => { if (root.isConnected) recomputeEstimate(root, ctx); }, immediate ? 20 : 220);
}

function updateCounter(root, target) {
  if (!target?.dataset?.field) return;
  const counter = root.querySelector(`[data-counter="${CSS.escape(target.dataset.field)}"]`);
  if (counter) counter.textContent = `${String(target.value ?? '').length}/${target.dataset.max || 200}`;
}

function handleFieldInput(root, ctx, target) {
  const values = currentValues();
  if (target.dataset.field) {
    const key = target.dataset.field;
    const value = target.type === 'checkbox' ? (target.checked ? '1' : '') : target.value;
    if (target.dataset.index !== undefined) {
      const index = Number(target.dataset.index);
      const list = Array.isArray(values[key]) ? values[key] : (values[key] = []);
      if (!list[index]) list[index] = {};
      list[index][target.dataset.key] = value;
    } else {
      values[key] = value;
    }
    updateCounter(root, target);
    scheduleUpdate(root, ctx);
    return;
  }
  if (target.dataset.styleColor) {
    values[target.dataset.styleColor] = target.value;
    const reset = root.querySelector('[data-clear-accent]');
    if (!reset) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'text-btn';
      button.dataset.clearAccent = '';
      button.textContent = t('styleReset');
      target.insertAdjacentElement('afterend', button);
    }
    scheduleUpdate(root, ctx);
  }
}

function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(reader.error || Error('IMAGE_READ'));
    reader.readAsDataURL(blob);
  });
}

async function encodeEmbeddedImage(file, {maxLength = 30 * 1024, attempts = [{maxSide: 1000, quality: 0.78}, {maxSide: 780, quality: 0.7}, {maxSide: 600, quality: 0.62}, {maxSide: 440, quality: 0.55}]} = {}) {
  let dataUrl = '';
  for (const options of attempts) {
    const optimized = await optimizeImage(file, {...options, force: true});
    const mime = /^image\/(png|jpeg|webp|gif)$/.test(optimized.mime) ? optimized.mime : 'image/jpeg';
    dataUrl = await blobToDataUrl(new Blob([optimized.bytes], {type: mime}));
    if (dataUrl.length <= maxLength) return dataUrl;
  }
  return dataUrl;
}

async function loadTemplateImage(root, ctx, fieldKey, fileLike) {
  if (!fileLike) return;
  if (!/^image\//.test(fileLike.type || '')) { toast(t('errImageFieldTooBig')); return; }
  const profile = fieldKey === 'photoDataUrl';
  const limit = profile ? 12 * 1024 : 32 * 1024;
  try {
    const dataUrl = await encodeEmbeddedImage(fileLike, profile ? {
      maxLength: 11 * 1024,
      attempts: [{maxSide: 360, quality: 0.82}, {maxSide: 280, quality: 0.76}, {maxSide: 220, quality: 0.7}, {maxSide: 160, quality: 0.64}],
    } : {});
    if (!/^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(dataUrl) || dataUrl.length > limit) throw Error('IMAGE_TOO_BIG');
    currentValues()[fieldKey] = dataUrl;
    resetProgress();
    render(root, ctx);
  } catch {
    toast(t('errImageFieldTooBig'), {duration: 4200});
  }
}

function render(root, ctx) {
  root.innerHTML = `<div class="cells-page">
    ${pageIntro()}
    ${walletStrip(ctx)}
    <div class="studio-grid">
      <div class="studio-col">
        ${modeCards()}
        ${state.mode === 'page' ? templatePanel() + customizePanel() : state.mode === 'album' ? albumPanel() : filePanel(ctx)}
      </div>
      <aside class="studio-side">
        ${previewPanel()}
        ${publishPanelShell(ctx)}
      </aside>
    </div>
  </div>`;
  paintPreview(root);
  paintMetrics(root, ctx);
  paintPublishPanel(root, ctx);
  recomputeEstimate(root, ctx);
}

async function setMode(root, ctx, mode) {
  if (state.publishing || state.mode === mode) return;
  state.mode = mode;
  resetProgress();
  render(root, ctx);
}

function setTemplate(root, ctx, id) {
  if (state.publishing || state.templateId === id) return;
  state.templateId = id;
  resetProgress();
  render(root, ctx);
}

async function applyImageQuality(original, qualityId) {
  const q = IMAGE_QUALITIES[qualityId];
  if (!q || qualityId === 'original') return original;
  const optimized = await optimizeImage({name: original.name, type: original.mime, size: original.bytes.length, arrayBuffer: async () => original.bytes.slice().buffer}, {maxSide: q.maxSide, quality: q.quality, force: true});
  return {bytes: optimized.bytes, name: optimized.name, mime: optimized.mime, width: optimized.width, height: optimized.height, optimized: Boolean(optimized.optimized), originalBytes: original.bytes.length};
}

function albumOptimizeOptions(qualityId) {
  const q = IMAGE_QUALITIES[qualityId] || IMAGE_QUALITIES.high;
  return {maxSide: q.maxSide, quality: q.quality, force: true};
}

async function optimizeAlbumSource(source, qualityId) {
  return optimizeImage({name: source.name, type: source.type, size: source.bytes.length, arrayBuffer: async () => source.bytes.slice().buffer}, albumOptimizeOptions(qualityId));
}

async function setImageQuality(root, ctx, qualityId) {
  if (state.publishing || !IMAGE_QUALITIES[qualityId]) return;
  state.imageQuality = qualityId;
  if (state.mode === 'image' && state.file?.original) {
    try {
      const original = state.file.original;
      const output = await applyImageQuality(original, qualityId);
      const prepared = await cell.prepareFile(output.name, output.mime, output.bytes);
      if (state.file.url) { try { URL.revokeObjectURL(state.file.url); } catch {} }
      state.file = {...state.file, bytes: output.bytes, width: output.width, height: output.height, name: prepared.name, mime: prepared.mime, prepared, url: URL.createObjectURL(new Blob([output.bytes], {type: prepared.mime}))};
    } catch (error) { toast(friendlyError(error)); }
  }
  resetProgress();
  render(root, ctx);
}

async function setAlbumQuality(root, ctx, qualityId) {
  if (state.publishing || !['high', 'medium', 'small'].includes(qualityId) || state.album.quality === qualityId) return;
  state.album.quality = qualityId;
  for (const photo of state.album.photos) {
    if (!photo.source) continue;
    try {
      const optimized = await optimizeAlbumSource(photo.source, qualityId);
      if (optimized.bytes.length > cell.MAX_FILE_BYTES) continue;
      if (photo.url) { try { URL.revokeObjectURL(photo.url); } catch {} }
      photo.name = optimized.name; photo.mime = optimized.mime; photo.bytes = optimized.bytes;
      photo.width = optimized.width; photo.height = optimized.height;
      photo.originalBytes = photo.source.bytes.length; photo.optimized = Boolean(optimized.optimized);
      photo.url = URL.createObjectURL(new Blob([optimized.bytes], {type: optimized.mime}));
    } catch {}
  }
  resetProgress();
  render(root, ctx);
}

async function loadFile(root, ctx, fileLike) {
  if (!fileLike) return;
  if (fileLike.size > cell.MAX_FILE_BYTES) { toast(t('errFileTooBig')); return; }
  try {
    const bytes = new Uint8Array(await fileLike.arrayBuffer());
    const name = fileLike.name || 'ficheiro';
    const mime = fileLike.type || guessMime(name);
    const original = {bytes, name, mime};
    const output = state.mode === 'image' ? await applyImageQuality(original, state.imageQuality) : original;
    const prepared = await cell.prepareFile(output.name, output.mime || 'application/octet-stream', output.bytes);
    if (state.file?.url) { try { URL.revokeObjectURL(state.file.url); } catch {} }
    state.file = {original, bytes: output.bytes, name: prepared.name, mime: prepared.mime, prepared, url: URL.createObjectURL(new Blob([output.bytes], {type: prepared.mime}))};
    resetProgress();
    render(root, ctx);
  } catch (error) {
    toast(friendlyError(error));
  }
}

function clearFile(root, ctx) {
  if (state.publishing) return;
  if (state.file?.url) { try { URL.revokeObjectURL(state.file.url); } catch {} }
  state.file = null;
  resetProgress();
  render(root, ctx);
}

async function loadExample(root, ctx, kind) {
  try {
    const response = await fetch(kind === 'image' ? '/examples/cartaz.jpg' : '/examples/documento.pdf');
    if (!response.ok) throw Error('Exemplo indisponível.');
    const bytes = new Uint8Array(await response.arrayBuffer());
    const name = kind === 'image' ? 'cartaz.jpg' : 'documento.pdf';
    const type = kind === 'image' ? 'image/jpeg' : 'application/pdf';
    await loadFile(root, ctx, {name, type, size: bytes.length, arrayBuffer: async () => bytes.buffer});
  } catch (error) { toast(friendlyError(error)); }
}

async function loadAlbumFiles(root, ctx, fileList) {
  const files = [...(fileList || [])].filter(Boolean);
  if (!files.length) return;
  const album = state.album;
  let skipped = 0;
  for (const file of files) {
    if (album.photos.length >= cell.MAX_ALBUM_PHOTOS) { skipped++; continue; }
    if (file.size > 30 * 1024 * 1024) { skipped++; continue; }
    try {
      const source = {name: file.name || 'foto.jpg', type: file.type || '', bytes: new Uint8Array(await file.arrayBuffer())};
      const optimized = await optimizeAlbumSource(source, album.quality);
      if (optimized.bytes.length > cell.MAX_FILE_BYTES) { skipped++; continue; }
      const url = URL.createObjectURL(new Blob([optimized.bytes], {type: optimized.mime}));
      album.photos.push({
        id: ++photoSeq, source, name: optimized.name, mime: optimized.mime, bytes: optimized.bytes,
        width: optimized.width, height: optimized.height, originalBytes: source.bytes.length,
        optimized: Boolean(optimized.optimized), url, caption: '',
      });
    } catch { skipped++; }
  }
  if (skipped) toast(album.photos.length >= cell.MAX_ALBUM_PHOTOS && skipped === files.length ? t('albumLimit', {n: cell.MAX_ALBUM_PHOTOS}) : t('errFileTooBig'));
  resetProgress();
  render(root, ctx);
}

async function publishCurrent(root, ctx) {
  if (state.publishing) return;
  if (!ctx.state.wallet) { ctx.openWalletDialog(); return; }
  if (planPending(ctx)) { toast(t('planPendingPublish'), {duration: 5200}); return; }
  const createdAt = Date.now();
  let steps, meta;
  if (state.mode === 'album') {
    const album = state.album;
    if (!String(album.title || '').trim()) { toast(t('albumNeedTitle')); return; }
    if (!album.photos.length) { toast(t('albumNeedPhotos')); return; }
    const preparedPhotos = [];
    for (const photo of album.photos) {
      try { preparedPhotos.push({photo, prepared: await cell.prepareFile(photo.name, photo.mime, photo.bytes)}); }
      catch (error) { toast(friendlyError(error)); return; }
    }
    const albumSteps = [];
    const manifestIndexes = [];
    let photoTotalBytes = 0;
    preparedPhotos.forEach(({photo, prepared}, index) => {
      photoTotalBytes += prepared.size;
      const n = prepared.chunks.length;
      prepared.chunks.forEach((chunk, k) => albumSteps.push({
        id: `album-${index}-chunk-${k}`, label: t('albumStepPhotoChunk', {p: index + 1, total: preparedPhotos.length, i: k + 1, n}),
        payload: () => cell.encodeChunk(chunk.index, chunk.data),
      }));
      manifestIndexes.push(albumSteps.length);
      albumSteps.push({
        id: `album-${index}-manifest`, label: t('albumStepPhotoManifest', {p: index + 1, total: preparedPhotos.length}),
        payload: (txids) => cell.encodeManifest({v: 1, kind: 'file', name: prepared.name, mime: prepared.mime, size: prepared.size, sha256: prepared.sha256, created: createdAt, chunks: prepared.chunks.map((chunk, c) => ({txid: txids[txids.length - n + c], sha256: chunk.sha256, size: chunk.data.length}))}),
      });
    });
    albumSteps.push({
      id: 'album-manifest', label: t('albumStepManifest'),
      payload: (txids) => cell.encodeAlbum({v: 1, kind: 'album', title: album.title.trim(), description: String(album.description || '').trim(), palette: album.palette, look: album.look, created: createdAt, photos: preparedPhotos.map(({photo}, index) => ({txid: txids[manifestIndexes[index]], caption: String(photo.caption || '').trim().slice(0, 160), ...(photo.width && photo.height ? {width: photo.width, height: photo.height} : {})}))}),
    });
    steps = albumSteps;
    meta = {kind: 'album', title: album.title.trim(), mime: 'application/x-kaspacell-album', size: photoTotalBytes};
  } else if (state.mode === 'page') {
    let html, payload;
    try { html = currentHtml(); payload = cell.encodePage(html); } catch (error) { toast(friendlyError(error)); return; }
    steps = [{id: 'page', label: t('stepLabelPage'), payload: () => payload}];
    meta = {kind: 'page', title: pageTitle(html), mime: 'text/html', size: payload.length};
  } else {
    const prepared = state.file?.prepared;
    if (!prepared) { toast(t('errNoFile')); return; }
    const chunkSteps = prepared.chunks.map((chunk, index) => ({
      id: 'chunk-' + index, label: t('stepLabelChunk', {i: index + 1, n: prepared.chunks.length}),
      payload: () => cell.encodeChunk(chunk.index, chunk.data),
    }));
    chunkSteps.push({
      id: 'manifest', label: t('stepLabelManifest'),
      payload: (txids) => cell.encodeManifest({v: 1, kind: 'file', name: prepared.name, mime: prepared.mime, size: prepared.size, sha256: prepared.sha256, created: createdAt, chunks: prepared.chunks.map((chunk, index) => ({txid: txids[index], sha256: chunk.sha256, size: chunk.data.length}))}),
    });
    steps = chunkSteps;
    meta = {kind: 'file', title: prepared.name, mime: prepared.mime, size: prepared.size};
  }
  state.publishing = true;
  state.steps = steps.map((step) => ({id: step.id, label: step.label}));
  state.stepStates = {};
  state.result = null;
  paintPublishPanel(root, ctx);
  const resume = state.resume;
  try {
    const outcome = await publishSteps(ctx, steps, meta, (id, stepState, info = {}) => {
      state.stepStates[id] = {state: stepState, txid: info.txid, feeSompi: info.feeSompi};
      paintPublishPanel(root, ctx);
    }, {resume});
    state.resume = null;
    const link = `${location.origin}/c/${outcome.rootTxid}`;
    state.result = {kind: meta.kind, txid: outcome.rootTxid, link, txs: outcome.txs, totalFeeSompi: outcome.totalFeeSompi, networkFeeSompi: outcome.networkFeeSompi, appFeeSompi: outcome.appFeeSompi, totalMs: outcome.totalMs, cells: outcome.cells, title: meta.title};
    addLocalCell({txid: outcome.rootTxid, kind: meta.kind, title: meta.title, mime: meta.mime, size: meta.size, cells: outcome.cells, feeSompi: outcome.totalFeeSompi, createdAt: outcome.createdAt});
    ctx.refreshNavCount?.();
    if (!outcome.registered) toast(t('errCatalog'), {duration: 4200});
  } catch (error) {
    state.resume = error?.partial || null;
    state.result = {error};
  } finally {
    state.publishing = false;
    paintPublishPanel(root, ctx);
    recomputeEstimate(root, ctx);
    ctx.refreshBalance?.();
  }
}

// ---------------------------------------------------------------------------
// Event wiring (delegated on the page root; mount() is called after every re-render of the app shell)
// ---------------------------------------------------------------------------
export function mount(root, ctx) {
  render(root, ctx);

  root.onclick = async (event) => {
    const button = event.target.closest('button, a[data-link]');
    if (!button || !root.contains(button)) return;
    if (button.dataset.toggleTemplates !== undefined) { state.templatesExpanded = !state.templatesExpanded; return render(root, ctx); }
    if (button.dataset.toggleStyle !== undefined) { state.styleExpanded = !state.styleExpanded; return render(root, ctx); }
    if (await handlePlanClick(button, root, ctx, () => { if (!state.publishing) render(root, ctx); })) return;
    if (button.dataset.imageQuality) return setImageQuality(root, ctx, button.dataset.imageQuality);
    if (button.dataset.albumQuality) return setAlbumQuality(root, ctx, button.dataset.albumQuality);
    if (button.dataset.mode) return setMode(root, ctx, button.dataset.mode);
    if (button.dataset.template) return setTemplate(root, ctx, button.dataset.template);
    if (button.dataset.openWallet !== undefined) return ctx.openWalletDialog();
    for (const prop of ['palette', 'look', 'type', 'texture', 'textureTarget', 'shape']) {
      if (!button.dataset[prop]) continue;
      if (state.mode === 'album') {
        if (prop !== 'palette' && prop !== 'look') return;
        state.album[prop] = button.dataset[prop];
      } else {
        currentValues()[prop] = button.dataset[prop];
      }
      resetProgress();
      return render(root, ctx);
    }
    if (button.dataset.clearAccent !== undefined) {
      delete currentValues().customAccent;
      resetProgress();
      return render(root, ctx);
    }
    if (button.dataset.clearImage) {
      currentValues()[button.dataset.clearImage] = '';
      resetProgress();
      return render(root, ctx);
    }
    if (button.dataset.albumRemove) {
      const index = state.album.photos.findIndex((photo) => photo.id === Number(button.dataset.albumRemove));
      if (index >= 0) { try { URL.revokeObjectURL(state.album.photos[index].url); } catch {} state.album.photos.splice(index, 1); }
      resetProgress();
      return render(root, ctx);
    }
    if (button.dataset.device) { state.device = button.dataset.device; return paintPreview(root); }
    if (button.id === 'reset-template') {
      const template = currentTemplate();
      state.forms[template.id] = structuredClone(template.defaults);
      resetProgress();
      return render(root, ctx);
    }
    if (button.dataset.addRow) {
      const field = currentTemplate().fields.find((item) => item.key === button.dataset.addRow);
      const values = currentValues();
      const list = Array.isArray(values[field.key]) ? values[field.key] : (values[field.key] = []);
      if (list.length < (field.max || 8)) list.push({});
      resetProgress();
      return render(root, ctx);
    }
    if (button.dataset.removeRow) {
      const values = currentValues();
      const list = Array.isArray(values[button.dataset.removeRow]) ? values[button.dataset.removeRow] : [];
      list.splice(Number(button.dataset.index), 1);
      resetProgress();
      return render(root, ctx);
    }
    if (button.dataset.example) return loadExample(root, ctx, button.dataset.example);
    if (button.id === 'clear-file') return clearFile(root, ctx);
    if (button.id === 'publish-button') return publishCurrent(root, ctx);
    if (button.id === 'copy-result-link') {
      if (!state.result?.link) return;
      const ok = await copyText(state.result.link);
      if (ok) { button.textContent = t('copied'); toast(t('linkCopied')); setTimeout(() => { if (button.isConnected) button.textContent = t('copyLink'); }, 1600); }
      return;
    }
    if (button.id === 'download-result-copy') {
      if (!state.result?.txs) return;
      try { downloadCopyFromTxs({rootTxid: state.result.txid, txs: state.result.txs, title: state.result.title}); toast(t('copyDownloaded')); } catch (error) { toast(friendlyError(error)); }
      return;
    }
    if (button.dataset.newCell !== undefined) {
      resetProgress();
      paintPublishPanel(root, ctx);
      root.querySelector('.studio-grid')?.scrollIntoView({behavior: 'smooth', block: 'start'});
      return;
    }
    if (button.dataset.try) {
      const kind = button.dataset.try;
      state.mode = kind === 'image' ? 'image' : 'file';
      resetProgress();
      render(root, ctx);
      await loadExample(root, ctx, kind === 'image' ? 'image' : 'pdf');
      return;
    }
  };

  root.oninput = (event) => {
    const target = event.target;
    if (!(target instanceof HTMLElement)) return;
    if (target.id === 'album-title') { state.album.title = target.value; const counter = root.querySelector('#album-title-counter'); if (counter) counter.textContent = `${target.value.length}/80`; return scheduleUpdate(root, ctx); }
    if (target.id === 'album-description') { state.album.description = target.value; const counter = root.querySelector('#album-description-counter'); if (counter) counter.textContent = `${target.value.length}/300`; return scheduleUpdate(root, ctx); }
    if (target.dataset.albumCaption !== undefined) { const photo = state.album.photos.find((item) => item.id === Number(target.dataset.albumCaption)); if (photo) { photo.caption = target.value; scheduleUpdate(root, ctx); } return; }
    if (target.dataset.field || target.dataset.styleColor) handleFieldInput(root, ctx, target);
  };

  root.onchange = (event) => {
    const target = event.target;
    if (target.id === 'file-input' && target.files?.[0]) { loadFile(root, ctx, target.files[0]); target.value = ''; return; }
    if (target.id === 'album-input' && target.files?.length) { loadAlbumFiles(root, ctx, target.files); target.value = ''; return; }
    if (target.dataset?.imageField && target.files?.[0]) { loadTemplateImage(root, ctx, target.dataset.imageField, target.files[0]); target.value = ''; return; }
    if (target instanceof HTMLElement && target.type === 'checkbox' && target.dataset.field) handleFieldInput(root, ctx, target);
  };

  const dropzone = root.querySelector('#dropzone');
  if (dropzone) {
    for (const type of ['dragenter', 'dragover']) dropzone.addEventListener(type, (event) => { event.preventDefault(); dropzone.classList.add('drag'); });
    for (const type of ['dragleave', 'drop']) dropzone.addEventListener(type, (event) => { event.preventDefault(); dropzone.classList.remove('drag'); });
    dropzone.addEventListener('drop', (event) => { const file = event.dataTransfer?.files?.[0]; if (file) loadFile(root, ctx, file); });
  }
  const albumDropzone = root.querySelector('#album-dropzone');
  if (albumDropzone) {
    for (const type of ['dragenter', 'dragover']) albumDropzone.addEventListener(type, (event) => { event.preventDefault(); albumDropzone.classList.add('drag'); });
    for (const type of ['dragleave', 'drop']) albumDropzone.addEventListener(type, (event) => { event.preventDefault(); albumDropzone.classList.remove('drag'); });
    albumDropzone.addEventListener('drop', (event) => { if (event.dataTransfer?.files?.length) loadAlbumFiles(root, ctx, event.dataTransfer.files); });
  }
}

export function getEditorState() { return state; }
