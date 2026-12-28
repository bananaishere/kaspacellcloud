// KaspaCell cells: small pieces of content stored in Kaspa transaction payloads.
// Dependency-free module: runs in the browser (with /sdk/kaspa.js loaded) and in Node.
//
// Payload format "KCL1":  4b 43 4c 31 | type (1 byte) | body
//   type 1  chunk          index (uint16 BE) + data
//   type 2  manifest       JSON {v, kind:"file", name, mime, size, sha256, chunks[]}
//   type 3  page           UTF-8 HTML (<= 48 000 bytes)
//   type 4  vault item     iv (12 bytes) + AES-GCM ciphertext
//   type 5  vault manifest JSON {v, kind:"vault", iv, size, sha256, chunks[]} + ciphertext chunks (type 1)

export const NETWORK = 'testnet-10';
export const API_BASE = 'https://api-tn10.kaspa.org';
export const RPC_ENDPOINTS = [
  'wss://vector-10.kaspa.green/kaspa/testnet-10/wrpc/borsh',
  'wss://photon-10.kaspa.red/kaspa/testnet-10/wrpc/borsh',
  'wss://electron-10.kaspa.blue/kaspa/testnet-10/wrpc/borsh',
];

export const MAGIC = [0x4b, 0x43, 0x4c, 0x31]; // "KCL1"
export const TYPE_CHUNK = 1;
export const TYPE_MANIFEST = 2;
export const TYPE_PAGE = 3;
export const TYPE_VAULT = 4;
export const TYPE_VAULT_MANIFEST = 5;
export const TYPE_ALBUM = 6;
export const TYPE_SHARE = 7;
export const ALBUM_PALETTES = ['teal', 'blue', 'coral', 'gold', 'violet', 'ink'];
export const ALBUM_LOOKS = ['cream', 'light', 'dark'];
export const MAX_ALBUM_PHOTOS = 16;

export const CHUNK_BYTES = 45000;
export const CHUNK_HEADER_SIZE = 7;
export const MAX_CHUNKS = 128;
export const MAX_CHUNK_BYTES = 48000;
export const MAX_FILE_BYTES = MAX_CHUNKS * CHUNK_BYTES; // 5.76 MB
export const MAX_PAGE_BYTES = 48000;
export const MAX_VAULT_SINGLE_PAYLOAD = 45000;
export const VAULT_HEADER_BYTES = 17; // 1 type byte + 12 iv + 16 tag + 4... kept as ceil helper below
export const MIN_FEE_SOMPI = 1000n;
const SOMPI_PER_KAS = 100000000n;
const HEX64 = /^[a-f0-9]{64}$/;
const HEX24 = /^[a-f0-9]{24}$/;

export class CellError extends Error {
  constructor(code, message) {
    super(message || code);
    this.code = code;
  }
}

export function bytesToHex(bytes) {
  let out = '';
  for (const byte of bytes) out += byte.toString(16).padStart(2, '0');
  return out;
}

export function hexToBytes(value) {
  const text = String(value ?? '').replace(/^0x/i, '');
  if (text.length % 2 || !/^[a-f0-9]*$/i.test(text)) throw new CellError('INVALID_HEX', 'Hexadecimal inválido.');
  const bytes = new Uint8Array(text.length / 2);
  for (let i = 0; i < bytes.length; i++) bytes[i] = parseInt(text.slice(i * 2, i * 2 + 2), 16);
  return bytes;
}

const encoder = new TextEncoder();
const decoder = new TextDecoder();
export const utf8 = (text) => encoder.encode(text);
export const fromUtf8 = (bytes) => decoder.decode(bytes);

export function concatBytes(...parts) {
  const total = parts.reduce((sum, part) => sum + part.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const part of parts) { out.set(part, offset); offset += part.length; }
  return out;
}

export function isCellPayload(bytes) {
  return bytes instanceof Uint8Array && bytes.length > MAGIC.length && MAGIC.every((byte, index) => bytes[index] === byte);
}

export async function sha256Hex(bytes) {
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return bytesToHex(new Uint8Array(digest));
}

export function sompiToKas(value) {
  const sompi = BigInt(value);
  const whole = sompi / SOMPI_PER_KAS;
  const fraction = (sompi % SOMPI_PER_KAS).toString().padStart(8, '0').replace(/0+$/, '');
  return fraction ? `${whole}.${fraction}` : `${whole}`;
}

function assert(condition, code, message) {
  if (!condition) throw new CellError(code, message);
}

// ---------------------------------------------------------------------------
// Cell encoding
// ---------------------------------------------------------------------------

export function encodePage(html) {
  const body = utf8(String(html ?? ''));
  assert(body.length > 0, 'EMPTY_PAGE', 'A página está vazia.');
  assert(body.length <= MAX_PAGE_BYTES - 5, 'PAGE_TOO_LARGE', 'A página é demasiado grande para uma célula (máx. 48 KB).');
  return concatBytes(Uint8Array.from(MAGIC), [TYPE_PAGE], body);
}

export function encodeChunk(index, data) {
  assert(Number.isInteger(index) && index >= 0 && index <= 0xffff, 'INVALID_CHUNK_INDEX', 'Índice de célula inválido.');
  assert(data.length <= MAX_CHUNK_BYTES, 'CHUNK_TOO_LARGE', 'Célula de dados demasiado grande.');
  return concatBytes(Uint8Array.from(MAGIC), [TYPE_CHUNK, index >> 8, index & 0xff], data);
}

export function encodeVaultItem(iv, ciphertext) {
  assert(iv instanceof Uint8Array && iv.length === 12, 'INVALID_VAULT', 'IV inválido.');
  assert(ciphertext instanceof Uint8Array && ciphertext.length >= 17, 'INVALID_VAULT', 'Conteúdo cifrado inválido.');
  const payload = concatBytes(Uint8Array.from(MAGIC), [TYPE_VAULT], iv, ciphertext);
  assert(payload.length <= MAX_VAULT_SINGLE_PAYLOAD, 'VAULT_ITEM_TOO_LARGE', 'O item cifrado não cabe numa só célula.');
  return payload;
}

function validateChunks(chunks, size) {
  assert(Array.isArray(chunks) && chunks.length >= 1 && chunks.length <= MAX_CHUNKS, 'INVALID_MANIFEST', 'Lista de células inválida.');
  let total = 0;
  const seen = new Set();
  for (const chunk of chunks) {
    assert(chunk && typeof chunk === 'object', 'INVALID_MANIFEST', 'Célula inválida.');
    assert(HEX64.test(chunk.txid) && !seen.has(chunk.txid), 'INVALID_MANIFEST', 'Transação de célula inválida.');
    seen.add(chunk.txid);
    assert(HEX64.test(chunk.sha256), 'INVALID_MANIFEST', 'Hash de célula inválido.');
    assert(Number.isSafeInteger(chunk.size) && chunk.size > 0 && chunk.size <= MAX_CHUNK_BYTES, 'INVALID_MANIFEST', 'Tamanho de célula inválido.');
    total += chunk.size;
  }
  assert(total === size, 'INVALID_MANIFEST', 'O tamanho das células não corresponde ao conteúdo.');
}

export function validateManifest(manifest) {
  assert(manifest && typeof manifest === 'object' && !Array.isArray(manifest), 'INVALID_MANIFEST', 'Manifesto inválido.');
  assert(manifest.v === 1 && manifest.kind === 'file', 'INVALID_MANIFEST', 'Manifesto inválido.');
  assert(typeof manifest.name === 'string' && manifest.name.length > 0 && manifest.name.length <= 255, 'INVALID_MANIFEST', 'Nome inválido.');
  assert(typeof manifest.mime === 'string' && manifest.mime.length > 0 && manifest.mime.length <= 120, 'INVALID_MANIFEST', 'Tipo de ficheiro inválido.');
  assert(Number.isSafeInteger(manifest.size) && manifest.size > 0 && manifest.size <= MAX_FILE_BYTES, 'INVALID_MANIFEST', 'Tamanho inválido.');
  assert(HEX64.test(manifest.sha256), 'INVALID_MANIFEST', 'Hash inválido.');
  validateChunks(manifest.chunks, manifest.size);
  if (manifest.created !== undefined) assert(Number.isSafeInteger(manifest.created) && manifest.created > 0, 'INVALID_MANIFEST', 'Data inválida.');
  return manifest;
}

export function validateVaultManifest(manifest) {
  assert(manifest && typeof manifest === 'object' && !Array.isArray(manifest), 'INVALID_MANIFEST', 'Manifesto inválido.');
  assert(manifest.v === 1 && manifest.kind === 'vault', 'INVALID_MANIFEST', 'Manifesto inválido.');
  assert(HEX24.test(String(manifest.iv || '')), 'INVALID_MANIFEST', 'IV inválido.');
  assert(Number.isSafeInteger(manifest.size) && manifest.size >= 17 && manifest.size <= MAX_FILE_BYTES + 100000, 'INVALID_MANIFEST', 'Tamanho inválido.');
  assert(HEX64.test(manifest.sha256), 'INVALID_MANIFEST', 'Hash inválido.');
  validateChunks(manifest.chunks, manifest.size);
  if (manifest.created !== undefined) assert(Number.isSafeInteger(manifest.created) && manifest.created > 0, 'INVALID_MANIFEST', 'Data inválida.');
  return manifest;
}

export function validateAlbum(album) {
  assert(album && typeof album === 'object' && !Array.isArray(album), 'INVALID_ALBUM', 'Álbum inválido.');
  assert(album.v === 1 && album.kind === 'album', 'INVALID_ALBUM', 'Álbum inválido.');
  assert(typeof album.title === 'string' && album.title.length >= 1 && album.title.length <= 80, 'INVALID_ALBUM', 'Título inválido.');
  assert(typeof album.description === 'string' && album.description.length <= 300, 'INVALID_ALBUM', 'Descrição inválida.');
  assert(ALBUM_PALETTES.includes(album.palette), 'INVALID_ALBUM', 'Cor inválida.');
  assert(ALBUM_LOOKS.includes(album.look), 'INVALID_ALBUM', 'Estilo inválido.');
  assert(Array.isArray(album.photos) && album.photos.length >= 1 && album.photos.length <= MAX_ALBUM_PHOTOS, 'INVALID_ALBUM', 'Lista de fotos inválida.');
  const seen = new Set();
  for (const photo of album.photos) {
    assert(photo && typeof photo === 'object' && HEX64.test(photo.txid) && !seen.has(photo.txid), 'INVALID_ALBUM', 'Foto inválida.');
    seen.add(photo.txid);
    assert(typeof photo.caption === 'string' && photo.caption.length <= 160, 'INVALID_ALBUM', 'Legenda inválida.');
    for (const key of ['width', 'height']) if (photo[key] !== undefined) assert(Number.isInteger(photo[key]) && photo[key] > 0 && photo[key] <= 20000, 'INVALID_ALBUM', 'Dimensão inválida.');
  }
  if (album.created !== undefined) assert(Number.isSafeInteger(album.created) && album.created > 0, 'INVALID_ALBUM', 'Data inválida.');
  return album;
}

export function encodeAlbum(album) {
  validateAlbum(album);
  return concatBytes(Uint8Array.from(MAGIC), [TYPE_ALBUM], utf8(JSON.stringify(album)));
}

export function validateShare(share) {
  assert(share && typeof share === 'object' && !Array.isArray(share), 'INVALID_SHARE', 'Álbum partilhado inválido.');
  assert(share.v === 1 && share.kind === 'share', 'INVALID_SHARE', 'Álbum partilhado inválido.');
  assert(share.kdf === 'PBKDF2-SHA256', 'INVALID_SHARE', 'KDF inválido.');
  assert(Number.isInteger(share.iterations) && share.iterations >= 100000 && share.iterations <= 2000000, 'INVALID_SHARE', 'Iterações inválidas.');
  assert(typeof share.salt === 'string' && /^[a-f0-9]{32}$/.test(share.salt), 'INVALID_SHARE', 'Salt inválido.');
  assert(typeof share.meta === 'string' && /^[a-f0-9]+$/.test(share.meta) && share.meta.length >= (12 + 16) * 2 && share.meta.length <= 70000, 'INVALID_SHARE', 'Metadados inválidos.');
  if (share.created !== undefined) assert(Number.isSafeInteger(share.created) && share.created > 0, 'INVALID_SHARE', 'Data inválida.');
  return share;
}

export function encodeShare(share) {
  validateShare(share);
  return concatBytes(Uint8Array.from(MAGIC), [TYPE_SHARE], utf8(JSON.stringify(share)));
}

export function encodeManifest(manifest) {
  validateManifest(manifest);
  return concatBytes(Uint8Array.from(MAGIC), [TYPE_MANIFEST], utf8(JSON.stringify(manifest)));
}

export function encodeVaultManifest(manifest) {
  validateVaultManifest(manifest);
  return concatBytes(Uint8Array.from(MAGIC), [TYPE_VAULT_MANIFEST], utf8(JSON.stringify(manifest)));
}

export function parseCell(bytes) {
  if (!isCellPayload(bytes)) return null;
  const type = bytes[4];
  if (type === TYPE_PAGE) {
    const body = bytes.subarray(5);
    assert(body.length > 0, 'INVALID_CELL', 'Página vazia.');
    return {type: 'page', html: fromUtf8(body), payloadBytes: bytes.length};
  }
  if (type === TYPE_CHUNK) {
    assert(bytes.length >= CHUNK_HEADER_SIZE, 'INVALID_CELL', 'Célula de dados incompleta.');
    const index = (bytes[5] << 8) | bytes[6];
    const data = bytes.subarray(CHUNK_HEADER_SIZE);
    assert(data.length > 0 && data.length <= MAX_CHUNK_BYTES, 'INVALID_CELL', 'Célula de dados inválida.');
    return {type: 'chunk', index, data, payloadBytes: bytes.length};
  }
  if (type === TYPE_MANIFEST) {
    let manifest;
    try { manifest = JSON.parse(fromUtf8(bytes.subarray(5))); } catch { throw new CellError('INVALID_MANIFEST', 'Manifesto ilegível.'); }
    validateManifest(manifest);
    return {type: 'manifest', manifest, payloadBytes: bytes.length};
  }
  if (type === TYPE_VAULT) {
    assert(bytes.length >= 5 + 12 + 17, 'INVALID_CELL', 'Célula privada incompleta.');
    return {type: 'vault', iv: bytes.subarray(5, 17), ciphertext: bytes.subarray(17), payloadBytes: bytes.length};
  }
  if (type === TYPE_VAULT_MANIFEST) {
    let manifest;
    try { manifest = JSON.parse(fromUtf8(bytes.subarray(5))); } catch { throw new CellError('INVALID_MANIFEST', 'Manifesto ilegível.'); }
    validateVaultManifest(manifest);
    return {type: 'vault-manifest', manifest, payloadBytes: bytes.length};
  }
  if (type === TYPE_ALBUM) {
    let album;
    try { album = JSON.parse(fromUtf8(bytes.subarray(5))); } catch { throw new CellError('INVALID_ALBUM', 'Álbum ilegível.'); }
    validateAlbum(album);
    return {type: 'album', album, payloadBytes: bytes.length};
  }
  if (type === TYPE_SHARE) {
    let share;
    try { share = JSON.parse(fromUtf8(bytes.subarray(5))); } catch { throw new CellError('INVALID_SHARE', 'Álbum partilhado ilegível.'); }
    validateShare(share);
    return {type: 'share', share, payloadBytes: bytes.length};
  }
  throw new CellError('UNKNOWN_CELL_TYPE', 'Tipo de célula desconhecido.');
}

// ---------------------------------------------------------------------------
// File splitting and verification
// ---------------------------------------------------------------------------

export async function prepareFile(name, mime, bytes, chunkBytes = CHUNK_BYTES) {
  assert(bytes instanceof Uint8Array && bytes.length > 0, 'EMPTY_FILE', 'O ficheiro está vazio.');
  assert(bytes.length <= MAX_FILE_BYTES, 'FILE_TOO_LARGE', 'O ficheiro é demasiado grande (máx. 5,76 MB).');
  assert(Number.isInteger(chunkBytes) && chunkBytes > 0 && chunkBytes <= MAX_CHUNK_BYTES, 'INVALID_CHUNK_SIZE', 'Tamanho de célula inválido.');
  const chunks = [];
  for (let offset = 0, index = 0; offset < bytes.length; offset += chunkBytes, index++) {
    const data = bytes.subarray(offset, Math.min(offset + chunkBytes, bytes.length));
    chunks.push({index, data, sha256: await sha256Hex(data)});
  }
  assert(chunks.length <= MAX_CHUNKS, 'TOO_MANY_CHUNKS', 'Demasiadas células para um só ficheiro.');
  return {name: String(name || 'ficheiro'), mime: String(mime || 'application/octet-stream'), size: bytes.length, sha256: await sha256Hex(bytes), chunks};
}

export async function buildManifest(prepared, chunkTxids, created = Date.now()) {
  assert(Array.isArray(chunkTxids) && chunkTxids.length === prepared.chunks.length, 'MISSING_CHUNKS', 'Faltam células de dados.');
  assert(chunkTxids.every((txid) => HEX64.test(txid)), 'INVALID_TXID', 'Transação inválida.');
  return validateManifest({
    v: 1,
    kind: 'file',
    name: prepared.name,
    mime: prepared.mime,
    size: prepared.size,
    sha256: prepared.sha256,
    created,
    chunks: prepared.chunks.map((chunk, index) => ({txid: chunkTxids[index], sha256: chunk.sha256, size: chunk.data.length})),
  });
}

// payloads must be aligned with manifest.chunks (file or vault manifests).
export async function verifyFile(manifest, payloads) {
  if (manifest?.kind === 'vault') validateVaultManifest(manifest); else validateManifest(manifest);
  assert(Array.isArray(payloads) && payloads.length === manifest.chunks.length, 'MISSING_CHUNKS', 'Faltam células de dados.');
  const parts = [];
  for (let i = 0; i < manifest.chunks.length; i++) {
    const expected = manifest.chunks[i];
    const payload = payloads[i];
    assert(payload instanceof Uint8Array, 'MISSING_CHUNKS', 'Célula de dados em falta.');
    const cell = parseCell(payload);
    assert(cell?.type === 'chunk', 'INVALID_CHUNK', 'A transação não contém uma célula de dados.');
    assert(cell.index === i, 'CHUNK_OUT_OF_ORDER', 'As células estão fora de ordem.');
    assert(cell.data.length === expected.size, 'CHUNK_SIZE_MISMATCH', 'O tamanho de uma célula não corresponde ao manifesto.');
    assert(await sha256Hex(cell.data) === expected.sha256, 'CHUNK_HASH_MISMATCH', 'Uma célula não corresponde ao hash do manifesto.');
    parts.push(cell.data);
  }
  const file = concatBytes(...parts);
  assert(file.length === manifest.size, 'FILE_SIZE_MISMATCH', 'O conteúdo reconstruído tem o tamanho errado.');
  assert(await sha256Hex(file) === manifest.sha256, 'FILE_HASH_MISMATCH', 'O conteúdo reconstruído não corresponde ao hash do manifesto.');
  return file;
}

// ---------------------------------------------------------------------------
// Kaspa RPC + transaction building
// ---------------------------------------------------------------------------

function withTimeout(promise, ms, code = 'TIMEOUT') {
  let timer;
  return Promise.race([
    promise,
    new Promise((_, reject) => { timer = setTimeout(() => reject(new CellError(code, 'A rede Kaspa não respondeu a tempo.')), ms); }),
  ]).finally(() => clearTimeout(timer));
}

function accountScript(sdk, address, networkId = NETWORK) {
  assert(typeof address === 'string' && sdk.Address.validate(address), 'INVALID_ADDRESS', 'Endereço Kaspa inválido.');
  const parsed = new sdk.Address(address);
  try {
    const prefix = networkId === NETWORK ? 'kaspatest' : 'kaspa';
    assert(parsed.prefix === prefix, 'NETWORK_MISMATCH', 'O endereço não pertence à rede selecionada.');
    assert(parsed.version === 'PubKey', 'INVALID_ADDRESS', 'É necessário um endereço Schnorr (PubKey).');
    const script = sdk.payToAddressScript(parsed);
    try { return script.toJSON(); } finally { script.free?.(); }
  } finally {
    parsed.free();
  }
}

export async function connectRpc(sdk, {endpoints = RPC_ENDPOINTS, networkId = NETWORK, timeoutMs = 9000, onAttempt} = {}) {
  let lastError = new CellError('RPC_UNAVAILABLE', 'Não foi possível ligar a um nó público da Kaspa.');
  for (const url of endpoints) {
    const rpc = new sdk.RpcClient({url, networkId, encoding: sdk.Encoding.Borsh});
    try {
      onAttempt?.(url);
      await withTimeout(rpc.connect({blockAsyncConnect: true, strategy: 'fallback', timeoutDuration: Math.min(timeoutMs, 8000)}), timeoutMs + 3000);
      const info = await withTimeout(rpc.getServerInfo(), timeoutMs);
      assert(String(info.networkId) === networkId, 'RPC_WRONG_NETWORK', 'O nó está noutra rede.');
      assert(info.isSynced === true && info.hasUtxoIndex === true, 'RPC_NOT_READY', 'O nó não está sincronizado ou não tem índice de UTXOs.');
      return {rpc, url, info};
    } catch (error) {
      lastError = error;
      try { await rpc.disconnect(); } catch {}
    }
  }
  throw lastError;
}

export async function snapshot(sdk, rpc, address, networkId = NETWORK) {
  const own = accountScript(sdk, address, networkId);
  const [response, fees, info] = await Promise.all([
    withTimeout(rpc.getUtxosByAddresses({addresses: [address]}), 10000),
    withTimeout(rpc.getFeeEstimate({}), 10000).catch(() => null),
    withTimeout(rpc.getServerInfo(), 10000),
  ]);
  const entries = response?.entries ?? [];
  const utxos = [];
  const seen = new Set();
  for (const raw of entries) {
    const entry = raw.entry ?? raw;
    const op = raw.outpoint ?? entry.outpoint;
    const spk = entry.scriptPublicKey?.toJSON?.() ?? entry.scriptPublicKey;
    if (!op || !HEX64.test(op.transactionId) || !Number.isInteger(op.index) || op.index < 0) continue;
    const id = op.transactionId + ':' + op.index;
    if (seen.has(id)) continue;
    seen.add(id);
    const amount = BigInt(entry.amount);
    const blockDaaScore = BigInt(entry.blockDaaScore);
    if (entry.isCoinbase !== false || entry.covenantId || amount <= 0n || blockDaaScore <= 0n) continue;
    if (spk?.version !== own.version || spk?.script !== own.script) continue;
    utxos.push({outpoint: {transactionId: op.transactionId, index: op.index}, amount: String(amount), scriptPublicKey: own, blockDaaScore: String(blockDaaScore), isCoinbase: false});
  }
  utxos.sort((a, b) => (BigInt(b.amount) > BigInt(a.amount) ? 1 : BigInt(b.amount) < BigInt(a.amount) ? -1 : 0));
  const preset = Math.ceil(fees?.estimate?.normalBuckets?.[0]?.feerate ?? 0);
  const feeRate = preset >= 1 && preset <= 1000 ? preset : 100;
  return {
    address, networkId, virtualDaaScore: String(info.virtualDaaScore), utxos, feeRate,
    balanceSompi: utxos.reduce((sum, u) => sum + BigInt(u.amount), 0n).toString(),
  };
}

// Measures the transaction with placeholder signatures so the fee covers the exact signed size.
export function measureTransaction(sdk, tx, networkId = NETWORK) {
  const copy = sdk.Transaction.deserializeFromSafeJSON(tx.serializeToSafeJSON());
  try {
    for (const input of copy.inputs) input.signatureScript = '41' + '00'.repeat(64) + '01';
    assert(sdk.updateTransactionMass(networkId, copy, 1), 'TRANSACTION_TOO_LARGE', 'A transação excede o limite da rede.');
    const mass = BigInt(sdk.calculateTransactionMass(networkId, copy, 1));
    const minimumFee = sdk.calculateTransactionFee(networkId, copy, 1);
    assert(minimumFee !== undefined, 'FEE_UNAVAILABLE', 'Não foi possível calcular a taxa.');
    return {mass, minimumFee: BigInt(minimumFee)};
  } finally {
    copy.free();
  }
}

// Builds a transaction whose payload carries the cell bytes (or a payment reference).
// Outputs: change back to the sender, plus an optional KaspaCell fee output (0.70 KAS on the first
// transaction of a publication, or 19.90 KAS for the monthly plan). The network fee goes to miners.
export function buildCellPlan({sdk, address, snapshot: snap, payloadBytes, networkId = NETWORK, expiresAt = Date.now() + 180000, appFeeSompi = 0n, feeAddress = ''}) {
  assert(Array.isArray(payloadBytes) || payloadBytes instanceof Uint8Array, 'INVALID_PAYLOAD', 'Dados da célula inválidos.');
  const bytes = payloadBytes instanceof Uint8Array ? payloadBytes : Uint8Array.from(payloadBytes);
  assert(bytes.length > 0, 'INVALID_PAYLOAD', 'Dados da célula vazios.');
  assert(snap?.networkId === networkId, 'WRONG_NETWORK', 'Rede errada.');
  const own = accountScript(sdk, address, networkId);
  assert(snap.address === address, 'ADDRESS_MISMATCH', 'O endereço mudou.');
  const appFee = BigInt(appFeeSompi || 0);
  assert(appFee >= 0n, 'INVALID_FEE', 'Fee inválida.');
  if (appFee > 0n) accountScript(sdk, feeAddress, networkId);
  const feeRate = BigInt(Math.max(100, Number(snap.feeRate) || 100));
  const payloadHex = bytesToHex(bytes);
  const candidates = snap.utxos.filter((u) => u.scriptPublicKey?.script === own.script && u.isCoinbase === false).sort((a, b) => (BigInt(b.amount) > BigInt(a.amount) ? 1 : -1));
  assert(candidates.length > 0, 'NO_FUNDS', 'A carteira não tem KAS de teste confirmados.');
  const selected = [];
  let inputTotal = 0n;
  const buildOutputs = (changeSompi) => appFee > 0n ? [{address: feeAddress, amount: appFee}, {address, amount: changeSompi}] : [{address, amount: changeSompi}];
  for (const candidate of candidates) {
    selected.push({...candidate, amount: BigInt(candidate.amount), blockDaaScore: BigInt(candidate.blockDaaScore), address});
    inputTotal += BigInt(candidate.amount);
    if (inputTotal > appFee + 100000n) {
      const fee = 1000n;
      let tx;
      try {
        tx = sdk.createTransaction(selected, buildOutputs(inputTotal - appFee - fee), 0n, payloadHex, 1);
        const measured = measureTransaction(sdk, tx, networkId);
        const required = measured.mass * feeRate > measured.minimumFee ? measured.mass * feeRate : measured.minimumFee;
        if (inputTotal > required + appFee + 1000n) {
          let feeSompi = required;
          for (let round = 0; round < 6; round++) {
            tx.free();
            tx = sdk.createTransaction(selected, buildOutputs(inputTotal - appFee - feeSompi), 0n, payloadHex, 1);
            const check = measureTransaction(sdk, tx, networkId);
            const needed = check.mass * feeRate > check.minimumFee ? check.mass * feeRate : check.minimumFee;
            if (feeSompi >= needed) {
              assert(sdk.updateTransactionMass(networkId, tx, 1), 'TRANSACTION_TOO_LARGE', 'A transação excede o limite da rede.');
              tx.finalize();
              const unsignedJson = tx.serializeToSafeJSON();
              return {
                version: 1, mode: 'CELL_TESTNET_DRAFT', networkId, address, transactionId: tx.id,
                payloadBytes: bytes.length, payloadHex, feeSompi: feeSompi.toString(),
                appFeeSompi: appFee.toString(), feeAddress: appFee > 0n ? feeAddress : '',
                changeSompi: (inputTotal - appFee - feeSompi).toString(),
                mass: check.mass.toString(), inputs: selected.length, unsignedJson,
                signInputs: tx.inputs.map((_, index) => ({index, sighashType: 1})), expiresAt,
              };
            }
            feeSompi = needed;
          }
          throw new CellError('FEE_DID_NOT_CONVERGE', 'A taxa não convergiu.');
        }
      } catch (error) {
        if (error instanceof CellError && error.code === 'TRANSACTION_TOO_LARGE') throw error;
      } finally {
        try { tx?.free(); } catch {}
      }
    }
    if (selected.length >= 32) break;
  }
  throw new CellError('NO_FUNDS', 'Saldo insuficiente para pagar a taxa e a fee desta célula.');
}

// Estimates the fee without publishing: same builder, zeroed payload. payloadBytes may be the payload or its length.
export function estimateCellPlan(options) {
  const {payloadBytes} = options;
  const length = typeof payloadBytes === 'number' ? payloadBytes : payloadBytes?.length;
  assert(Number.isInteger(length) && length > 0 && length <= 200000, 'INVALID_PAYLOAD', 'Tamanho de payload inválido.');
  return buildCellPlan({...options, payloadBytes: new Uint8Array(length), expiresAt: Date.now() + 60000});
}

export function signPlanWithKey(sdk, plan, privateKeyHex) {
  const key = new sdk.PrivateKey(privateKeyHex);
  const tx = sdk.Transaction.deserializeFromSafeJSON(plan.unsignedJson);
  const signed = sdk.signTransaction(tx, [key], true);
  return signed.serializeToSafeJSON();
}

export async function submitSignedPlan(sdk, rpc, plan, signedJson, {timeoutMs = 15000} = {}) {
  const tx = sdk.Transaction.deserializeFromSafeJSON(signedJson);
  let id;
  try {
    tx.finalize();
    id = tx.id;
  } finally {
    tx.free();
  }
  assert(id === plan.transactionId, 'TRANSACTION_ID_CHANGED', 'A transação assinada não corresponde ao plano.');
  const transaction = sdk.Transaction.deserializeFromSafeJSON(signedJson);
  try {
    await withTimeout(Promise.resolve(rpc.submitTransaction({transaction, allowOrphan: false})), timeoutMs, 'SUBMIT_TIMEOUT');
  } finally {
    transaction.free();
  }
  return {txid: id};
}

// Verifies an archived signed transaction against the requested txid and returns its payload.
export function verifySignedTransaction(sdk, txid, signedJson) {
  assert(HEX64.test(String(txid)), 'INVALID_TXID', 'ID de transação inválido.');
  assert(typeof signedJson === 'string' && signedJson.length <= 400000, 'INVALID_ARCHIVE', 'Cópia de arquivo inválida.');
  const tx = sdk.Transaction.deserializeFromSafeJSON(signedJson);
  try {
    tx.finalize();
    assert(tx.id === txid, 'TXID_MISMATCH', 'A cópia de arquivo não corresponde ao txid pedido.');
    return transactionPayload({payload: tx.payload});
  } finally {
    tx.free();
  }
}

// ---------------------------------------------------------------------------
// Public REST API (read side / acceptance polling)
// ---------------------------------------------------------------------------

export async function fetchTransaction(txid, {apiBase = API_BASE} = {}) {
  assert(HEX64.test(String(txid)), 'INVALID_TXID', 'ID de transação inválido.');
  const response = await fetch(`${apiBase}/transactions/${txid}`, {headers: {Accept: 'application/json'}});
  if (response.status === 404) return null;
  if (!response.ok) throw new CellError('API_UNAVAILABLE', `A API pública respondeu ${response.status}.`);
  const json = await response.json();
  const tx = json?.value ?? json;
  return tx && tx.transaction_id === txid ? tx : null;
}

export async function fetchBlueScore({apiBase = API_BASE} = {}) {
  const response = await fetch(`${apiBase}/info/virtual-chain-blue-score`, {headers: {Accept: 'application/json'}});
  if (!response.ok) throw new CellError('API_UNAVAILABLE', `A API pública respondeu ${response.status}.`);
  const json = await response.json();
  return String(json?.value?.blueScore ?? json?.blueScore ?? '');
}

export function transactionPayload(tx) {
  const hex = String(tx?.payload ?? '').replace(/^0x/i, '');
  if (!hex) return new Uint8Array(0);
  if (hex.length % 2 || !/^[a-f0-9]+$/i.test(hex)) throw new CellError('INVALID_PAYLOAD', 'Payload da transação inválido.');
  return hexToBytes(hex);
}

export function transactionConfirmations(tx, blueScore) {
  const accepting = tx?.accepting_block_blue_score;
  if (accepting === null || accepting === undefined) return 0;
  const difference = BigInt(blueScore) - BigInt(accepting);
  return difference > 0n ? Number(difference) : 0;
}

export async function waitAccepted(txid, {apiBase = API_BASE, timeoutMs = 45000, intervalMs = 800, onTick} = {}) {
  const start = Date.now();
  for (;;) {
    let tx = null;
    try { tx = await fetchTransaction(txid, {apiBase}); } catch {}
    onTick?.(tx);
    if (tx?.is_accepted === true) return {tx, waitedMs: Date.now() - start};
    if (Date.now() - start > timeoutMs) throw new CellError('TX_NOT_ACCEPTED', 'A transação ainda não foi aceite pela rede. Abre o link dentro de momentos.');
    await new Promise((resolve) => setTimeout(resolve, intervalMs));
  }
}

export async function waitForChange(sdk, rpc, address, txid, {networkId = NETWORK, timeoutMs = 30000, intervalMs = 800} = {}) {
  const start = Date.now();
  for (;;) {
    let snap;
    try { snap = await snapshot(sdk, rpc, address, networkId); } catch {}
    if (snap?.utxos.some((u) => u.outpoint.transactionId === txid)) return snap;
    if (Date.now() - start > timeoutMs) throw new CellError('CHANGE_NOT_VISIBLE', 'A alteração ainda não está disponível no nó. Tenta novamente.');
    await new Promise((resolve) => setTimeout(resolve, intervalMs));
  }
}
