import test from 'node:test';
import assert from 'node:assert/strict';
import {
  deriveVaultKey, packVaultEntry, unpackVaultEntry, encryptVaultEntry, decryptVaultEntry, prepareVaultSteps, estimateVaultPayloads,
  vaultSalt, PBKDF2_ITERATIONS, randomShareSalt, deriveShareKey, encryptShareMeta, decryptShareMeta,
} from '../js/vault-crypto.js';
import {parseCell, verifyFile, transactionPayload} from '../js/cell.js';

const ADDRESS = 'kaspatest:qqrlyjmkdgpn9fy2j2e8re0ljepctel89uf4e4adclslj0jcd7wexnlsewd5v';
const PASSWORD = 'casa-forte-teste-123';

test('vault key: deterministic for the same address + password, different across addresses/passwords', async () => {
  assert.equal(PBKDF2_ITERATIONS, 310000);
  const saltA = await vaultSalt(ADDRESS);
  assert.equal(saltA.length, 32);
  const key1 = await deriveVaultKey(PASSWORD, ADDRESS);
  const key2 = await deriveVaultKey(PASSWORD, ADDRESS);
  const message = packVaultEntry({kind: 'note', name: 'n', text: 'segredo'});
  const encrypted = new Uint8Array(await crypto.subtle.encrypt({name: 'AES-GCM', iv: new Uint8Array(12)}, key1, message));
  const decrypted = new Uint8Array(await crypto.subtle.decrypt({name: 'AES-GCM', iv: new Uint8Array(12)}, key2, encrypted));
  assert.deepEqual([...decrypted], [...message]);
  const otherKey = await deriveVaultKey('outra-palavra-passe', ADDRESS);
  await assert.rejects(crypto.subtle.decrypt({name: 'AES-GCM', iv: new Uint8Array(12)}, otherKey, encrypted));
  await assert.rejects(deriveVaultKey('curta', ADDRESS), (e) => e.code === 'WEAK_PASSWORD');
});

test('pack/unpack notes and files', () => {
  const note = packVaultEntry({kind: 'note', name: 'Nota', text: 'olá\nmundo', created: 1700000000000});
  const unpackedNote = unpackVaultEntry(note);
  assert.equal(unpackedNote.kind, 'note'); assert.equal(unpackedNote.text, 'olá\nmundo'); assert.equal(unpackedNote.name, 'Nota');
  const data = new Uint8Array([0, 1, 2, 250, 254, 255]);
  const file = packVaultEntry({kind: 'file', name: 'f.bin', mime: 'application/octet-stream', data, created: 1700000000000});
  const unpackedFile = unpackVaultEntry(file);
  assert.equal(unpackedFile.kind, 'file'); assert.equal(unpackedFile.mime, 'application/octet-stream'); assert.deepEqual([...unpackedFile.data], [...data]);
  assert.throws(() => unpackVaultEntry(new Uint8Array([0, 0, 0, 99, 123])), (e) => e.code === 'INVALID_VAULT_ENTRY');
});

test('note encrypts to a single vault cell and never contains the plaintext', async () => {
  const key = await deriveVaultKey(PASSWORD, ADDRESS);
  const entry = {kind: 'note', name: 'Segredo', text: 'a palavra mágica é girassol', created: 1700000000000};
  const {iv, ciphertext} = await encryptVaultEntry(key, entry);
  assert.equal(iv.length, 12);
  assert.ok(!new TextDecoder().decode(ciphertext).includes('girassol'));
  const decoded = await decryptVaultEntry(key, iv, ciphertext);
  assert.equal(decoded.text, 'a palavra mágica é girassol');

  const prepared = await prepareVaultSteps(key, entry);
  assert.equal(prepared.mode, 'single');
  assert.equal(prepared.steps.length, 1);
  const payload = prepared.steps[0].payload();
  const parsed = parseCell(payload);
  assert.equal(parsed.type, 'vault');
  assert.equal(parsed.iv.length, 12);
  assert.ok(!new TextDecoder().decode(parsed.ciphertext).includes('girassol'));
  const again = await decryptVaultEntry(key, parsed.iv, parsed.ciphertext);
  assert.equal(again.text, entry.text);
  const wrongKey = await deriveVaultKey('outra-palavra-passe', ADDRESS);
  await assert.rejects(decryptVaultEntry(wrongKey, parsed.iv, parsed.ciphertext), (e) => e.code === 'VAULT_WRONG_PASSWORD');
  await assert.rejects(decryptVaultEntry(key, parsed.iv, parsed.ciphertext.slice(0, -1)), (e) => e.code === 'VAULT_WRONG_PASSWORD');
});

test('large file becomes ciphertext chunks + vault manifest and decrypts after verification', async () => {
  const key = await deriveVaultKey(PASSWORD, ADDRESS);
  const data = new Uint8Array(120000).map((_, i) => (i * 31) % 256);
  const entry = {kind: 'file', name: 'grande.bin', mime: 'application/octet-stream', data, created: 1700000000000};
  const estimate = estimateVaultPayloads(entry);
  assert.equal(estimate.mode, 'manifest');
  const prepared = await prepareVaultSteps(key, entry);
  assert.equal(prepared.mode, 'manifest');
  assert.equal(prepared.steps.length, 4); // 3 ciphertext chunks + manifest
  assert.ok(prepared.steps.length <= estimate.payloads.length + 1);

  const txids = prepared.steps.slice(0, -1).map((_, i) => (i + 1).toString(16).padStart(64, 'e'));
  const chunkPayloads = prepared.steps.slice(0, -1).map((step) => step.payload(txids));
  const manifestPayload = prepared.steps[prepared.steps.length - 1].payload(txids);
  const manifestCell = parseCell(manifestPayload);
  assert.equal(manifestCell.type, 'vault-manifest');
  const ciphertext = await verifyFile(manifestCell.manifest, chunkPayloads);
  assert.equal(ciphertext.length, manifestCell.manifest.size);
  const decoded = await decryptVaultEntry(key, new Uint8Array(manifestCell.manifest.iv.match(/../g).map((h) => parseInt(h, 16))), ciphertext);
  assert.equal(decoded.name, 'grande.bin');
  assert.deepEqual([...decoded.data], [...data]);
});

test('bookmark, expense and album metadata pack/unpack and stay encrypted', async () => {
  const key = await deriveVaultKey(PASSWORD, ADDRESS);
  const bookmark = unpackVaultEntry(packVaultEntry({kind: 'bookmark', url: 'exemplo.pt/artigo', title: '', note: 'ler depois', created: 1700000000000}));
  assert.equal(bookmark.kind, 'bookmark'); assert.equal(bookmark.url, 'https://exemplo.pt/artigo'); assert.equal(bookmark.name, 'exemplo.pt'); assert.equal(bookmark.note, 'ler depois');
  assert.throws(() => packVaultEntry({kind: 'bookmark', url: 'javascript:alert(1)'}), (e) => e.code === 'INVALID_URL');
  assert.throws(() => packVaultEntry({kind: 'bookmark', url: ''}), (e) => e.code === 'INVALID_URL');

  const expense = unpackVaultEntry(packVaultEntry({kind: 'expense', amount: '12,50', currency: 'eur', date: '2026-12-27', place: 'Continente', category: 'food', note: 'compras', created: 1700000000000}));
  assert.equal(expense.kind, 'expense'); assert.equal(expense.amount, '12.50'); assert.equal(expense.currency, 'EUR'); assert.equal(expense.place, 'Continente'); assert.equal(expense.category, 'food'); assert.equal(expense.name, 'Continente');
  assert.throws(() => packVaultEntry({kind: 'expense', amount: '0'}), (e) => e.code === 'INVALID_AMOUNT');
  assert.throws(() => packVaultEntry({kind: 'expense', amount: 'abc'}), (e) => e.code === 'INVALID_AMOUNT');

  const file = unpackVaultEntry(packVaultEntry({kind: 'file', name: 'foto.jpg', mime: 'image/jpeg', data: new Uint8Array([1, 2, 3]), album: 'Férias 2027', created: 1700000000000}));
  assert.equal(file.album, 'Férias 2027'); assert.deepEqual([...file.data], [1, 2, 3]);

  const enc = await encryptVaultEntry(key, {kind: 'expense', name: 'Continente', amount: '12.50', currency: 'EUR', date: '2026-12-27', place: 'Continente', category: 'food', note: 'segredo', created: 1700000000000});
  const raw = new TextDecoder().decode(enc.ciphertext);
  assert.ok(!raw.includes('Continente') && !raw.includes('segredo') && !raw.includes('12.50'));
  const dec = await decryptVaultEntry(key, enc.iv, enc.ciphertext);
  assert.equal(dec.kind, 'expense'); assert.equal(dec.place, 'Continente'); assert.equal(dec.amount, '12.50'); assert.equal(dec.note, 'segredo');
});

test('vault manifest payload picks its own chunks when published after other steps', async () => {
  const key = await deriveVaultKey(PASSWORD, ADDRESS);
  const prepared = await prepareVaultSteps(key, {kind: 'file', name: 'g.bin', mime: 'application/octet-stream', data: new Uint8Array(100000), created: 1700000000000});
  const extra = ['1'.repeat(64), '2'.repeat(64)];
  const own = prepared.steps.slice(0, -1).map((_, i) => (i + 3).toString(16).padStart(64, 'e'));
  const all = [...extra, ...own];
  const chunkPayloads = prepared.steps.slice(0, -1).map((step) => step.payload(all));
  const manifestCell = parseCell(prepared.steps[prepared.steps.length - 1].payload(all));
  assert.deepEqual(manifestCell.manifest.chunks.map((chunk) => chunk.txid), own);
  const ciphertext = await verifyFile(manifestCell.manifest, chunkPayloads);
  assert.equal(ciphertext.length, manifestCell.manifest.size);
});

test('shared album key and metadata: right password decrypts, wrong fails', async () => {
  const salt = randomShareSalt();
  assert.match(salt, /^[a-f0-9]{32}$/);
  const key = await deriveShareKey('partilha-teste-123', salt);
  const meta = {v: 1, title: 'Viagem', description: 'Praia', photos: [{txid: 'a'.repeat(64), caption: ''}]};
  const metaHex = await encryptShareMeta(key, meta);
  assert.ok(!metaHex.includes(Buffer.from('Viagem').toString('hex')));
  const wrong = await deriveShareKey('outra-palavra-123', salt);
  await assert.rejects(decryptShareMeta(wrong, metaHex), (e) => e.code === 'SHARE_WRONG_PASSWORD');
  assert.deepEqual(await decryptShareMeta(key, metaHex), meta);
  await assert.rejects(deriveShareKey('curta', salt), (e) => e.code === 'WEAK_PASSWORD');
});

test('vault estimate sizes track the encrypted container', () => {
  const small = estimateVaultPayloads({kind: 'note', name: 'n', text: 'abc', created: 1});
  assert.equal(small.mode, 'single');
  assert.equal(small.payloads.length, 1);
  assert.ok(small.payloads[0] > 17 + 20);
  const big = estimateVaultPayloads({kind: 'file', name: 'big.bin', mime: 'application/octet-stream', data: new Uint8Array(100000), created: 1});
  assert.equal(big.mode, 'manifest');
  assert.equal(big.payloads.length, 4);
});
