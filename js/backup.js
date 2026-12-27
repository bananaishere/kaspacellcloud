// Offline copies of cells: one JSON file with the signed transactions, enough to verify and re-open the cell.
import {catalog} from './api.js';
import {hexToBytes, fromUtf8} from './cell.js';

export function downloadJson(filename, data) {
  const blob = new Blob([JSON.stringify(data, null, 2)], {type: 'application/json'});
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

function safeName(value) {
  return String(value || 'celula').replace(/[^\w.\-() ]+/g, '_').replace(/\s+/g, '-').slice(0, 48) || 'celula';
}

export function downloadCopyFromTxs({rootTxid, txs, title, meta = {}}) {
  downloadJson(`kaspacell-${safeName(title)}-${String(rootTxid).slice(0, 8)}.kcell.json`, {
    v: 1, app: 'kaspacell-cloud', network: 'testnet-10', rootTxid, title: title || '', meta, txs: txs.map(({txid, json}) => ({txid, json})),
  });
}

function payloadOfArchived(json) {
  try {
    const parsed = JSON.parse(json);
    const hex = String(parsed.payload || '').replace(/^0x/i, '');
    if (!hex) return null;
    const bytes = hexToBytes(hex);
    return bytes.length > 5 ? bytes : null;
  } catch { return null; }
}

// Rebuilds an offline copy from the archive: root cell, file/vault chunks and album photos (+ their chunks).
export async function downloadCopyFromArchive(rootTxid, title = 'celula') {
  const seen = new Set();
  const txs = [];
  async function add(txid) {
    if (seen.has(txid)) return;
    const record = await catalog.archived(txid);
    if (!record?.json) throw Error('Sem cópia de arquivo para esta célula.');
    seen.add(txid);
    txs.push({txid, json: record.json});
    const payload = payloadOfArchived(record.json);
    if (!payload || payload[0] !== 0x4b || payload[1] !== 0x43) return;
    const type = payload[4];
    if (type === 2 || type === 5) {
      let manifest; try { manifest = JSON.parse(fromUtf8(payload.subarray(5))); } catch { return; }
      for (const chunk of manifest.chunks || []) await add(chunk.txid);
    } else if (type === 6) {
      let album; try { album = JSON.parse(fromUtf8(payload.subarray(5))); } catch { return; }
      for (const photo of album.photos || []) await add(photo.txid);
    }
  }
  await add(rootTxid);
  downloadCopyFromTxs({rootTxid, txs, title});
  return txs.length;
}
