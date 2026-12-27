import test from 'node:test';
import assert from 'node:assert/strict';
import {LEGAL} from '../js/legal.js';

test('privacy, security and terms are complete in PT and EN', () => {
  for (const kind of ['privacy', 'security', 'terms']) {
    for (const lang of ['pt', 'en']) {
      const doc = LEGAL[kind]?.[lang];
      assert.ok(doc, `${kind}/${lang} missing`);
      assert.ok(doc.title.length > 3 && doc.intro.length > 30, `${kind}/${lang} header`);
      assert.ok(doc.sections.length >= 5, `${kind}/${lang} sections`);
      for (const section of doc.sections) assert.ok(section.heading && ((section.paragraphs && section.paragraphs.length) || (section.bullets && section.bullets.length)), `${kind}/${lang} ${section.heading}`);
    }
  }
});
