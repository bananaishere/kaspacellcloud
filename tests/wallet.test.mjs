import test from 'node:test';
import assert from 'node:assert/strict';
import {signCellPlan} from '../js/wallet.js';

const plan = {unsignedJson: JSON.stringify({inputs: [{}], payload: ''}), signInputs: [{index: 0, sighashType: 1}]};

test('wallet signature request times out instead of spinning forever and keeps a safety lock on late answers', async () => {
  let calls = 0;
  const provider = {signPskt: () => { calls++; return new Promise(() => {}); }};
  const wallet = {id: 'kasware', name: 'KasWare', provider};
  await assert.rejects(signCellPlan(wallet, plan, {timeoutMs: 25}), (e) => e.code === 'WALLET_TIMEOUT' && /KasWare/.test(e.message) && e.source === 'wallet');
  assert.equal(calls, 1);
  // While the timed-out provider request is still pending, never start another one on the same provider.
  await assert.rejects(signCellPlan(wallet, plan, {timeoutMs: 25}), (e) => e.code === 'SIGNATURE_IN_PROGRESS');
  assert.equal(calls, 1);
});

test('a rejected signature clears the lock so the user can retry; a resolved signature is returned', async () => {
  let calls = 0;
  const goodSigned = JSON.stringify({inputs: [{signatureScript: '41' + '00'.repeat(64) + '01'}], payload: ''});
  const provider = {
    signPskt: async () => {
      calls++;
      if (calls === 1) { const error = Error('User rejected'); error.code = 4001; throw error; }
      return goodSigned;
    },
  };
  const wallet = {id: 'kasware', name: 'KasWare', provider};
  await assert.rejects(signCellPlan(wallet, plan, {timeoutMs: 500}), (e) => e.code === 4001 && e.source === 'wallet');
  const signed = await signCellPlan(wallet, plan, {timeoutMs: 500});
  assert.equal(signed, goodSigned);
  assert.equal(calls, 2);
});

test('Kaspire requests are wrapped with the same timeout and lock', async () => {
  let calls = 0;
  const provider = {request: () => { calls++; return new Promise(() => {}); }};
  const wallet = {id: 'kaspire', name: 'Kaspire', provider};
  await assert.rejects(signCellPlan(wallet, plan, {timeoutMs: 25}), (e) => e.code === 'WALLET_TIMEOUT' && /Kaspire/.test(e.message));
  await assert.rejects(signCellPlan(wallet, plan, {timeoutMs: 25}), (e) => e.code === 'SIGNATURE_IN_PROGRESS');
  assert.equal(calls, 1);
});
