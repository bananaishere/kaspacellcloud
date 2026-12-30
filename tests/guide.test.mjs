import test from 'node:test';
import assert from 'node:assert/strict';
import {GUIDE} from '../js/guide.js';
import {LEGAL} from '../js/legal.js';

test('in-app guide is complete in PT and EN and matches current pricing and features', () => {
  for (const lang of ['pt', 'en']) {
    const doc = GUIDE[lang];
    assert.ok(doc.title.length > 5 && doc.intro.length > 40, `${lang} header`);
    assert.ok(doc.sections.length >= 8, `${lang} sections`);
    assert.ok(doc.faq.length >= 12, `${lang} faq`);
    for (const section of doc.sections) {
      assert.ok(section.id && section.heading, `${lang} section id/heading`);
      assert.ok((section.paragraphs && section.paragraphs.length) || (section.bullets && section.bullets.length), `${lang} ${section.heading}`);
    }
    const text = JSON.stringify(doc);
    for (const needle of ['0,30 KAS', '14,90 KAS', '30 dias', '13 modelos', 'Cofre', 'Explorador', 'Testnet-10', '90 segundos', '5,76 MB', 'PBKDF2-SHA256', 'AES-256-GCM', 'RamalhoDigital']) {
      if (lang === 'pt') assert.ok(text.includes(needle), `pt guide missing ${needle}`);
    }
    for (const needle of ['0.30 KAS', '14.90 KAS', '30 days', '13 templates', 'Vault', 'Explorer', 'Testnet-10', '90-second', '5.76 MB', 'PBKDF2-SHA256', 'AES-256-GCM', 'RamalhoDigital']) {
      if (lang === 'en') assert.ok(text.includes(needle), `en guide missing ${needle}`);
    }
    const ids = doc.sections.map((section) => section.id);
    assert.equal(new Set(ids).size, ids.length, `${lang} unique section ids`);
  }
});

test('legal pages contain updated pricing, vault fees, subscriptions and no draft-review notice', () => {
  for (const lang of ['pt', 'en']) {
    const terms = JSON.stringify(LEGAL.terms[lang]);
    const security = JSON.stringify(LEGAL.security[lang]);
    const privacy = JSON.stringify(LEGAL.privacy[lang]);
    assert.ok(terms.includes(lang === 'pt' ? 'As mesmas regras aplicam-se ao Criar e ao Cofre' : 'The same rules apply to Create and Vault'), `${lang} terms mention Vault fees`);
    assert.ok(terms.includes(lang === 'pt' ? '14,90 KAS' : '14.90 KAS'));
    assert.ok(terms.includes(lang === 'pt' ? 'Retomar publicação' : 'Resume publication'));
    assert.ok(security.includes('90') && security.includes('0,30') === (lang === 'pt'));
    assert.ok(privacy.includes('subscriptions') || privacy.includes('Subscrições') || privacy.includes('subscrições'));
    assert.ok(!JSON.stringify(LEGAL).includes('revisto antes da mainnet'));
    assert.ok(!JSON.stringify(LEGAL).includes('reviewed before mainnet'));
  }
});
