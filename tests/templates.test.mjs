import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {TEMPLATES, renderTemplate, PALETTES, LOOKS, safeUrl, initials, FREE_HTML_DEFAULT, tokensFor} from '../js/templates.js';

globalThis.qrcode = createRequire(import.meta.url)('../public/vendor/qrcode.cjs');

test('every template renders a self-contained page under the 48 KB cell limit', () => {
  for (const template of TEMPLATES) {
    const html = renderTemplate(template.id, template.defaults);
    const bytes = new TextEncoder().encode(html).length;
    assert.ok(html.startsWith('<!doctype html>'), template.id + ' doctype');
    assert.ok(bytes < 48000, `${template.id} is ${bytes} bytes`);
    assert.ok(!/undefined|NaN/.test(html.replace(/<script[\s\S]*?<\/script>/g, '')), template.id + ' has no undefined/NaN');
    assert.ok(/<title>[^<]+<\/title>/.test(html), template.id + ' title');
    assert.ok(html.includes('</html>'), template.id + ' closes html');
  }
  assert.equal(renderTemplate('free', {html: FREE_HTML_DEFAULT}), FREE_HTML_DEFAULT);
});

test('templates escape user text and sanitize links', () => {
  const html = renderTemplate('card', {name: '<script>alert(1)</script>', role: '"><img src=x onerror=alert(1)>', bio: '<b>x</b>', website: 'javascript:alert(1)', phone: '<svg onload=alert(1)>', email: 'a@b.c', showQr: ''});
  assert.ok(!html.includes('<script>alert(1)</script>'));
  assert.ok(html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
  assert.ok(!html.includes('href="javascript:'));
  assert.ok(!html.includes('href="<svg'));
  assert.ok(!html.includes('<img src=x'));
  const links = renderTemplate('links', {name: 'X', links: [{label: 'ok', url: 'https://exemplo.pt'}, {label: 'bad', url: 'javascript:alert(1)'}, {label: 'correio', url: 'ana@exemplo.pt'}]});
  assert.ok(links.includes('href="https://exemplo.pt"'));
  assert.ok(!links.includes('javascript:alert'));
  assert.ok(links.includes('href="mailto:ana@exemplo.pt"'));
  const card = renderTemplate('card', {name: 'Ana', website: 'https://exemplo.pt', showQr: '1'});
  assert.ok(card.includes('data:image/gif;base64,'));
  assert.ok(!renderTemplate('card', {name: 'Ana', website: 'https://exemplo.pt', showQr: ''}).includes('data:image/gif'));
});

test('palette and look change the generated tokens', () => {
  const tealCream = tokensFor({palette: 'teal', look: 'cream'});
  const coralDark = tokensFor({palette: 'coral', look: 'dark'});
  assert.equal(tealCream.accent, PALETTES.find((p) => p.id === 'teal').accent);
  assert.equal(coralDark.look.dark, true);
  assert.equal(coralDark.accent, PALETTES.find((p) => p.id === 'coral').dark);
  const lightHtml = renderTemplate('note', {title: 'A', text: 'B', palette: 'blue', look: 'light'});
  const darkHtml = renderTemplate('note', {title: 'A', text: 'B', palette: 'blue', look: 'dark'});
  assert.notEqual(lightHtml, darkHtml);
  assert.ok(darkHtml.includes('color-scheme:dark'));
  assert.ok(lightHtml.includes('color-scheme:light'));
});

test('menu items drive the interactive list; event page keeps its date and countdown', () => {
  const menu = renderTemplate('menu', {name: 'Café', items: [{name: 'Chá', desc: 'verde', price: '1,5'}], palette: 'gold', look: 'cream'});
  assert.ok(menu.includes('data-price="1.5"'));
  assert.ok(menu.includes('Chá'));
  assert.ok(menu.includes('data-name="Chá"'));
  assert.ok(menu.includes('id="confirm"'));
  const event = renderTemplate('event', {title: 'Festa', date: '2027-05-20', time: '20:00', venue: 'Casa', mapUrl: 'https://maps.example', rsvpUrl: 'eu@exemplo.pt'});
  assert.ok(event.includes('MAI'));
  assert.ok(event.includes('https://maps.example'));
  assert.ok(event.includes('mailto:eu@exemplo.pt'));
  assert.ok(event.includes('id="count"'));
});

test('safeUrl and initials helpers', () => {
  assert.equal(safeUrl('exemplo.pt'), 'https://exemplo.pt');
  assert.equal(safeUrl('https://exemplo.pt/x'), 'https://exemplo.pt/x');
  assert.equal(safeUrl('ana@exemplo.pt'), 'mailto:ana@exemplo.pt');
  assert.equal(safeUrl('+351 912 345 678'), 'tel:+351912345678');
  assert.equal(safeUrl('javascript:alert(1)'), '');
  assert.equal(safeUrl('data:text/html,hi'), '');
  assert.equal(initials('Ana Maria Silva'), 'AS');
  assert.equal(initials('Café'), 'C');
  assert.equal(LOOKS.length, 3);
});
