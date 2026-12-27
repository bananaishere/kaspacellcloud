// Plan chooser shared by Criar and Cofre: pay 0.70 KAS per publication or activate a prepaid
// 19.90 KAS / 30-day monthly plan bound to the connected wallet.
import {t, getLanguage} from './i18n.js';
import {esc, icon, toast} from './ui.js';
import {PER_PUBLICATION_SOMPI, MONTHLY_SOMPI, MONTHLY_DAYS, formatKasFixed, isSubscriptionActive} from './pricing.js';
import {activateMonthly} from './publish.js';

let selectedPlan = 'per-publication';
let activating = false;

export function getPlanSelection() { return selectedPlan; }
export function planUIKey(ctx) {
  const sub = ctx.state.subscription;
  return `${selectedPlan}|${isSubscriptionActive(sub) ? sub.expiresAt : 0}|${activating ? 'busy' : 'idle'}`;
}

const fixed2 = (sompi) => formatKasFixed(sompi, 2);

export function formatPlanDate(timestamp) {
  try {
    return new Date(Number(timestamp)).toLocaleDateString(getLanguage() === 'en' ? 'en-GB' : 'pt-PT', {day: 'numeric', month: 'short', year: 'numeric'});
  } catch { return ''; }
}

function friendlyPlanError(error) {
  const message = String(error?.message || error || '');
  const lower = message.toLowerCase();
  if (error?.code === 4001 || /cancel|reject|denied|recus|user.*(abort|declin)/.test(lower)) return t('walletErrorCanceled');
  if (error?.code === 'NO_FUNDS') return t('errNoFunds');
  if (error?.code === 'RPC_UNAVAILABLE' || error?.code === 'TIMEOUT') return t('errRpc');
  return message || t('planActivateError');
}

export function planBoxHTML(ctx, {compact = false} = {}) {
  const sub = ctx.state.subscription;
  const active = isSubscriptionActive(sub);
  const per = fixed2(PER_PUBLICATION_SOMPI);
  const monthly = fixed2(MONTHLY_SOMPI);
  const cls = `plan-box${compact ? ' compact' : ''}${active ? ' is-active' : ''}`;
  if (active) {
    return `<div class="${cls}">
      <div class="plan-active-row">
        <span class="plan-check" aria-hidden="true">${icon('icon-check')}</span>
        <div class="plan-active-copy">
          <strong>${t('planActiveTitle')} <span class="plan-badge">${t('planBadgeActive')}</span></strong>
          <span>${t('planActiveUntil', {date: esc(formatPlanDate(sub.expiresAt))})}</span>
        </div>
      </div>
      <p class="tiny">${t('planActiveNote', {address: `<code>${esc(ctx.state.wallet?.address || '')}</code>`})}</p>
      <div class="plan-renew-row">
        <button type="button" class="secondary small-btn" data-activate-monthly ${activating ? 'disabled' : ''}>${activating ? '<span class="spinner"></span> ' + t('planActivating') : icon('wallet') + ' ' + t('planRenewBtn', {days: MONTHLY_DAYS, price: monthly})}</button>
        <span class="tiny">${t('planRenewNote', {days: MONTHLY_DAYS})}</span>
      </div>
    </div>`;
  }
  const monthlySelected = selectedPlan === 'monthly';
  return `<div class="${cls}">
    <div class="plan-head">
      <strong>${t('planChooseTitle')}</strong>
      <span class="plan-promo">${t('planPromoBadge')}</span>
    </div>
    <div class="plan-options" role="group" aria-label="${esc(t('planChooseTitle'))}">
      <button type="button" class="plan-option${monthlySelected ? '' : ' is-selected'}" data-plan-option="per-publication" aria-pressed="${!monthlySelected}">
        <span class="plan-radio" aria-hidden="true"></span>
        <span class="plan-option-main"><strong>${t('planPerPubTitle')}</strong><small>${t('planPerPubDesc', {fee: per})}</small></span>
        <b>${per} KAS</b>
      </button>
      <button type="button" class="plan-option${monthlySelected ? ' is-selected' : ''}" data-plan-option="monthly" aria-pressed="${monthlySelected}">
        <span class="plan-radio" aria-hidden="true"></span>
        <span class="plan-option-main"><strong>${t('planMonthlyTitle')}</strong><small>${t('planMonthlyDesc', {days: MONTHLY_DAYS})}</small></span>
        <b>${monthly} KAS</b>
      </button>
    </div>
    ${monthlySelected ? `<div class="plan-activate">
      <p class="tiny">${t('planMonthlyNote', {price: monthly, days: MONTHLY_DAYS, fee: per})}</p>
      ${ctx.state.wallet ? '' : `<p class="tiny plan-wallet-note">${t('planWalletNeeded')}</p>`}
      <button type="button" class="primary small-btn" data-activate-monthly ${activating ? 'disabled' : ''}>${activating ? '<span class="spinner"></span> ' + t('planActivating') : icon('wallet') + ' ' + t('planActivateBtn', {price: monthly})}</button>
    </div>` : `<p class="tiny">${t('planPerPubNote', {fee: per})}</p>`}
  </div>`;
}

// Handles clicks on plan options/activation buttons. `rerender` redraws the page or compose panel.
export async function handlePlanClick(button, root, ctx, rerender) {
  if (!button) return false;
  if (button.dataset.planOption) {
    selectedPlan = button.dataset.planOption === 'monthly' ? 'monthly' : 'per-publication';
    rerender();
    return true;
  }
  if (button.dataset.activateMonthly !== undefined) {
    if (activating) return true;
    if (!ctx.state.wallet) { ctx.openWalletDialog(); return true; }
    activating = true;
    rerender();
    try {
      const result = await activateMonthly(ctx);
      activating = false;
      toast(t('planActivatedToast', {date: formatPlanDate(result.subscription.expiresAt)}), {duration: 5200});
      rerender();
      Promise.resolve(ctx.refreshBalance?.()).catch(() => {});
    } catch (error) {
      activating = false;
      rerender();
      toast(friendlyPlanError(error), {duration: 5200});
    }
    return true;
  }
  return false;
}
