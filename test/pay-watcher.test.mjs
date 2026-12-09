import test from 'node:test';
import assert from 'node:assert/strict';
import {KaspaWatcher} from '../pay-demo/watcher.mjs';

const anchor = 'aa'.repeat(32);
const txid = 'bb'.repeat(32);
const blockA = '11'.repeat(32);
const blockB = '22'.repeat(32);
const blockC = '33'.repeat(32);

function transaction() {
  return {
    verboseData: {transactionId: txid},
    payload: Buffer.from('cellcloud-pay:pay_test', 'utf8').toString('hex'),
    outputs: [
      {value: 100000000n, verboseData: {scriptPublicKeyAddress: 'kaspatest:merchant'}},
      {value: 900000000n, verboseData: {scriptPublicKeyAddress: 'kaspatest:buyer'}},
    ],
  };
}

function watcherFor(response) {
  const factory = options => new (class {
    constructor(config) { this.config = config; }
    async connect() {}
    async getServerInfo() { return {networkId: 'testnet-10', isSynced: true, hasUtxoIndex: true}; }
    async getSink() { return {sink: anchor}; }
    async getVirtualChainFromBlockV2() { return response; }
    async disconnect() {}
  })(options);
  return new KaspaWatcher({url: 'wss://fake', factory});
}

test('rpc watcher finds an accepted transaction and computes chain depth', async () => {
  const watcher = watcherFor({
    addedChainBlockHashes: [blockA, blockB, blockC],
    removedChainBlockHashes: [],
    chainBlockAcceptedTransactions: [
      {chainBlockHeader: {hash: blockA}, acceptedTransactions: []},
      {chainBlockHeader: {hash: blockB}, acceptedTransactions: [transaction()]},
      {chainBlockHeader: {hash: blockC}, acceptedTransactions: []},
    ],
  });
  assert.equal(await watcher.checkpoint(), anchor);
  const result = await watcher.verify(anchor, txid);
  assert.equal(result.found, true);
  assert.equal(result.removed, false);
  assert.equal(result.confirmations, 1);
  assert.equal(result.acceptingBlockHash, blockB);
  assert.equal(result.transaction.payload, transaction().payload);
  assert.deepEqual(result.transaction.outputs, [
    {amount: '100000000', script_public_key_address: 'kaspatest:merchant'},
    {amount: '900000000', script_public_key_address: 'kaspatest:buyer'},
  ]);
});

test('rpc watcher reports a removed accepting block as a reorg', async () => {
  const watcher = watcherFor({
    addedChainBlockHashes: [blockA, blockB],
    removedChainBlockHashes: [blockA],
    chainBlockAcceptedTransactions: [
      {chainBlockHeader: {hash: blockA}, acceptedTransactions: [transaction()]},
      {chainBlockHeader: {hash: blockB}, acceptedTransactions: []},
    ],
  });
  const result = await watcher.verify(anchor, txid);
  assert.equal(result.found, true);
  assert.equal(result.removed, true);
  assert.equal(result.confirmations, 0);
  assert.equal(result.transaction.is_accepted, false);
});

test('rpc watcher reports a transaction that is not yet accepted', async () => {
  const watcher = watcherFor({
    addedChainBlockHashes: [blockA],
    removedChainBlockHashes: [],
    chainBlockAcceptedTransactions: [{chainBlockHeader: {hash: blockA}, acceptedTransactions: []}],
  });
  assert.deepEqual(await watcher.verify(anchor, txid), {
    found: false, removed: false, confirmations: 0, acceptingBlockHash: null, transaction: null,
  });
});

test('rpc watcher rejects malformed chain data and bad anchors', async () => {
  const watcher = watcherFor({
    addedChainBlockHashes: ['not-a-hash'],
    removedChainBlockHashes: [],
    chainBlockAcceptedTransactions: [],
  });
  await assert.rejects(() => watcher.verify(anchor, txid), /INVALID_CHAIN_RESPONSE/);
  await assert.rejects(() => watcher.verify('bad', txid), /INVALID_WATCH_REQUEST/);
});
