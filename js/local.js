// Local browser memory: cells published from this browser and cells the user chose to hide.
const LOCAL_KEY = 'kaspacell-local-cells-v1';
const HIDDEN_KEY = 'kaspacell-hidden-cells-v1';
const VAULT_LOCAL_KEY = 'kaspacell-vault-local-v1';

function read(key) {
  try { const value = JSON.parse(localStorage.getItem(key) || '[]'); return Array.isArray(value) ? value : []; } catch { return []; }
}
function write(key, value) { try { localStorage.setItem(key, JSON.stringify(value.slice(0, 200))); } catch {} }
const valid = (entry) => entry && /^[a-f0-9]{64}$/.test(entry.txid || '');

export function loadLocalCells() { return read(LOCAL_KEY).filter(valid); }
export function addLocalCell(entry) {
  if (!valid(entry)) return;
  const list = read(LOCAL_KEY).filter((item) => item.txid !== entry.txid);
  list.unshift(entry);
  write(LOCAL_KEY, list);
}
export function removeLocalCell(txid) { write(LOCAL_KEY, read(LOCAL_KEY).filter((item) => item.txid !== txid)); }

export function loadHidden() { return read(HIDDEN_KEY).filter((txid) => /^[a-f0-9]{64}$/.test(txid)); }
export function hideCell(txid) { const list = loadHidden(); if (!list.includes(txid)) { list.push(txid); write(HIDDEN_KEY, list); } }

export function loadLocalVault() { return read(VAULT_LOCAL_KEY).filter(valid); }
export function addLocalVault(entry) {
  if (!valid(entry)) return;
  const list = read(VAULT_LOCAL_KEY).filter((item) => item.txid !== entry.txid);
  list.unshift(entry);
  write(VAULT_LOCAL_KEY, list);
}

export function downloadBlob(filename, blob) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function addRecentOpen(entry) {
  const KEY = 'kaspacell-recent-open-v1';
  const list = read(KEY).filter((item) => item.txid !== entry.txid);
  list.unshift(entry);
  write(KEY, list);
}
export function loadRecentOpen() { return read('kaspacell-recent-open-v1').filter(valid); }
