import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {TEMPLATES, renderTemplate, PALETTES, LOOKS, safeUrl, initials, tokensFor} from '../js/templates.js';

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
  assert.ok(TEMPLATES.length >= 13, 'expected the expanded template library');
  assert.ok(!TEMPLATES.some((template) => template.id === 'free'), 'free HTML template is gone');
  assert.ok(TEMPLATES.some((template) => template.id === 'simple'), 'simple page template exists');
});

test('simple page renders title, message, optional image and QR without exposing code', () => {
  const html = renderTemplate('simple', {title: 'Olá <mundo>', message: 'Primeira linha\ncom quebra\n\nSegunda linha', qrText: 'https://kaspacell.cloud', imageDataUrl: 'data:image/png;base64,AAAA'});
  assert.ok(html.includes('Olá &lt;mundo&gt;'));
  assert.ok(html.includes('Primeira linha<br>com quebra'));
  assert.ok(html.includes('Segunda linha'));
  assert.ok(html.includes('data:image/png;base64,AAAA'));
  assert.ok(html.includes('data:image/gif;base64,'));
  assert.ok(!html.includes('data:text/html'));
  const unsafe = renderTemplate('simple', {title: 'X', message: 'Y', imageDataUrl: 'javascript:alert(1)'});
  assert.ok(!unsafe.includes('javascript:alert(1)'));
  assert.ok(!renderTemplate('simple', {title: 'X', message: 'Y', imageDataUrl: ''}).includes('class="photo"'));
});

test('new template library covers product, resume, FAQ, checklist, recipe and portfolio', () => {
  const product = renderTemplate('product', {name: 'Caderno', price: '12', currency: 'KAS', features: 'A5\nCapa dura', ctaLabel: 'Comprar', ctaUrl: 'javascript:alert(1)'});
  assert.ok(product.includes('Caderno') && product.includes('KAS') && product.includes('Capa dura'));
  assert.ok(!product.includes('javascript:alert(1)'));
  const resume = renderTemplate('resume', {name: 'Ana Silva', role: 'Designer', experience: '2022 · Estúdio\n2020 · Oficina', skills: 'Design, Produto'});
  assert.ok(resume.includes('Experiência') && resume.includes('Estúdio') && resume.includes('Produto'));
  const faq = renderTemplate('faq', {title: 'Dúvidas', items: [{q: 'Pergunta?', a: 'Resposta.'}]});
  assert.ok(faq.includes('<details') && faq.includes('Pergunta?'));
  const checklist = renderTemplate('checklist', {title: 'Lista', items: [{text: 'Primeiro'}, {text: '<script>x</script>'}]});
  assert.ok(checklist.includes('type="checkbox"') && checklist.includes('&lt;script&gt;') && !checklist.includes('<script>x</script>'));
  const recipe = renderTemplate('recipe', {title: 'Bolo', ingredients: 'Farinha\nOvos', steps: 'Misturar\nAssar'});
  assert.ok(recipe.includes('Ingredientes') && recipe.includes('Farinha') && recipe.includes('Assar'));
  const portfolio = renderTemplate('portfolio', {name: 'Ana', projects: [{title: 'Projeto', desc: 'Descrição', url: 'https://exemplo.pt'}]});
  assert.ok(portfolio.includes('Projeto') && portfolio.includes('href="https://exemplo.pt"'));
});

test('backgrounds can be applied to the page, the card, or both', () => {
  const photo = 'data:image/jpeg;base64,AAAA';
  const pageOnly = renderTemplate('note', {title: 'A', text: 'B', texture: 'dots'});
  assert.ok(pageOnly.includes('body{background-color:var(--bg);background-image:radial-gradient'));
  assert.ok(!pageOnly.includes('.card{background-color:var(--card);background-image:radial-gradient'));
  const cardOnly = renderTemplate('note', {title: 'A', text: 'B', texture: 'dots', textureTarget: 'card'});
  assert.ok(cardOnly.includes('.card{background-color:var(--card);background-image:radial-gradient'));
  assert.ok(!cardOnly.includes('body{background-color:var(--bg);background-image:radial-gradient'));
  const both = renderTemplate('note', {title: 'A', text: 'B', texture: 'lines', textureTarget: 'both'});
  assert.ok(both.includes('body{background-color:var(--bg);background-image:repeating-linear-gradient'));
  assert.ok(both.includes('.card{background-color:var(--card);background-image:repeating-linear-gradient'));
  const vintageCard = renderTemplate('note', {title: 'A', text: 'B', look: 'vintage', textureTarget: 'card'});
  assert.ok(vintageCard.includes('.card{background-color:var(--card);background-image:radial-gradient'));
  assert.ok(!vintageCard.includes('body{background-color:var(--bg);background-image:radial-gradient'));
  for (const id of ['card', 'resume', 'portfolio']) {
    const html = renderTemplate(id, {name: 'Ana Silva', photoDataUrl: photo});
    assert.ok(html.includes(`<div class="avatar"><img src="${photo}" alt=""></div>`), id + ' avatar photo');
    assert.ok(!renderTemplate(id, {name: 'Ana Silva', photoDataUrl: 'javascript:alert(1)'}).includes('<img src="javascript:'));
    assert.ok(renderTemplate(id, {name: 'Ana Silva', photoDataUrl: ''}).includes('AS'));
  }
});

test('styles add fonts, textures, paper look and custom accent', () => {
  const vintage = renderTemplate('note', {title: 'A', text: 'B', look: 'vintage', type: 'classic'});
  assert.ok(vintage.includes('--bg:#e8dcc0'));
  assert.ok(vintage.includes('Palatino'));
  assert.ok(vintage.includes('repeating-linear-gradient'));
  const lines = renderTemplate('note', {title: 'A', text: 'B', texture: 'lines', shape: 'square', customAccent: '#123456'});
  assert.ok(lines.includes('repeating-linear-gradient') && lines.includes('border-radius:5px!important'));
  assert.ok(lines.includes('--accent:#123456'));
  const darkCustom = tokensFor({look: 'dark', customAccent: '#102030'});
  assert.notEqual(darkCustom.accent, '#102030', 'dark look lightens very dark custom accents for contrast');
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
  assert.equal(LOOKS.length, 4);
  assert.ok(LOOKS.some((look) => look.id === 'vintage'));
});
