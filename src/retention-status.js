import {PeerClient} from './peer-client.js';
import {verifyRetentionReceipt} from '../protocol/retention-receipt.js';

const hex = bytes => [...bytes].map(byte => byte.toString(16).padStart(2, '0')).join('');

function defaultClientFactory({ url, pin, network, secureContext, timeoutMs }) {
  return new PeerClient({ url, pin, network, secureContext, timeoutMs });
}

export async function checkRetention(record, metadata, { timeoutMs = 8000, now = Date.now, clientFactory = defaultClientFactory } = {}) {
  if (!metadata?.merkleRoot || !record?.transactionId) throw Error('RETENTION_RECEIPT_REQUIRED');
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
      const receipt = await client.request('retentionReceipt', { manifestId: record.id, nonce });
      const body = verifyRetentionReceipt(receipt, {
        networkId: record.network, nodeId: peer.nodeId, manifestId: record.id,
        transactionId: record.transactionId, merkleRoot: metadata.merkleRoot,
      }, { now: Date.now(), nonce });
      return {
        url: peer.url, nodeId: peer.nodeId, verified: true,
        checkedAt: body.checkedAt, issuedAt: body.issuedAt, nonce,
        cells: body.cells, complete: body.complete, receipt,
      };
    } catch (error) {
      return { url: peer.url, nodeId: peer.nodeId, verified: false, error: error.message };
    } finally { client.close(); }
  }));
  const nodes = results.map(result => result.status === 'fulfilled' ? result.value : { verified: false, error: result.reason?.message || 'RETENTION_CHECK_FAILED' });
  return {
    checkedAt,
    network: record.network,
    manifestId: record.id,
    transactionId: record.transactionId,
    merkleRoot: metadata.merkleRoot,
    configured: peers.length,
    verified: nodes.filter(node => node.verified).length,
    complete: nodes.filter(node => node.verified && node.complete).length,
    partial: nodes.filter(node => node.verified && !node.complete).length,
    nodes,
  };
}

export function retentionEvidence(report, { network, manifestId, transactionId, merkleRoot, exportedAt = Date.now() } = {}) {
  if (!report || !Array.isArray(report.nodes)) throw Error('RETENTION_EVIDENCE_REQUIRED');
  const nodes = report.nodes
    .filter(node => node.verified && node.receipt?.body && node.receipt?.signature)
    .map(node => ({ url: node.url, nodeId: node.nodeId, receipt: node.receipt }));
  return {
    protocol: 'cellcloud-retention-evidence',
    version: 1,
    network,
    manifestId,
    transactionId,
    merkleRoot,
    exportedAt,
    note: 'Dated read proofs. Not a payment, escrow or permanent-retention guarantee.',
    nodes,
  };
}
