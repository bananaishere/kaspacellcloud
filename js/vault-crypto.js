// Private vault crypto: a password-derived AES-GCM key encrypts each vault item in the browser.
// The wallet address only selects the vault key salt and the owner catalog; the key never leaves the browser.
import {
  CellError, CHUNK_BYTES, MAX_CHUNKS, MAX_FILE_BYTES, MAX_VAULT_SINGLE_PAYLOAD, TYPE_PAGE,
  bytesToHex, hexToBytes, concatBytes, encodeChunk, encodeVaultItem, encodeVaultManifest, sha256Hex, utf8, fromUtf8,
} from './cell.js';

export const PBKDF2_ITERATIONS = 310000;
export const VAULT_ITEM_TYPES = Object.freeze({NOTE: 'note', FILE: 'file', BOOKMARK: 'bookmark', EXPENSE: 'expense'});
const VAULT_KINDS = new Set(Object.values(VAULT_ITEM_TYPES));
const SINGLE_MAX_CIPHERTEXT = MAX_VAULT_SINGLE_PAYLOAD - 5 - 12; // type byte + iv
const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

function assert(condition, code, message) {
  if (!condition) throw new CellError(code, message);
}

// Deterministic per-address salt (no server-side vault record needed).
export async function vaultSalt(address) {
  const digest = await crypto.subtle.digest('SHA-256', textEncoder.encode('kaspacell/vault/v1:' + address));
  return new Uint8Array(digest);
}

export async function deriveVaultKey(password, address) {
  assert(typeof password === 'string' && password.length >= 8, 'WEAK_PASSWORD', 'A palavra-passe do cofre precisa de pelo menos 8 caracteres.');
  assert(typeof address === 'string' && address.startsWith('kaspatest:'), 'INVALID_ADDRESS', 'Endereço inválido.');
  const salt = await vaultSalt(address);
  const baseKey = await crypto.subtle.importKey('raw', textEncoder.encode(password), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    {name: 'PBKDF2', salt, iterations: PBKDF2_ITERATIONS, hash: 'SHA-256'},
    baseKey,
    {name: 'AES-GCM', length: 256},
    false,
    ['encrypt', 'decrypt'],
  );
}

export function normalizeBookmarkUrl(value) {
  let raw = String(value ?? '').trim();
  if (!raw) return '';
  if (!/^[a-z][a-z0-9+.-]*:/i.test(raw)) raw = 'https://' + raw;
  try {
    const url = new URL(raw);
    if (!['http:', 'https:'].includes(url.protocol)) return '';
    return url.href;
  } catch { return ''; }
}

// Plaintext container before encryption: u32 header length | JSON header | optional binary data (files only).
export function packVaultEntry(input) {
  const {kind, created = Date.now()} = input;
  assert(VAULT_KINDS.has(kind), 'INVALID_VAULT_ENTRY', 'Tipo de item inválido.');
  const isFile = kind === 'file';
  const binary = isFile && input.data instanceof Uint8Array ? input.data : new Uint8Array(0);
  if (isFile) assert(binary.length <= MAX_FILE_BYTES, 'FILE_TOO_LARGE', 'O item é demasiado grande para o cofre.');
  const header = {v: 1, k: kind, name: String(input.name || '').trim().slice(0, 160), created};
  if (kind === 'note') {
    header.mime = 'text/plain'; header.size = 0; header.text = String(input.text ?? '').slice(0, 60000);
    if (!header.name) header.name = 'Nota';
  } else if (kind === 'bookmark') {
    header.mime = 'text/uri-list'; header.size = 0; header.url = normalizeBookmarkUrl(input.url);
    assert(header.url, 'INVALID_URL', 'Link inválido.');
    header.note = String(input.note ?? '').slice(0, 2000);
    if (!header.name) header.name = new URL(header.url).hostname.slice(0, 160);
  } else if (kind === 'expense') {
    const amount = String(input.amount ?? '').replace(',', '.').trim();
    const value = Number(amount);
    assert(Number.isFinite(value) && value > 0 && value < 1e15, 'INVALID_AMOUNT', 'Valor inválido.');
    header.mime = 'application/x-kaspacell-expense'; header.size = 0; header.amount = amount;
    header.currency = String(input.currency || 'EUR').trim().toUpperCase().slice(0, 12) || 'EUR';
    header.date = /^\d{4}-\d{2}-\d{2}$/.test(String(input.date || '')) ? input.date : new Date(created).toISOString().slice(0, 10);
    header.place = String(input.place ?? '').trim().slice(0, 160);
    header.category = String(input.category ?? 'other').slice(0, 30);
    header.note = String(input.note ?? '').slice(0, 2000);
    if (input.receiptTxid) {
      assert(/^[a-f0-9]{64}$/.test(input.receiptTxid), 'INVALID_VAULT_ENTRY', 'Recibo inválido.');
      header.receiptTxid = input.receiptTxid;
    }
    if (!header.name) header.name = header.place || 'Despesa';
  } else {
    header.mime = String(input.mime || 'application/octet-stream').slice(0, 120);
    header.size = binary.length;
    if (input.album) header.album = String(input.album).trim().slice(0, 40);
    if (!header.name) header.name = 'Ficheiro';
  }
  const headerBytes = utf8(JSON.stringify(header));
  const packed = new Uint8Array(4 + headerBytes.length + binary.length);
  new DataView(packed.buffer).setUint32(0, headerBytes.length, false);
  packed.set(headerBytes, 4);
  if (isFile) packed.set(binary, 4 + headerBytes.length);
  return packed;
}

export function unpackVaultEntry(packed) {
  assert(packed instanceof Uint8Array && packed.length >= 5, 'INVALID_VAULT_ENTRY', 'Item do cofre inválido.');
  const headerLength = new DataView(packed.buffer, packed.byteOffset, 4).getUint32(0, false);
  assert(headerLength > 2 && 4 + headerLength <= packed.length, 'INVALID_VAULT_ENTRY', 'Item do cofre inválido.');
  let header;
  try { header = JSON.parse(fromUtf8(packed.subarray(4, 4 + headerLength))); } catch { throw new CellError('INVALID_VAULT_ENTRY', 'Item do cofre ilegível.'); }
  const body = packed.subarray(4 + headerLength);
  const base = {kind: header.k, name: header.name || '', mime: header.mime || 'application/octet-stream', created: header.created};
  if (header.k === 'note') {
    assert(body.length === 0, 'INVALID_VAULT_ENTRY', 'Nota inválida.');
    return {...base, mime: 'text/plain', text: String(header.text ?? ''), size: 0};
  }
  if (header.k === 'file') {
    assert(body.length === header.size, 'INVALID_VAULT_ENTRY', 'Ficheiro do cofre inválido.');
    return {...base, data: new Uint8Array(body), size: body.length, album: header.album || ''};
  }
  if (header.k === 'bookmark') {
    assert(body.length === 0, 'INVALID_VAULT_ENTRY', 'Marcador inválido.');
    return {...base, url: String(header.url || ''), note: String(header.note ?? ''), size: 0};
  }
  if (header.k === 'expense') {
    assert(body.length === 0, 'INVALID_VAULT_ENTRY', 'Despesa inválida.');
    return {...base, amount: String(header.amount ?? ''), currency: String(header.currency || 'EUR'), date: String(header.date || ''), place: String(header.place || ''), category: String(header.category || 'other'), note: String(header.note ?? ''), receiptTxid: header.receiptTxid || null, size: 0};
  }
  throw new CellError('INVALID_VAULT_ENTRY', 'Tipo de item desconhecido.');
}

export function vaultEntrySize(entry) {
  return packVaultEntry(entry).length;
}

export async function encryptVaultEntry(key, entry) {
  const packed = packVaultEntry(entry);
  assert(packed.length <= MAX_FILE_BYTES, 'FILE_TOO_LARGE', 'O item é demasiado grande para o cofre (máx. 5,76 MB).');
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = new Uint8Array(await crypto.subtle.encrypt({name: 'AES-GCM', iv}, key, packed));
  return {iv, ciphertext};
}

export async function decryptVaultEntry(key, iv, ciphertext) {
  assert(iv instanceof Uint8Array && iv.length === 12, 'INVALID_VAULT', 'IV inválido.');
  let packed;
  try {
    packed = new Uint8Array(await crypto.subtle.decrypt({name: 'AES-GCM', iv}, key, ciphertext));
  } catch {
    throw new CellError('VAULT_WRONG_PASSWORD', 'Palavra-passe do cofre incorreta ou conteúdo corrompido.');
  }
  return unpackVaultEntry(packed);
}

// Turns a vault entry into publish steps. Single items fit in one vault cell; larger files become
// ciphertext chunks + a small vault manifest. Step payloads receive the previous txids.
export async function prepareVaultSteps(key, entry, {chunkBytes = CHUNK_BYTES, created = Date.now(), progress} = {}) {
  progress?.('encrypt');
  const {iv, ciphertext} = await encryptVaultEntry(key, entry);
  if (ciphertext.length <= SINGLE_MAX_CIPHERTEXT) {
    return {
      mode: 'single', ciphertextBytes: ciphertext.length, packedBytes: packVaultEntry(entry).length, cells: 1,
      steps: [{id: 'vault', payload: () => encodeVaultItem(iv, ciphertext)}],
    };
  }
  progress?.('split');
  const parts = [];
  for (let offset = 0, index = 0; offset < ciphertext.length; offset += chunkBytes, index++) {
    const data = ciphertext.subarray(offset, Math.min(offset + chunkBytes, ciphertext.length));
    assert(index < MAX_CHUNKS, 'FILE_TOO_LARGE', 'O ficheiro é demasiado grande para o cofre (máx. 5,76 MB).');
    progress?.('hash', index + 1);
    parts.push({index, data, sha256: await sha256Hex(data)});
  }
  assert(parts.length <= MAX_CHUNKS, 'FILE_TOO_LARGE', 'Demasiadas células para este ficheiro.');
  const ciphertextHash = await sha256Hex(ciphertext);
  const steps = parts.map((part) => ({id: 'vault-chunk-' + part.index, payload: () => encodeChunk(part.index, part.data)}));
  steps.push({
    id: 'vault-manifest',
    payload: (txids) => {
      const start = txids.length - parts.length;
      return encodeVaultManifest({
        v: 1, kind: 'vault', iv: bytesToHex(iv), size: ciphertext.length, sha256: ciphertextHash, created,
        chunks: parts.map((part, index) => ({txid: txids[start + index], sha256: part.sha256, size: part.data.length})),
      });
    },
  });
  return {mode: 'manifest', ciphertextBytes: ciphertext.length, packedBytes: packVaultEntry(entry).length, cells: steps.length, steps};
}

// ---------------------------------------------------------------------------
// Password-protected album shares (a second, independent password for recipients)
// ---------------------------------------------------------------------------
export function randomShareSalt() { return bytesToHex(crypto.getRandomValues(new Uint8Array(16))); }

export async function deriveShareKey(password, saltHex, iterations = PBKDF2_ITERATIONS) {
  assert(typeof password === 'string' && password.length >= 8, 'WEAK_PASSWORD', 'A palavra-passe da partilha precisa de pelo menos 8 caracteres.');
  const salt = hexToBytes(saltHex);
  assert(salt.length === 16, 'INVALID_SHARE', 'Salt inválido.');
  const baseKey = await crypto.subtle.importKey('raw', textEncoder.encode(password), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({name: 'PBKDF2', salt, iterations, hash: 'SHA-256'}, baseKey, {name: 'AES-GCM', length: 256}, false, ['encrypt', 'decrypt']);
}

export async function encryptShareMeta(key, metadata) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const cipher = new Uint8Array(await crypto.subtle.encrypt({name: 'AES-GCM', iv}, key, textEncoder.encode(JSON.stringify(metadata))));
  return bytesToHex(concatBytes(iv, cipher));
}

export function shareMetaPlainBytes(metadata) { return textEncoder.encode(JSON.stringify(metadata)).length; }

export async function decryptShareMeta(key, metaHex) {
  const bytes = hexToBytes(metaHex);
  assert(bytes.length >= 12 + 16, 'INVALID_SHARE', 'Metadados inválidos.');
  let plain;
  try { plain = await crypto.subtle.decrypt({name: 'AES-GCM', iv: bytes.subarray(0, 12)}, key, bytes.subarray(12)); }
  catch { throw new CellError('SHARE_WRONG_PASSWORD', 'Palavra-passe incorreta.'); }
  try { return JSON.parse(fromUtf8(new Uint8Array(plain))); } catch { throw new CellError('INVALID_SHARE', 'Metadados inválidos.'); }
}

export function uint32(value) {
  const bytes = new Uint8Array(4);
  new DataView(bytes.buffer).setUint32(0, value, false);
  return bytes;
}

// Estimated payload lengths for fee previews before encrypting.
export function estimateVaultPayloads(entry, chunkBytes = CHUNK_BYTES) {
  const packed = packVaultEntry(entry);
  const ciphertextBytes = packed.length + 16;
  if (ciphertextBytes <= SINGLE_MAX_CIPHERTEXT) return {mode: 'single', ciphertextBytes, payloads: [5 + 12 + ciphertextBytes]};
  const parts = Math.ceil(ciphertextBytes / chunkBytes);
  const last = ciphertextBytes - (parts - 1) * chunkBytes;
  const chunks = Array.from({length: parts}, (_, index) => 7 + (index === parts - 1 ? last : chunkBytes));
  // Manifest JSON length is approximated with real-sized placeholder txids.
  const placeholderChunks = Array.from({length: parts}, (_, index) => ({txid: index.toString(16).padStart(64, '0'), sha256: '0'.repeat(64), size: index === parts - 1 ? last : chunkBytes}));
  const manifest = {v: 1, kind: 'vault', iv: '0'.repeat(24), size: ciphertextBytes, sha256: '0'.repeat(64), created: 1700000000000, chunks: placeholderChunks};
  const manifestPayload = 5 + utf8(JSON.stringify(manifest)).length;
  return {mode: 'manifest', ciphertextBytes, payloads: [...chunks, manifestPayload]};
}

export {TYPE_PAGE};
