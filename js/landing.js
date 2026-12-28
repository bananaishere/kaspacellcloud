// Public landing page at "/" with the original animated hero art and the new product story.
import {t} from './i18n.js';
import {icon} from './ui.js';
import {PER_PUBLICATION_SOMPI, MONTHLY_SOMPI, MONTHLY_DAYS, formatKasFixed} from './pricing.js';

export function mountLanding(root) {
  const per = formatKasFixed(PER_PUBLICATION_SOMPI, 2);
  const monthly = formatKasFixed(MONTHLY_SOMPI, 2);
  root.innerHTML = `<div class="cells-page landing-page">
    <section class="hero">
      <div class="hero-copy">
        <div class="eyebrow"><span class="network-dot"></span><span>${t('landingEyebrow')}</span></div>
        <h1>${t('landingTitle')}</h1>
        <p class="hero-description">${t('landingDescription')}</p>
        <p class="hero-promise">${t('landingPromise')}</p>
        <div class="hero-buttons">
          <a class="primary" href="/criar" data-link><span>${t('landingStart')}</span>${icon('arrow')}</a>
          <a class="secondary" href="/abrir" data-link>${t('landingOpenBtn')}</a>
          <a class="secondary" href="/como-funciona" data-link>${t('landingHowBtn')}</a>
        </div>
        <div class="hero-facts"><span>${t('landingFact1')}</span><span>${t('landingFact2')}</span><span>${t('landingFact3')}</span></div>
      </div>
      <div class="hero-art" aria-hidden="true">
        <div class="art-head"><span>KASPACELL / CELL VIEW</span><span class="live-label">TESTNET-10</span></div>
        <div class="art-grid">
          <div class="art-card art-main">
            <span>${t('landingVerified')}</span>
            <div class="art-orbit">
              <div class="orbit o1"></div>
              <div class="orbit o2"></div>
              <div class="central-cube"><img src="/brand/kaspa-official.png" alt=""></div>
              <i></i><i></i><i></i><i></i>
            </div>
            <div class="art-bottom"><span>${t('landingCellBottom')}</span><b>${t('landingCellSize')}</b></div>
          </div>
          <div class="art-card art-teal"><span>${t('landingIntegrity')}</span><strong>SHA<br>256</strong><span>${t('landingByDesign')}</span></div>
          <div class="art-card art-small"><span>${t('landingReconstruction')}</span><div class="mini-bars"><i></i><i></i><i></i><i></i><i></i><i></i></div><span>${t('landingPilotTested')}</span></div>
          <div class="art-card art-wide"><div><span>${t('landingOneLink')}</span><strong>${t('landingOneLinkTitle')}</strong></div><div class="geometry">→</div></div>
        </div>
      </div>
    </section>

    <div class="section-heading">
      <div><div class="eyebrow">${t('landingSectionTag')}</div><h2>${t('landingSectionTitle')}</h2></div>
      <p>${t('landingSectionIntro')}</p>
    </div>
    <div class="feature-grid">
      <article class="feature"><span class="feature-number">01 /</span>${icon('icon-edit')}<h3>${t('landingFeature1Title')}</h3><p>${t('landingFeature1Body')}</p></article>
      <article class="feature"><span class="feature-number">02 /</span>${icon('icon-album')}<h3>${t('landingFeature2Title')}</h3><p>${t('landingFeature2Body')}</p></article>
      <article class="feature"><span class="feature-number">03 /</span>${icon('vault-icon')}<h3>${t('landingFeature3Title')}</h3><p>${t('landingFeature3Body')}</p></article>
    </div>

    <section class="landing-pricing" aria-labelledby="landing-pricing-title">
      <div class="section-heading">
        <div><div class="eyebrow">${t('landingPricingTag')}</div><h2 id="landing-pricing-title">${t('landingPricingTitle')}</h2></div>
        <p>${t('landingPricingIntro')}</p>
      </div>
      <div class="pricing-grid">
        <article class="surface pricing-card">
          <span class="pricing-tag">${t('landingPricingPerTag')}</span>
          <div class="pricing-amount"><b>${per}</b><span>KAS</span></div>
          <p>${t('landingPricingPerBody', {fee: per})}</p>
        </article>
        <article class="surface pricing-card pricing-featured">
          <div class="pricing-head"><span class="pricing-tag">${t('landingPricingMonthlyTag')}</span><span class="plan-promo">${t('planPromoBadge')}</span></div>
          <div class="pricing-amount"><b>${monthly}</b><span>KAS / ${t('landingPricingMonth')}</span></div>
          <p>${t('landingPricingMonthlyBody', {days: MONTHLY_DAYS})}</p>
        </article>
      </div>
      <p class="tiny landing-pricing-note">${t('landingPricingNote')}</p>
    </section>

    <section class="surface landing-cta">
      <div>
        <span class="eyebrow">KASPA CELLCLOUD / TESTNET-10</span>
        <h2>${t('landingCtaTitle')}</h2>
        <p>${t('landingCtaBody')}</p>
      </div>
      <div class="btn-row">
        <a class="primary" href="/criar" data-link>${icon('icon-plus')} ${t('landingStart')}</a>
        <a class="secondary" href="/abrir" data-link>${t('landingCtaExamples')}</a>
      </div>
    </section>

    <div class="honest-banner">
      <span class="status-badge">PILOT / TESTNET-10</span>
      <div><h3>${t('landingHonestTitle')}</h3><p>${t('landingHonestBody')}</p></div>
      <a class="text-button" href="/como-funciona" data-link>${t('landingHowBtn')} →</a>
    </div>
  </div>`;
}
