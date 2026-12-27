// Shared publish engine: builds one transaction per step, asks the wallet to sign, submits to Kaspa,
// waits for acceptance, and finally registers metadata + signed transactions in the catalog/archive.
import * as cell from './cell.js';
import {signCellPlan} from './wallet.js';
import {catalog} from './api.js';

export async function publishSteps(ctx, steps, meta, onStep = () => {}) {
  const wallet = ctx.state.wallet;
  if (!wallet) throw new cell.CellError('NO_WALLET', 'Liga primeiro a carteira.');
  const sdk = await ctx.getSdk();
  const rpc = await ctx.ensureRpc();
  let snapshot = await ctx.refreshSnapshot();
  const results = [];
  const txs = [];
  let currentStep = null;
  const startedAt = Date.now();
  try {
    for (const step of steps) {
      currentStep = step;
      onStep(step.id, 'sign', {});
      const payload = await step.payload(results.map((item) => item.txid));
      const plan = cell.buildCellPlan({sdk, address: wallet.address, snapshot, payloadBytes: payload});
      let signedJson;
      try {
        signedJson = await signCellPlan(wallet, plan);
      } catch (error) {
        onStep(step.id, 'error', {error});
        throw error;
      }
      onStep(step.id, 'submit', {txid: plan.transactionId});
      try {
        await cell.submitSignedPlan(sdk, rpc, plan, signedJson);
      } catch (error) {
        onStep(step.id, 'error', {error});
        throw error;
      }
      onStep(step.id, 'accept', {txid: plan.transactionId});
      try {
        await cell.waitAccepted(plan.transactionId);
      } catch (error) {
        onStep(step.id, 'error', {error});
        throw error;
      }
      onStep(step.id, 'done', {txid: plan.transactionId, feeSompi: plan.feeSompi});
      results.push({txid: plan.transactionId, feeSompi: plan.feeSompi, mass: plan.mass});
      txs.push({txid: plan.transactionId, json: signedJson});
      snapshot = await cell.waitForChange(sdk, rpc, wallet.address, plan.transactionId);
      ctx.state.snapshot = snapshot;
    }
  } catch (error) {
    if (currentStep) onStep(currentStep.id, 'error', {error});
    throw error;
  }

  const totalFeeSompi = results.reduce((sum, item) => sum + BigInt(item.feeSompi), 0n).toString();
  const rootTxid = results[results.length - 1].txid;
  const createdAt = Date.now();
  let registered = false;
  let registerError = null;
  try {
    await catalog.register({
      owner: wallet.address,
      kind: meta.kind,
      title: meta.kind === 'vault' ? '' : String(meta.title || '').slice(0, 160),
      mime: meta.kind === 'vault' ? 'application/x-kaspacell-vault' : String(meta.mime || 'application/octet-stream').slice(0, 120),
      size: Math.max(0, Number(meta.size) || 0),
      cells: steps.length,
      feeSompi: totalFeeSompi,
      rootTxid,
      createdAt,
      txs,
    });
    registered = true;
  } catch (error) {
    registerError = error.message || String(error);
  }

  return {
    rootTxid, txs, results, totalFeeSompi, totalMs: Date.now() - startedAt, registered, registerError,
    owner: wallet.address, kind: meta.kind, title: meta.title || '', mime: meta.mime || '', size: meta.size || 0, cells: steps.length, createdAt,
  };
}
