import {t} from './i18n.js';
import {icon} from './ui.js';

export function mountGuide(root) {
  const limits = [t('guideLimit1'), t('guideLimit2'), t('guideLimit3'), t('guideLimit4')];
  const faqs = [['faq1', 'faq1Body'], ['faq2', 'faq2Body'], ['faq3', 'faq3Body'], ['faq4', 'faq4Body'], ['faq5', 'faq5Body'], ['faq6', 'faq6Body'], ['faq7', 'faq7Body']];
  root.innerHTML = `<div class="cells-page">
    <div class="page-intro"><div><span class="eyebrow">${t('guideEyebrow')}</span><h1>${t('guideTitle')}</h1><p>${t('guideIntro')}</p></div></div>
    <div class="guide-grid">
      <article class="guide-card"><div class="step-label"><b>01</b><span>${icon('icon-edit')}</span></div><h3>${t('guide1Title')}</h3><p>${t('guide1Body')}</p></article>
      <article class="guide-card"><div class="step-label"><b>02</b><span>${icon('wallet')}</span></div><h3>${t('guide2Title')}</h3><p>${t('guide2Body')}</p></article>
      <article class="guide-card"><div class="step-label"><b>03</b><span>${icon('icon-shield')}</span></div><h3>${t('guide3Title')}</h3><p>${t('guide3Body')}</p></article>
    </div>
    <div class="guide-two">
      <section class="surface">
        <h3 style="margin:0 0 8px;font-size:15px;font-weight:500">${t('guideCostsTitle')}</h3>
        <p class="small">${t('guideCostsBody')}</p>
        <h3 style="margin:22px 0 10px;font-size:15px;font-weight:500">${t('guideLimitsTitle')}</h3>
        <ul class="guide-list">${limits.map((line) => `<li><span>${line}</span></li>`).join('')}</ul>
      </section>
      <div class="studio-col">
        <section class="surface">
          <h3 style="margin:0 0 8px;font-size:15px;font-weight:500">${t('guideArchiveTitle')}</h3>
          <p class="small">${t('guideArchiveBody')}</p>
        </section>
        <section class="surface">
          <h3 style="margin:0 0 8px;font-size:15px;font-weight:500">${t('guideVaultTitle')}</h3>
          <p class="small">${t('guideVaultBody')}</p>
        </section>
        <section class="surface">
          <h3 style="margin:0 0 8px;font-size:15px;font-weight:500">${t('guideWalletsTitle')}</h3>
          <p class="small">${t('guideWalletsBody')}</p>
        </section>
      </div>
    </div>
    <div style="margin-top:30px">
      <h2 style="font-size:22px;font-weight:500;letter-spacing:-.02em;margin:0 0 14px">${t('guideFaqTitle')}</h2>
      <div class="faq-list">${faqs.map(([q, a]) => `<details><summary>${t(q)}</summary><p>${t(a)}</p></details>`).join('')}</div>
    </div>
    <div class="btn-row" style="margin-top:26px">
      <a class="primary" href="/criar" data-link>${icon('icon-plus')} ${t('cellsEmptyCta')}</a>
      <a class="secondary" href="/cofre" data-link>${icon('vault-icon')} ${t('navVault')}</a>
      <a class="secondary" href="/privacidade" data-link>${t('footerPrivacy')}</a>
      <a class="secondary" href="/seguranca" data-link>${t('footerSecurity')}</a>
      <a class="secondary" href="/termos" data-link>${t('footerTerms')}</a>
    </div>
  </div>`;
  root.onclick = null; root.oninput = null; root.onchange = null; root.onsubmit = null;
}
