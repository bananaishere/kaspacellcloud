import {t} from './i18n.js';

export const $ = (selector, root = document) => root.querySelector(selector);
export const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

export function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (c) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
}

export function icon(name, className = '') {
  return `<svg${className ? ` class="${className}"` : ''} aria-hidden="true"><use href="#${name}"/></svg>`;
}

export function bytesSize(value) {
  const bytes = Number(value) || 0;
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function shortTx(txid, head = 10, tail = 6) {
  const text = String(txid || '');
  return text.length > head + tail + 1 ? `${text.slice(0, head)}…${text.slice(-tail)}` : text;
}

export function shortAddress(address, head = 12, tail = 6) {
  const text = String(address || '');
  const index = text.indexOf(':');
  const prefix = index >= 0 ? text.slice(0, index + 1) : '';
  const body = index >= 0 ? text.slice(index + 1) : text;
  return body.length > head + tail ? `${prefix}${body.slice(0, head)}…${body.slice(-tail)}` : text;
}

export function formatDate(timestamp, language = 'pt') {
  try { return new Date(timestamp).toLocaleDateString(language === 'en' ? 'en-GB' : 'pt-PT', {day: 'numeric', month: 'short', year: 'numeric'}); } catch { return ''; }
}

export function formatTime(timestamp, language = 'pt') {
  try { return new Date(timestamp).toLocaleTimeString(language === 'en' ? 'en-GB' : 'pt-PT', {hour: '2-digit', minute: '2-digit'}); } catch { return ''; }
}

export function timeAgo(timestamp, language = 'pt') {
  const seconds = Math.max(0, Math.round((Date.now() - Number(timestamp)) / 1000));
  if (seconds < 60) return language === 'en' ? 'just now' : 'agora mesmo';
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return language === 'en' ? `${minutes} min ago` : `há ${minutes} min`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return language === 'en' ? `${hours} h ago` : `há ${hours} h`;
  const days = Math.round(hours / 24);
  if (days < 30) return language === 'en' ? `${days} d ago` : `há ${days} d`;
  return formatDate(timestamp, language);
}

export async function copyText(text) {
  try {
    if (navigator.clipboard?.writeText) { await navigator.clipboard.writeText(text); return true; }
  } catch {}
  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.append(area);
    area.select();
    const ok = document.execCommand('copy');
    area.remove();
    return ok;
  } catch { return false; }
}

// In-app confirmation (same sheet/dialog look as the other popups on mobile) instead of window.confirm.
export function confirmDialog({message, confirmLabel = t('actionHide'), cancelLabel = t('vaultCancel'), title = t('confirmTitle')} = {}) {
  return new Promise((resolve) => {
    const host = document.getElementById('vault-dialog-host') || document.body;
    const dialog = document.createElement('dialog');
    dialog.className = 'vault-dialog confirm-dialog';
    dialog.innerHTML = `<div class="dialog-head"><strong>${esc(title)}</strong><button type="button" class="icon-btn" data-confirm-cancel aria-label="${esc(t('vaultClose'))}">${icon('close-icon')}</button></div>
      <div class="dialog-body">
        <p class="confirm-text">${esc(message || '')}</p>
        <div class="confirm-actions">
          <button type="button" class="secondary small-btn" data-confirm-cancel>${esc(cancelLabel)}</button>
          <button type="button" class="primary small-btn" data-confirm-ok>${esc(confirmLabel)}</button>
        </div>
      </div>`;
    host.append(dialog);
    let result = false;
    let settled = false;
    const finish = (value) => {
      if (settled) return;
      settled = true; result = value;
      if (dialog.open) dialog.close(); else dialog.remove();
      resolve(result);
    };
    dialog.addEventListener('click', (event) => {
      if (event.target === dialog) return finish(false);
      if (event.target.closest('[data-confirm-cancel]')) return finish(false);
      if (event.target.closest('[data-confirm-ok]')) return finish(true);
    });
    dialog.addEventListener('cancel', (event) => { event.preventDefault(); finish(false); });
    dialog.addEventListener('close', () => { dialog.remove(); if (!settled) { settled = true; resolve(result); } });
    dialog.showModal();
  });
}

let toastTimer = 0;
export function toast(message, {duration = 2800} = {}) {
  const node = document.getElementById('toast');
  if (!node) return;
  node.textContent = message;
  node.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { node.hidden = true; }, duration);
}
