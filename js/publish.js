// Shared publish engine: builds one transaction per step, asks the wallet to sign, submits to Kaspa,
// waits for acceptance, and finally registers metadata + signed transactions in the catalog/archive.
// Pricing: without an active monthly plan, the FIRST transaction of a publication carries one extra
// output of 0.70 KAS to the KaspaCell treasury; the remaining transactions pay only the network fee.
import * as cell from './cell.js';
import {signCellPlan} from './wallet.js';
import {catalog} from './api.js';
import {
  PER_PUBLICATION_SOMPI, MONTHLY_SOMPI, MONTHLY_DAYS, TREASURY_ADDRESS,
  encodeSubscriptionPayload, isSubscriptionActive,
} from './pricing.js';

export function appFeeFor(ctx) {
  return isSubscriptionActive(ctx.state.subscription) ? 0n : PER_PUBLICATION_SOMPI;
}

function randomNonce() {
  const bytes = new Uint8Array(8);
  if (globalThis.crypto?.getRandomValues) crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

export async function publishSteps(ctx, steps, meta, onStep = () => {}, {resume = null} = {}) {
  const wallet = ctx.state.wallet;
  if (!wallet) throw new cell.CellError('NO_WALLET', 'Liga primeiro a carteira.');
  const sdk = await ctx.getSdk();
  const rpc = await ctx.ensureRpc();
  let snapshot = await ctx.refreshSnapshot();
  // Resume support: transactions already accepted for this exact publication are reused (by index)
  // and never charged the KaspaCell fee twice, even if the monthly plan changed in between.
  const prior = Array.isArray(resume?.results) ? resume.results.slice(0, steps.length) : [];
  const results = prior.map((item) => ({...item}));
  const txs = Array.isArray(resume?.txs) ? resume.txs.slice(0, results.length).map((item) => ({...item})) : [];
  const appFeeAlreadyPaid = Boolean(resume?.appFeeAlreadyPaid) || results.some((item) => BigInt(item.appFeeSompi || 0) > 0n);
  const appFeeSompi = appFeeFor(ctx);
  let currentStep = null;
  const startedAt = Date.now();
  for (let index = 0; index < results.length; index++) {
    onStep(steps[index].id, 'done', {txid: results[index].txid, feeSompi: results[index].feeSompi, appFeeSompi: results[index].appFeeSompi || '0'});
  }
  try {
    for (let index = results.length; index < steps.length; index++) {
      const step = steps[index];
      currentStep = step;
      onStep(step.id, 'sign', {});
      const payload = await step.payload(results.map((item) => item.txid));
      const stepAppFee = index === 0 && !appFeeAlreadyPaid ? appFeeSompi : 0n;
      const plan = cell.buildCellPlan({
        sdk, address: wallet.address, snapshot, payloadBytes: payload,
        ...(stepAppFee > 0n ? {appFeeSompi: stepAppFee, feeAddress: TREASURY_ADDRESS} : {}),
      });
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
      onStep(step.id, 'done', {txid: plan.transactionId, feeSompi: plan.feeSompi, appFeeSompi: plan.appFeeSompi || '0'});
      results.push({txid: plan.transactionId, feeSompi: plan.feeSompi, appFeeSompi: plan.appFeeSompi || '0', mass: plan.mass});
      txs.push({txid: plan.transactionId, json: signedJson});
      snapshot = await cell.waitForChange(sdk, rpc, wallet.address, plan.transactionId);
      ctx.state.snapshot = snapshot;
    }
  } catch (error) {
    if (currentStep) onStep(currentStep.id, 'error', {error});
    if (error && typeof error === 'object') {
      error.partial = {results: results.map((item) => ({...item})), txs: txs.map((item) => ({...item})), appFeeAlreadyPaid: appFeeAlreadyPaid || results.some((item) => BigInt(item.appFeeSompi || 0) > 0n)};
    }
    throw error;
  }

  const networkFeeSompi = results.reduce((sum, item) => sum + BigInt(item.feeSompi), 0n).toString();
  const appFeePaidSompi = results.reduce((sum, item) => sum + BigInt(item.appFeeSompi), 0n).toString();
  const totalFeeSompi = (BigInt(networkFeeSompi) + BigInt(appFeePaidSompi)).toString();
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
    rootTxid, txs, results, networkFeeSompi, appFeeSompi: appFeePaidSompi, totalFeeSompi, totalMs: Date.now() - startedAt,
    registered, registerError, owner: wallet.address, kind: meta.kind, title: meta.title || '', mime: meta.mime || '', size: meta.size || 0, cells: steps.length, createdAt,
  };
}

// Pays 19.90 KAS (promo) to the treasury in one transaction carrying a payload bound to the wallet,
// then asks the catalog to verify and activate 30 days on that wallet address.
export async function activateMonthly(ctx) {
  const wallet = ctx.state.wallet;
  if (!wallet) throw new cell.CellError('NO_WALLET', 'Liga primeiro a carteira.');
  const sdk = await ctx.getSdk();
  const rpc = await ctx.ensureRpc();
  const snapshot = await ctx.refreshSnapshot();
  const payload = encodeSubscriptionPayload({owner: wallet.address, days: MONTHLY_DAYS, priceSompi: MONTHLY_SOMPI.toString(), nonce: randomNonce()});
  const plan = cell.buildCellPlan({
    sdk, address: wallet.address, snapshot, payloadBytes: payload,
    appFeeSompi: MONTHLY_SOMPI, feeAddress: TREASURY_ADDRESS,
  });
  const signedJson = await signCellPlan(wallet, plan);
  await cell.submitSignedPlan(sdk, rpc, plan, signedJson);
  await cell.waitAccepted(plan.transactionId);
  try { ctx.state.snapshot = await cell.waitForChange(sdk, rpc, wallet.address, plan.transactionId); } catch {}
  let subscription = null;
  let lastError = null;
  for (let attempt = 0; attempt < 6; attempt++) {
    try {
      subscription = await catalog.activateSubscription({owner: wallet.address, txid: plan.transactionId});
      break;
    } catch (error) {
      lastError = error;
      if (!['NOT_INDEXED', 'NOT_ACCEPTED', 'API_UNAVAILABLE'].includes(error?.code)) break;
      await new Promise((resolve) => setTimeout(resolve, 1500));
    }
  }
  if (!subscription) throw lastError || new cell.CellError('SUBSCRIPTION_FAILED', 'Não foi possível ativar o plano mensal.');
  ctx.state.subscription = subscription;
  return {
    subscription, txid: plan.transactionId,
    networkFeeSompi: plan.feeSompi, appFeeSompi: plan.appFeeSompi || '0',
    totalFeeSompi: (BigInt(plan.feeSompi) + BigInt(plan.appFeeSompi || '0')).toString(), paidSompi: MONTHLY_SOMPI.toString(),
  };
}
