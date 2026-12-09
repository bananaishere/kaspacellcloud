import {sdk as k} from '../lab/kaspa/payment.mjs';

const DIGEST = /^[a-f0-9]{64}$/;

function deadline(promise, ms = 8000) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(Error('PAY_RPC_TIMEOUT')), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

export class KaspaWatcher {
  constructor({url = 'wss://rpc.kaspacell.cloud/kaspa/testnet-10/wrpc/borsh', network = 'testnet-10', factory = options => new k.RpcClient(options), timeoutMs = 8000} = {}) {
    this.url = url;
    this.network = network;
    this.factory = factory;
    this.timeoutMs = timeoutMs;
    this.rpc = null;
    this.connecting = null;
  }

  async connect() {
    if (this.rpc) {
      if (this.rpc.isConnected === true) return this.rpc;
      await this.close();
    }
    if (this.connecting) return this.connecting;
    this.connecting = (async () => {
      const rpc = this.factory({url: this.url, networkId: this.network, encoding: k.Encoding.Borsh});
      try {
        await deadline(rpc.connect({blockAsyncConnect: true, strategy: 'fallback', timeoutDuration: 8000}), this.timeoutMs);
        const info = await deadline(rpc.getServerInfo(), this.timeoutMs);
        if (String(info.networkId) !== this.network || info.isSynced !== true || info.hasUtxoIndex !== true) {
          throw Error('PAY_RPC_NOT_READY');
        }
        this.rpc = rpc;
        return rpc;
      } catch (error) {
        await Promise.resolve(rpc.disconnect()).catch(() => {});
        throw error;
      }
    })().finally(() => { this.connecting = null; });
    return this.connecting;
  }

  async request(method, args) {
    const run = async () => {
      const rpc = await this.connect();
      return await deadline(rpc[method](args), this.timeoutMs);
    };
    try {
      return await run();
    } catch (error) {
      await this.close();
      return await run();
    }
  }

  async checkpoint() {
    const {sink} = await this.request('getSink');
    if (!DIGEST.test(sink)) throw Error('INVALID_CHECKPOINT');
    return sink;
  }

  async verify(anchor, txid) {
    if (!DIGEST.test(anchor) || !DIGEST.test(txid)) throw Error('INVALID_WATCH_REQUEST');
    const response = await this.request('getVirtualChainFromBlockV2', {
      startHash: anchor,
      dataVerbosityLevel: 'Full',
      minConfirmationCount: 0,
    });
    const added = response?.addedChainBlockHashes;
    const removed = response?.removedChainBlockHashes;
    const groups = response?.chainBlockAcceptedTransactions;
    if (!Array.isArray(added) || !Array.isArray(removed) || !Array.isArray(groups)
      || added.length > 20000 || removed.length > 20000 || groups.length > 20000
      || added.some(hash => !DIGEST.test(hash)) || removed.some(hash => !DIGEST.test(hash))) {
      throw Error('INVALID_CHAIN_RESPONSE');
    }
    for (const group of groups) {
      const transactions = group?.acceptedTransactions;
      if (!Array.isArray(transactions) || transactions.length > 100000) throw Error('INVALID_ACCEPTANCE_RESPONSE');
      const transaction = transactions.find(item => item?.verboseData?.transactionId === txid);
      if (!transaction) continue;
      const acceptingBlockHash = group.chainBlockHeader?.hash;
      if (!DIGEST.test(acceptingBlockHash)) throw Error('INVALID_ACCEPTANCE_RESPONSE');
      const reorged = removed.includes(acceptingBlockHash);
      const index = added.indexOf(acceptingBlockHash);
      const confirmations = reorged || index < 0 ? 0 : added.length - 1 - index;
      const outputs = (Array.isArray(transaction.outputs) ? transaction.outputs : []).map(output => ({
        amount: String(output.value),
        script_public_key_address: output.verboseData?.scriptPublicKeyAddress,
      }));
      return {
        found: true,
        removed: reorged,
        confirmations,
        acceptingBlockHash,
        transaction: {
          transaction_id: txid,
          is_accepted: !reorged,
          payload: String(transaction.payload || ''),
          outputs,
        },
      };
    }
    return {found: false, removed: false, confirmations: 0, acceptingBlockHash: null, transaction: null};
  }

  async close() {
    const rpc = this.rpc;
    this.rpc = null;
    if (rpc) await deadline(Promise.resolve(rpc.disconnect()), 1500).catch(() => {});
  }
}
