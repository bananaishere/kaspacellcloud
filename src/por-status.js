import {PeerClient} from './peer-client.js';
import {verifyPorReceipt} from '../protocol/por.js';

const hex = bytes => [...bytes].map(byte => byte.toString(16).padStart(2, '0')).join('');

function defaultClientFactory({ url, pin, network, secureContext, timeoutMs }) {
  return new PeerClient({ url, pin, network, secureContext, timeoutMs });
}

function decode(value) {
  return Uint8Array.from(atob(value), character => character.charCodeAt(0));
}

export async function checkPor(record, metadata, { timeoutMs = 20000, now = Date.now, clientFactory = defaultClientFactory } = {}) {
  if (!metadata?.merkleRoot || !record?.transactionId) throw Error('POR_RECEIPT_REQUIRED');
  const peers = (record.peers?.length ? record.peers : [{ url: record.url, nodeId: record.nodeId }])
    .filter(peer => peer?.url && peer?.nodeId)
    .filter((peer, index, all) => all.findIndex(other => other.url === peer.url && other.nodeId === peer.nodeId) === index)
    .slice(0, 16);
  const nonce = hex(crypto.getRandomValues(new Uint8Array(32)));
  const checkedAt = now();
  const results = await Promise.allSettled(peers.map(async peer => {
    const client = clientFactory({
      url: peer.url, pin: peer.nodeId, network: record.network,
      secureContext: peer.url.startsWith('wss:'), timeoutMs,
    });
    try {
      await client.connect();
      const result = await client.request('por', { manifestId: record.id, nonce });
      if (!result || !Array.isArray(result.cells) || !result.receipt) throw Error('INVALID_POR_RESPONSE');
      const bytes = new Map();
      for (const cell of result.cells) {
        if (!Number.isSafeInteger(cell.index) || typeof cell.bytes !== 'string') throw Error('INVALID_POR_RESPONSE');
        bytes.set(cell.index, decode(cell.bytes));
      }
      const body = verifyPorReceipt(result.receipt, {
        networkId: record.network, nodeId: peer.nodeId, manifestId: record.id,
        transactionId: record.transactionId, merkleRoot: metadata.merkleRoot, nonce,
      }, { now: Date.now(), bytes });
      return {
        url: peer.url, nodeId: peer.nodeId, verified: true, checkedAt: body.checkedAt,
        issuedAt: body.issuedAt, nonce, cells: body.cells, samples: body.samples.length,
        receipt: result.receipt,
      };
    } catch (error) {
      return { url: peer.url, nodeId: peer.nodeId, verified: false, error: error.message };
    } finally { client.close(); }
  }));
  const nodes = results.map(result => result.status === 'fulfilled' ? result.value : { verified: false, error: result.reason?.message || 'POR_CHECK_FAILED' });
  return {
    checkedAt,
    network: record.network,
    manifestId: record.id,
    transactionId: record.transactionId,
    merkleRoot: metadata.merkleRoot,
    configured: peers.length,
    verified: nodes.filter(node => node.verified).length,
    cells: nodes.reduce((value, node) => node.verified ? Math.max(value, node.cells) : value, 0),
    samples: nodes.reduce((value, node) => node.verified ? Math.max(value, node.samples) : value, 0),
    nodes,
  };
}

export function porEvidence(report, { network, manifestId, transactionId, merkleRoot, exportedAt = Date.now() } = {}) {
  if (!report || !Array.isArray(report.nodes)) throw Error('POR_EVIDENCE_REQUIRED');
  const por = report.nodes
    .filter(node => node.verified && node.receipt?.body && node.receipt?.signature)
    .map(node => ({ url: node.url, nodeId: node.nodeId, receipt: node.receipt }));
  return {
    protocol: 'cellcloud-retention-evidence',
    version: 2,
    network,
    manifestId,
    transactionId,
    merkleRoot,
    cells: report.cells,
    exportedAt,
    retention: [],
    por,
    note: 'Dated sampled-read proofs. Not a payment, escrow or permanent-retention guarantee.',
  };
}
