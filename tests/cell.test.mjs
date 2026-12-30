import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {
  CHUNK_BYTES, CHUNK_HEADER_SIZE, MAX_PAGE_BYTES, encodePage, encodeChunk, encodeManifest, encodeVaultItem, encodeVaultManifest, encodeAlbum, encodeShare,
  parseCell, prepareFile, buildManifest, verifyFile, buildCellPlan, signPlanWithKey, verifySignedTransaction,
  transactionPayload, transactionConfirmations, sha256Hex, sompiToKas,
} from '../js/cell.js';

const sdk = createRequire(import.meta.url)('../vendor/kaspa/kaspa.js');
const KEY = '11'.repeat(32);
const key = new sdk.PrivateKey(KEY);
const ADDRESS = key.toPublicKey().toAddress('testnet').toString();
const UTXO_BIG = {outpoint: {transactionId: 'aa'.repeat(32), index: 0}, amount: String(90000000000n), scriptPublicKey: null, blockDaaScore: '100', isCoinbase: false};
const own = (() => { const p = new sdk.Address(ADDRESS); const s = sdk.payToAddressScript(p); const j = s.toJSON(); p.free(); s.free?.(); return j; })();

function fakeSnapshot(utxos = [UTXO_BIG], feeRate = 100) {
  return {address: ADDRESS, networkId: 'testnet-10', virtualDaaScore: '1000', feeRate, utxos, balanceSompi: utxos.reduce((sum, u) => sum + BigInt(u.amount), 0n).toString()};
}

test('page round-trips through a single cell payload and enforces the 48 KB limit', () => {
  const html = '<!doctype html><h1>Olá Kaspa</h1><script>1+1</script>';
  const bytes = encodePage(html);
  assert.equal(parseCell(bytes).type, 'page');
  assert.equal(parseCell(bytes).html, html);
  assert.equal(bytes.length, new TextEncoder().encode(html).length + 5);
  assert.throws(() => encodePage('x'.repeat(MAX_PAGE_BYTES)), (e) => e.code === 'PAGE_TOO_LARGE');
});

test('chunk header stores index and data untouched; unknown or foreign payloads are handled safely', () => {
  const data = new Uint8Array([1, 2, 3, 4]);
  const bytes = encodeChunk(0x1234, data);
  assert.equal(bytes.length, CHUNK_HEADER_SIZE + data.length);
  const cell = parseCell(bytes);
  assert.equal(cell.type, 'chunk'); assert.equal(cell.index, 0x1234); assert.deepEqual([...cell.data], [1, 2, 3, 4]);
  assert.equal(parseCell(new TextEncoder().encode('cellcloud-pay:pay_123')), null);
  assert.throws(() => parseCell(Uint8Array.from([0x4b, 0x43, 0x4c, 0x31, 9, 1, 2])), (e) => e.code === 'UNKNOWN_CELL_TYPE');
});

test('image is split into cells, manifested and reconstructed byte-for-byte', async () => {
  const image = new Uint8Array(await readFile(new URL('../public/examples/cartaz.jpg', import.meta.url)));
  const prepared = await prepareFile('cartaz.jpg', 'image/jpeg', image);
  assert.equal(prepared.chunks.length, 3);
  assert.equal(prepared.chunks[0].data.length, CHUNK_BYTES);
  const manifest = await buildManifest(prepared, prepared.chunks.map((_, i) => (i + 1).toString(16).padStart(64, 'a')), 1700000000000);
  const parsed = parseCell(encodeManifest(manifest));
  assert.equal(parsed.type, 'manifest');
  const payloads = prepared.chunks.map((chunk) => encodeChunk(chunk.index, chunk.data));
  assert.deepEqual(await verifyFile(parsed.manifest, payloads), image);
});

test('verification rejects tampered, missing or reordered chunks', async () => {
  const source = new Uint8Array(5000).map((_, i) => i % 251);
  const prepared = await prepareFile('dados.bin', 'application/octet-stream', source, 2000);
  const manifest = await buildManifest(prepared, prepared.chunks.map((_, i) => (i + 1).toString(16).padStart(64, 'b')));
  const payloads = prepared.chunks.map((c) => encodeChunk(c.index, c.data));
  assert.deepEqual(await verifyFile(manifest, payloads), source);
  const tampered = payloads.map((p) => p.slice()); tampered[1][tampered[1].length - 1] ^= 0xff;
  await assert.rejects(verifyFile(manifest, tampered), (e) => e.code === 'CHUNK_HASH_MISMATCH');
  await assert.rejects(verifyFile(manifest, [payloads[1], payloads[0], payloads[2]]), (e) => ['CHUNK_OUT_OF_ORDER', 'CHUNK_HASH_MISMATCH', 'CHUNK_SIZE_MISMATCH'].includes(e.code));
  await assert.rejects(verifyFile(manifest, payloads.slice(0, 2)), (e) => e.code === 'MISSING_CHUNKS');
});

test('vault cells: single item payload and chunked vault manifest round-trip', async () => {
  const iv = Uint8Array.from({length: 12}, (_, i) => i + 1);
  const ciphertext = new Uint8Array(200).map((_, i) => (i * 7) % 256);
  const single = encodeVaultItem(iv, ciphertext);
  const parsed = parseCell(single);
  assert.equal(parsed.type, 'vault');
  assert.deepEqual([...parsed.iv], [...iv]);
  assert.deepEqual([...parsed.ciphertext], [...ciphertext]);
  assert.throws(() => encodeVaultItem(iv, new Uint8Array(45000)), (e) => e.code === 'VAULT_ITEM_TOO_LARGE');

  const chunkA = ciphertext.subarray(0, 120), chunkB = ciphertext.subarray(120);
  const manifest = {v: 1, kind: 'vault', iv: [...iv].map((b) => b.toString(16).padStart(2, '0')).join(''), size: ciphertext.length, sha256: await sha256Hex(ciphertext), created: 1700000000000,
    chunks: [{txid: 'c'.repeat(64), sha256: await sha256Hex(chunkA), size: chunkA.length}, {txid: 'd'.repeat(64), sha256: await sha256Hex(chunkB), size: chunkB.length}]};
  const manifestCell = parseCell(encodeVaultManifest(manifest));
  assert.equal(manifestCell.type, 'vault-manifest');
  const rebuilt = await verifyFile(manifestCell.manifest, [encodeChunk(0, chunkA), encodeChunk(1, chunkB)]);
  assert.deepEqual([...rebuilt], [...ciphertext]);
  assert.throws(() => parseCell(Uint8Array.from([0x4b, 0x43, 0x4c, 0x31, 5, 123])), (e) => e.code === 'INVALID_MANIFEST');
});

test('album manifest round-trips and only accepts known palettes/looks and valid photos', () => {
  const album = {v: 1, kind: 'album', title: 'Férias', description: 'Praia e sol', palette: 'teal', look: 'cream', created: 1700000000000, photos: [{txid: 'a'.repeat(64), caption: 'Mar', width: 1600, height: 1200}]};
  const parsed = parseCell(encodeAlbum(album));
  assert.equal(parsed.type, 'album');
  assert.deepEqual(parsed.album, album);
  assert.throws(() => encodeAlbum({...album, palette: 'teal;background:url(x)'}), (e) => e.code === 'INVALID_ALBUM');
  assert.throws(() => encodeAlbum({...album, look: 'dark;}'}), (e) => e.code === 'INVALID_ALBUM');
  assert.throws(() => encodeAlbum({...album, photos: []}), (e) => e.code === 'INVALID_ALBUM');
  assert.throws(() => encodeAlbum({...album, photos: [{txid: 'zz', caption: ''}]}), (e) => e.code === 'INVALID_ALBUM');
  assert.throws(() => encodeAlbum({...album, photos: [album.photos[0], album.photos[0]]}), (e) => e.code === 'INVALID_ALBUM');
  assert.throws(() => encodeAlbum({...album, title: ''}), (e) => e.code === 'INVALID_ALBUM');
  assert.throws(() => encodeAlbum({...album, photos: [{txid: 'a'.repeat(64), caption: 'x'.repeat(161)}]}), (e) => e.code === 'INVALID_ALBUM');
});

test('share manifest validates and round-trips', () => {
  const share = {v: 1, kind: 'share', kdf: 'PBKDF2-SHA256', iterations: 310000, salt: 'a'.repeat(32), meta: 'b'.repeat(56), created: 1700000000000};
  const parsed = parseCell(encodeShare(share));
  assert.equal(parsed.type, 'share');
  assert.deepEqual(parsed.share, share);
  assert.throws(() => encodeShare({...share, kdf: 'scrypt'}), (e) => e.code === 'INVALID_SHARE');
  assert.throws(() => encodeShare({...share, iterations: 10}), (e) => e.code === 'INVALID_SHARE');
  assert.throws(() => encodeShare({...share, salt: 'zz'}), (e) => e.code === 'INVALID_SHARE');
  assert.throws(() => encodeShare({...share, meta: 'aabb'}), (e) => e.code === 'INVALID_SHARE');
});

test('a 45 KB cell builds a valid signed testnet transaction; archived copies verify against the txid', () => {
  const snapshot = fakeSnapshot([{...UTXO_BIG, scriptPublicKey: own}], 100);
  const payload = encodeChunk(0, new Uint8Array(CHUNK_BYTES).map((_, i) => i % 256));
  const plan = buildCellPlan({sdk, address: ADDRESS, snapshot, payloadBytes: payload});
  assert.equal(plan.inputs, 1);
  assert.equal(plan.payloadBytes, CHUNK_BYTES + CHUNK_HEADER_SIZE);
  assert.ok(BigInt(plan.mass) <= 100000n);
  assert.ok(BigInt(plan.feeSompi) >= BigInt(plan.mass) * 100n);
  assert.equal(JSON.parse(plan.unsignedJson).payload, plan.payloadHex);
  const signed = signPlanWithKey(sdk, plan, KEY);
  const recovered = verifySignedTransaction(sdk, plan.transactionId, signed);
  assert.deepEqual([...recovered], [...payload]);
  assert.throws(() => verifySignedTransaction(sdk, 'f'.repeat(64), signed), (e) => e.code === 'TXID_MISMATCH');
});

test('buildCellPlan adds the KaspaCell fee as an extra treasury output and subtracts it from change', () => {
  const snapshot = fakeSnapshot([{...UTXO_BIG, scriptPublicKey: own}], 100);
  const feeKey = new sdk.PrivateKey('22'.repeat(32));
  const FEE_ADDRESS = feeKey.toPublicKey().toAddress('testnet').toString();
  const plan = buildCellPlan({sdk, address: ADDRESS, snapshot, payloadBytes: new Uint8Array([1, 2, 3]), appFeeSompi: 30000000n, feeAddress: FEE_ADDRESS});
  assert.equal(plan.appFeeSompi, '30000000');
  assert.equal(plan.feeAddress, FEE_ADDRESS);
  const unsigned = JSON.parse(plan.unsignedJson);
  assert.equal(unsigned.outputs.length, 2);
  assert.equal(unsigned.outputs[0].value, '30000000');
  assert.equal(BigInt(unsigned.outputs[1].value), BigInt(UTXO_BIG.amount) - 30000000n - BigInt(plan.feeSompi));
  assert.equal(BigInt(plan.changeSompi), BigInt(unsigned.outputs[1].value));
  assert.throws(() => buildCellPlan({sdk, address: ADDRESS, snapshot, payloadBytes: new Uint8Array([1]), appFeeSompi: 30000000n, feeAddress: 'kaspatest:invalid'}), (e) => e.code === 'INVALID_ADDRESS');
  assert.throws(() => buildCellPlan({sdk, address: ADDRESS, snapshot: fakeSnapshot([{...UTXO_BIG, amount: '30050000', scriptPublicKey: own}], 100), payloadBytes: new Uint8Array([1]), appFeeSompi: 30000000n, feeAddress: FEE_ADDRESS}), (e) => e.code === 'NO_FUNDS');
});

test('payloads above the standard mass limit are refused before signing; empty wallets fail cleanly', () => {
  const snapshot = fakeSnapshot([{...UTXO_BIG, scriptPublicKey: own}], 100);
  assert.throws(() => buildCellPlan({sdk, address: ADDRESS, snapshot, payloadBytes: new Uint8Array(60000)}), (e) => e.code === 'TRANSACTION_TOO_LARGE');
  assert.throws(() => buildCellPlan({sdk, address: ADDRESS, snapshot: fakeSnapshot([], 100), payloadBytes: new Uint8Array(10)}), (e) => e.code === 'NO_FUNDS');
});

test('helpers format amounts and confirmations', () => {
  assert.equal(sompiToKas('100000000'), '1');
  assert.equal(sompiToKas('9203600'), '0.092036');
  assert.equal(transactionConfirmations({accepting_block_blue_score: 100}, '112'), 12);
  assert.equal(transactionConfirmations({accepting_block_blue_score: null}, '112'), 0);
  assert.throws(() => transactionPayload({payload: 'abc'}), (e) => e.code === 'INVALID_PAYLOAD');
});
