// Page templates for the cell editor. Each render returns a complete, self-contained HTML page
// (inline CSS/JS, system fonts, inline-SVG QR) under 48 KB.
import { qrDataUrl } from './qr.js';

export const PALETTES = [
  {id: 'teal', nameKey: 'paletteTeal', accent: '#2f6f5f', dark: '#6fc7ba', soft: '#e3f1ec', softDark: 'rgba(111,199,186,.14)'},
  {id: 'blue', nameKey: 'paletteBlue', accent: '#2f5fa8', dark: '#8fb4f2', soft: '#e4ecf9', softDark: 'rgba(143,180,242,.14)'},
  {id: 'coral', nameKey: 'paletteCoral', accent: '#b9553c', dark: '#f0a08a', soft: '#fbeae3', softDark: 'rgba(240,160,138,.14)'},
  {id: 'gold', nameKey: 'paletteGold', accent: '#8f6a12', dark: '#e3c06a', soft: '#f7eed7', softDark: 'rgba(227,192,106,.14)'},
  {id: 'violet', nameKey: 'paletteViolet', accent: '#5a4a9c', dark: '#b8a9f5', soft: '#ece8f8', softDark: 'rgba(184,169,245,.14)'},
  {id: 'ink', nameKey: 'paletteInk', accent: '#1f2a2a', dark: '#a8c7c1', soft: '#e7ecea', softDark: 'rgba(168,199,193,.14)'},
];

export const LOOKS = [
  {id: 'cream', nameKey: 'lookCream', bg: '#f6f1e7', card: '#fffdf8', ink: '#1d2420', muted: '#5d6a62', line: '#e6dccb', dark: false},
  {id: 'light', nameKey: 'lookLight', bg: '#f1f5f4', card: '#ffffff', ink: '#17211f', muted: '#5b6b66', line: '#e0e8e5', dark: false},
  {id: 'dark', nameKey: 'lookDark', bg: '#0f1715', card: '#17211e', ink: '#edf3ef', muted: '#9db1a9', line: '#2a3a34', dark: true},
];

export function tokensFor(values) {
  const palette = PALETTES.find((p) => p.id === values.palette) || PALETTES[0];
  const look = LOOKS.find((l) => l.id === values.look) || LOOKS[0];
  return {
    palette, look,
    accent: look.dark ? palette.dark : palette.accent,
    accentInk: look.dark ? '#0e1a17' : '#ffffff',
    soft: look.dark ? palette.softDark : palette.soft,
    bg: look.bg, card: look.card, ink: look.ink, muted: look.muted, line: look.line, scheme: look.dark ? 'dark' : 'light',
  };
}

function h(value) {
  return String(value ?? '').replace(/[&<>"']/g, (c) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
}

function clean(value, max = 300) { return String(value ?? '').trim().slice(0, max); }

export function safeUrl(value, {mail = true, tel = true} = {}) {
  const raw = String(value ?? '').trim();
  if (!raw) return '';
  if (/^(https?:\/\/|mailto:|tel:)/i.test(raw)) return raw;
  if (/^[\w-]+(\.[\w-]+)+([/?#].*)?$/i.test(raw)) return 'https://' + raw;
  if (mail && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(raw)) return 'mailto:' + raw;
  if (tel && /^\+?[\d\s()-]{6,}$/.test(raw)) return 'tel:' + raw.replace(/[^\d+]/g, '');
  return '';
}

export function initials(name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '·';
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
}

function todayLabel() {
  try { return new Date().toLocaleDateString('pt-PT', {day: 'numeric', month: 'short', year: 'numeric'}); } catch { return ''; }
}

function parsePrice(value) {
  const number = parseFloat(String(value ?? '').replace(',', '.').replace(/[^\d.]/g, ''));
  return Number.isFinite(number) && number > 0 ? number : 0;
}

function priceLabel(value) {
  const raw = String(value ?? '').trim();
  return raw || '—';
}

function shell({title, values, css, body, script = ''}) {
  const x = tokensFor(values);
  return `<!doctype html>
<html lang="pt">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${h(title)}</title>
<style>
:root{color-scheme:${x.scheme};--bg:${x.bg};--card:${x.card};--ink:${x.ink};--muted:${x.muted};--line:${x.line};--accent:${x.accent};--accent-ink:${x.accentInk};--soft:${x.soft}}
*{box-sizing:border-box}
html,body{margin:0;min-height:100%}
body{font-family:ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;background:var(--bg);color:var(--ink);line-height:1.5;display:grid;place-items:center;padding:20px;min-height:100vh}
${css}
</style>
</head>
<body>
${body}
${script ? `<script>\n${script}\n</script>` : ''}
</body>
</html>
`;
}

const ICON = {
  phone: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h4l2 5-3 2a12 12 0 0 0 5 5l2-3 5 2v4a2 2 0 0 1-2 2A17 17 0 0 1 4 5a2 2 0 0 1 2-2Z"/></svg>',
  mail: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>',
  globe: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/></svg>',
  calendar: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M8 3v4M16 3v4M3 10h18"/></svg>',
  clock: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
  pin: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s7-5.5 7-11a7 7 0 0 0-14 0c0 5.5 7 11 7 11Z"/><circle cx="12" cy="10" r="2.5"/></svg>',
};

// ---------------------------------------------------------------------------
// 1. Contact card
// ---------------------------------------------------------------------------
function renderCard(v) {
  const name = clean(v.name, 60) || 'O teu nome';
  const role = clean(v.role, 70);
  const bio = clean(v.bio, 220);
  const phone = clean(v.phone, 40);
  const email = clean(v.email, 90);
  const website = clean(v.website, 200);
  const showQr = String(v.showQr ?? '1') !== '' && String(v.showQr ?? '1') !== '0' && String(v.showQr ?? '1') !== 'false';
  const rows = [];
  const phoneUrl = safeUrl(phone, {mail: false});
  if (phone) rows.push(`<li>${ICON.phone}<a href="${h(phoneUrl || '#')}">${h(phone)}</a></li>`);
  const emailUrl = safeUrl(email, {tel: false});
  if (email) rows.push(`<li>${ICON.mail}<a href="${h(emailUrl || '#')}">${h(email)}</a></li>`);
  const webUrl = safeUrl(website, {mail: false, tel: false});
  if (website) rows.push(`<li>${ICON.globe}<a href="${h(webUrl || '#')}" target="_blank" rel="noopener">${h(website.replace(/^https?:\/\//i, ''))}</a></li>`);
  let qr = '';
  if (showQr && webUrl) {
    try { qr = `<div class="qr"><img src="${qrDataUrl(webUrl, {cellSize: 4, margin: 1})}" alt="QR" width="92" height="92"><span>Digitaliza para abrir<br><b>${h(website.replace(/^https?:\/\//i, '').slice(0, 40))}</b></span></div>`; } catch {}
  }
  const css = `
.card{width:min(100%,420px);background:var(--card);border:1px solid var(--line);border-radius:24px;padding:30px 26px 22px;box-shadow:0 22px 60px -34px rgba(20,30,26,.45)}
.avatar{width:64px;height:64px;border-radius:20px;background:var(--accent);color:var(--accent-ink);display:grid;place-items:center;font:700 22px/1 ui-serif,Georgia,serif;margin-bottom:16px}
h1{font:700 30px/1.1 ui-serif,Georgia,"Times New Roman",serif;margin:0 0 4px;letter-spacing:-.01em}
.role{color:var(--accent);font-size:13px;font-weight:600;letter-spacing:.02em;margin:0 0 10px}
.bio{margin:0 0 20px;color:var(--muted);font-size:14px}
.contacts{list-style:none;margin:0;padding:0;border-top:1px solid var(--line)}
.contacts li{display:flex;align-items:center;gap:11px;padding:11px 0;border-bottom:1px solid var(--line);min-width:0}
.contacts a{color:var(--ink);text-decoration:none;font-size:13.5px;overflow-wrap:anywhere}
.contacts a:hover{color:var(--accent)}
.contacts svg{width:16px;height:16px;color:var(--accent);flex:none;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}
.qr{display:flex;align-items:center;gap:14px;margin-top:18px}
.qr img{width:92px;height:92px;background:#fff;padding:6px;border-radius:10px;border:1px solid var(--line);flex:none}
.qr span{font-size:12px;color:var(--muted);line-height:1.5}
.qr b{color:var(--ink);font-weight:600;font-size:12px}
.foot{margin:18px 0 0;padding-top:14px;border-top:1px solid var(--line);font-size:10.5px;letter-spacing:.06em;color:var(--muted);text-transform:uppercase}
@media(max-width:420px){.card{padding:24px 19px 18px}h1{font-size:26px}}`;
  const body = `<main class="card">
  <div class="avatar" aria-hidden="true">${h(initials(name))}</div>
  <h1>${h(name)}</h1>
  ${role ? `<p class="role">${h(role)}</p>` : ''}
  ${bio ? `<p class="bio">${h(bio)}</p>` : ''}
  ${rows.length ? `<ul class="contacts">${rows.join('')}</ul>` : ''}
  ${qr}
  <p class="foot">Célula Kaspa · ${todayLabel()}</p>
</main>`;
  return shell({title: name, values: v, css, body});
}

// ---------------------------------------------------------------------------
// 2. Menu / shop
// ---------------------------------------------------------------------------
function renderMenu(v) {
  const name = clean(v.name, 60) || 'O teu negócio';
  const tagline = clean(v.tagline, 180);
  const hours = clean(v.hours, 120);
  const footer = clean(v.footer, 120) || 'Guardado na Kaspa · sem servidor';
  const items = (Array.isArray(v.items) ? v.items : []).filter((item) => clean(item?.name, 60)).slice(0, 8);
  const list = items.map((item) => {
    const itemName = clean(item.name, 60);
    const desc = clean(item.desc, 90);
    const price = parsePrice(item.price);
    const priceText = priceLabel(item.price);
    return `<li data-name="${h(itemName)}" data-price="${price}"><span class="item"><b>${h(itemName)}</b>${desc ? `<small>${h(desc)}</small>` : ''}</span><span class="price">${h(priceText)} KAS</span><span class="step"><button type="button" data-d="-1" disabled aria-label="Tirar ${h(itemName)}">−</button><output>0</output><button type="button" data-d="1" aria-label="Adicionar ${h(itemName)}">+</button></span></li>`;
  }).join('\n    ');
  const css = `
.card{width:min(100%,420px);background:var(--card);border:1px solid var(--line);border-radius:24px;padding:26px 24px 20px;box-shadow:0 22px 60px -34px rgba(20,30,26,.45)}
.top{display:flex;justify-content:space-between;align-items:center;margin-bottom:18px}
.mark{width:42px;height:42px;border-radius:13px;background:var(--accent);color:var(--accent-ink);display:grid;place-items:center;font:700 15px/1 ui-serif,Georgia,serif}
.pill{font-size:11px;letter-spacing:.08em;text-transform:uppercase;border:1px solid var(--line);border-radius:999px;padding:5px 10px;color:var(--muted)}
h1{font:700 31px/1.08 ui-serif,Georgia,"Times New Roman",serif;margin:0 0 6px;letter-spacing:-.01em}
.tag{margin:0 0 18px;color:var(--muted);font-size:14px}
.menu{list-style:none;margin:0 0 16px;padding:0;border-top:1px solid var(--line)}
.menu li{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 0;border-bottom:1px solid var(--line)}
.item{display:flex;flex-direction:column;min-width:0}
.item b{font-size:15px;font-weight:600}
.item small{color:var(--muted);font-size:12px}
.price{font-size:12.5px;color:var(--muted);font-variant-numeric:tabular-nums;margin-left:auto;white-space:nowrap}
.step{display:inline-flex;align-items:center;gap:2px;border:1px solid var(--line);border-radius:999px;padding:2px;background:var(--card)}
.step button{width:26px;height:26px;border:0;border-radius:50%;background:transparent;color:var(--ink);font-size:16px;line-height:1;cursor:pointer}
.step button:hover:not(:disabled){background:var(--soft)}
.step button:disabled{opacity:.28;cursor:default}
.step output{min-width:18px;text-align:center;font-size:13px;font-variant-numeric:tabular-nums}
.total{display:flex;justify-content:space-between;align-items:baseline;margin:0 0 12px;font-size:14px}
.total strong{font:700 22px/1 ui-serif,Georgia,serif;font-variant-numeric:tabular-nums}
.row{display:flex;gap:8px}
.row button{flex:1;border:0;border-radius:12px;padding:12px 14px;font:600 14px/1 ui-sans-serif,system-ui,sans-serif;cursor:pointer}
.primary{background:var(--accent);color:var(--accent-ink)}
.ghost{background:transparent;border:1px solid var(--line)!important;color:var(--ink)}
.note{min-height:20px;margin:12px 0 0;font-size:13px;color:var(--accent)}
.hours{margin:14px 0 0;padding-top:12px;border-top:1px solid var(--line);font-size:12.5px;color:var(--muted)}
.foot{margin:8px 0 0;font-size:10.5px;letter-spacing:.04em;color:var(--muted);text-transform:uppercase}
@media(max-width:420px){.card{padding:22px 18px 16px}h1{font-size:27px}}`;
  const body = `<main class="card">
  <div class="top"><div class="mark" aria-hidden="true">${h(initials(name))}</div><span class="pill">Célula Kaspa</span></div>
  <h1>${h(name)}</h1>
  ${tagline ? `<p class="tag">${h(tagline)}</p>` : ''}
  <ul class="menu" id="menu">
    ${list}
  </ul>
  <p class="total"><span>Total do pedido</span><strong id="total">0 KAS</strong></p>
  <div class="row"><button type="button" class="primary" id="confirm">Confirmar pedido</button><button type="button" class="ghost" id="clear">Limpar</button></div>
  <p class="note" id="note" role="status" aria-live="polite"></p>
  ${hours ? `<p class="hours">${h(hours)}</p>` : ''}
  <p class="foot">${h(footer)} · ${todayLabel()}</p>
</main>`;
  const script = `(function(){
  var items=Array.prototype.slice.call(document.querySelectorAll('#menu li')),totalEl=document.getElementById('total'),noteEl=document.getElementById('note');
  function fmt(n){return (Math.round(n*10)/10).toString().replace('.',',')+' KAS';}
  function refresh(){var total=0,parts=[];items.forEach(function(li){var qty=Number(li.querySelector('output').textContent);total+=qty*Number(li.dataset.price);if(qty)parts.push(qty+'× '+li.dataset.name);li.querySelector('[data-d="-1"]').disabled=qty===0;});totalEl.textContent=fmt(total);return {total:total,parts:parts};}
  document.getElementById('menu').addEventListener('click',function(e){var b=e.target.closest('button[data-d]');if(!b)return;var out=b.parentNode.querySelector('output');out.textContent=Math.max(0,Number(out.textContent)+Number(b.dataset.d));refresh();noteEl.textContent='';});
  document.getElementById('clear').addEventListener('click',function(){items.forEach(function(li){li.querySelector('output').textContent='0';});refresh();noteEl.textContent='Pedido limpo.';});
  document.getElementById('confirm').addEventListener('click',function(){var o=refresh();noteEl.textContent=o.parts.length?'Pedido pronto: '+o.parts.join(', ')+' · '+fmt(o.total):(items.length?'Escolhe primeiro um item.':'Sem itens no menu.');});
  refresh();
})();`;
  return shell({title: name, values: v, css, body, script});
}

// ---------------------------------------------------------------------------
// 3. Links (link-in-bio)
// ---------------------------------------------------------------------------
function renderLinks(v) {
  const name = clean(v.name, 60) || 'O teu nome';
  const bio = clean(v.bio, 160);
  const links = (Array.isArray(v.links) ? v.links : []).map((link) => ({label: clean(link?.label, 60), url: safeUrl(link?.url)})).filter((link) => link.label && link.url).slice(0, 10);
  const css = `
.card{width:min(100%,400px);display:grid;gap:9px}
.head{display:flex;flex-direction:column;align-items:center;text-align:center;gap:5px;margin-bottom:10px}
.avatar{width:66px;height:66px;border-radius:50%;background:var(--accent);color:var(--accent-ink);display:grid;place-items:center;font:700 21px/1 ui-serif,Georgia,serif;margin-bottom:6px;box-shadow:0 14px 34px -18px rgba(0,0,0,.5)}
h1{font:700 27px/1.1 ui-serif,Georgia,"Times New Roman",serif;margin:0;letter-spacing:-.01em}
.bio{color:var(--muted);font-size:13.5px;margin:0;max-width:34ch}
.links{display:grid;gap:9px;width:100%}
.links a{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:15px 18px;border:1px solid var(--line);border-radius:14px;background:var(--card);color:var(--ink);text-decoration:none;font-weight:600;font-size:14px;transition:border-color .15s,transform .15s}
.links a:hover{border-color:var(--accent);transform:translateY(-1px)}
.links a span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.links a b{color:var(--accent);font-weight:600;flex:none}
.empty{padding:16px;border:1px dashed var(--line);border-radius:14px;color:var(--muted);font-size:13px;text-align:center}
.foot{text-align:center;margin-top:10px;font-size:10.5px;letter-spacing:.06em;color:var(--muted);text-transform:uppercase}`;
  const body = `<main class="card">
  <div class="head">
    <div class="avatar" aria-hidden="true">${h(initials(name))}</div>
    <h1>${h(name)}</h1>
    ${bio ? `<p class="bio">${h(bio)}</p>` : ''}
  </div>
  <nav class="links" aria-label="Ligações">
    ${links.length ? links.map((link) => `<a href="${h(link.url)}" target="_blank" rel="noopener"><span>${h(link.label)}</span><b>↗</b></a>`).join('\n    ') : '<div class="empty">Adiciona ligações no editor.</div>'}
  </nav>
  <p class="foot">Célula Kaspa · ${todayLabel()}</p>
</main>`;
  return shell({title: name, values: v, css, body});
}

// ---------------------------------------------------------------------------
// 4. Event invite
// ---------------------------------------------------------------------------
const MONTHS = ['JAN', 'FEV', 'MAR', 'ABR', 'MAI', 'JUN', 'JUL', 'AGO', 'SET', 'OUT', 'NOV', 'DEZ'];

function renderEvent(v) {
  const title = clean(v.title, 80) || 'O meu evento';
  const subtitle = clean(v.subtitle, 80);
  const dateValue = /^\d{4}-\d{2}-\d{2}$/.test(String(v.date || '')) ? String(v.date) : '';
  const timeValue = /^\d{2}:\d{2}$/.test(String(v.time || '')) ? String(v.time) : '';
  const venue = clean(v.venue, 80);
  const address = clean(v.address, 140);
  const description = clean(v.description, 600);
  const mapUrl = safeUrl(v.mapUrl, {mail: false, tel: false});
  const rsvp = String(v.rsvpUrl || '').trim();
  const rsvpUrl = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rsvp) ? 'mailto:' + rsvp : safeUrl(rsvp);
  const date = dateValue ? new Date(`${dateValue}T${timeValue || '00:00'}:00`) : null;
  const day = date ? String(date.getDate()).padStart(2, '0') : '--';
  const month = date ? MONTHS[date.getMonth()] : '---';
  const formatted = date ? date.toLocaleDateString('pt-PT', {weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'}) : 'Data a anunciar';
  const formattedTime = timeValue ? timeValue.replace(':', 'h') : '';
  const rows = [];
  rows.push(`<li>${ICON.calendar}<span><b>${h(formatted)}${formattedTime ? ' · ' + h(formattedTime) : ''}</b></span></li>`);
  if (venue || address) rows.push(`<li>${ICON.pin}<span><b>${h(venue)}</b>${venue && address ? '<br>' : ''}${h(address)}</span></li>`);
  const buttons = [];
  if (mapUrl) buttons.push(`<a class="primary" href="${h(mapUrl)}" target="_blank" rel="noopener">Ver mapa</a>`);
  if (rsvpUrl) buttons.push(`<a href="${h(rsvpUrl)}"${rsvpUrl.startsWith('http') ? ' target="_blank" rel="noopener"' : ''}>Confirmar presença</a>`);
  const css = `
.card{width:min(100%,440px);background:var(--card);border:1px solid var(--line);border-radius:24px;padding:28px 24px 22px;box-shadow:0 22px 60px -34px rgba(20,30,26,.45)}
.top{display:flex;gap:14px;align-items:center;margin-bottom:16px}
.date{width:70px;height:76px;border-radius:16px;background:var(--accent);color:var(--accent-ink);display:grid;place-items:center;align-content:center;flex:none;line-height:1}
.date b{font:700 28px/1 ui-serif,Georgia,serif}
.date span{font-size:11px;text-transform:uppercase;letter-spacing:.1em;margin-top:4px;font-weight:600}
.eyebrow{font-size:10.5px;letter-spacing:.1em;text-transform:uppercase;color:var(--accent);font-weight:650;margin:0}
h1{font:700 26px/1.12 ui-serif,Georgia,"Times New Roman",serif;margin:4px 0 0;letter-spacing:-.01em}
.sub{color:var(--muted);font-size:13px;margin:3px 0 0}
.desc{color:var(--muted);font-size:14px;line-height:1.6;margin:0 0 16px}
.details{list-style:none;margin:0 0 14px;padding:0;border-top:1px solid var(--line)}
.details li{display:flex;gap:10px;align-items:flex-start;padding:10px 0;border-bottom:1px solid var(--line);font-size:13px;color:var(--muted)}
.details li b{color:var(--ink);font-weight:600}
.details svg{width:16px;height:16px;color:var(--accent);flex:none;margin-top:2px;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}
.count{margin:0 0 14px;font-size:12.5px;color:var(--muted)}
.count b{color:var(--ink);font-variant-numeric:tabular-nums}
.row{display:flex;gap:8px;flex-wrap:wrap}
.row a{flex:1;text-align:center;text-decoration:none;border-radius:12px;padding:12px 14px;font-weight:600;font-size:13.5px;border:1px solid var(--line);color:var(--ink);background:transparent}
.row a.primary{background:var(--accent);color:var(--accent-ink);border-color:transparent}
.foot{margin:16px 0 0;padding-top:13px;border-top:1px solid var(--line);font-size:10.5px;letter-spacing:.06em;color:var(--muted);text-transform:uppercase}
@media(max-width:420px){.card{padding:22px 18px 16px}h1{font-size:23px}}`;
  const body = `<main class="card">
  <div class="top">
    <div class="date" aria-hidden="true"><b>${h(day)}</b><span>${h(month)}</span></div>
    <div><p class="eyebrow">Convite</p><h1>${h(title)}</h1>${subtitle ? `<p class="sub">${h(subtitle)}</p>` : ''}</div>
  </div>
  ${description ? `<p class="desc">${h(description).replace(/\n/g, '<br>')}</p>` : ''}
  <ul class="details">${rows.join('')}</ul>
  ${date ? '<p class="count" id="count" aria-live="off"></p>' : ''}
  ${buttons.length ? `<div class="row">${buttons.join('')}</div>` : ''}
  <p class="foot">Célula Kaspa · ${todayLabel()}</p>
</main>`;
  const script = date ? `(function(){
  var target=new Date(${JSON.stringify(dateValue + 'T' + (timeValue || '00:00') + ':00')}).getTime(),el=document.getElementById('count');
  if(!el)return;
  function tick(){var d=target-Date.now();if(d<=0){el.textContent=Date.now()-target<6*3600000?'A acontecer agora.':'Já aconteceu.';return;}var days=Math.floor(d/86400000),hours=Math.floor(d%86400000/3600000),mins=Math.floor(d%3600000/60000);el.innerHTML='Faltam <b>'+days+'</b> dias, <b>'+hours+'</b> h e <b>'+mins+'</b> min';}
  tick();setInterval(tick,30000);
})();` : '';
  return shell({title, values: v, css, body, script});
}

// ---------------------------------------------------------------------------
// 5. Note / announcement
// ---------------------------------------------------------------------------
function renderNote(v) {
  const title = clean(v.title, 100) || 'Sem título';
  const text = String(v.text ?? '').slice(0, 5000);
  const author = clean(v.author, 60);
  const paragraphs = text.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean).map((p) => `<p>${h(p).replace(/\n/g, '<br>')}</p>`).join('\n  ');
  const css = `
.card{width:min(100%,580px);background:var(--card);border:1px solid var(--line);border-radius:22px;padding:38px 34px 26px;box-shadow:0 22px 60px -34px rgba(20,30,26,.45)}
.eyebrow{font-size:11px;letter-spacing:.1em;text-transform:uppercase;color:var(--accent);font-weight:650;margin:0}
h1{font:700 36px/1.08 ui-serif,Georgia,"Times New Roman",serif;letter-spacing:-.02em;margin:12px 0 18px}
.body p{font-size:15.5px;line-height:1.75;margin:0 0 14px;color:var(--ink)}
.sig{margin-top:22px;padding-top:16px;border-top:1px solid var(--line);font-size:13px;color:var(--muted)}
.foot{margin-top:12px;font-size:10.5px;letter-spacing:.06em;color:var(--muted);text-transform:uppercase}
@media(max-width:480px){.card{padding:28px 20px 20px;border-radius:18px}h1{font-size:29px}.body p{font-size:15px}}`;
  const body = `<main class="card">
  <p class="eyebrow">Nota pública · ${todayLabel()}</p>
  <h1>${h(title)}</h1>
  <div class="body">
  ${paragraphs || '<p class="muted">Sem texto.</p>'}
  </div>
  ${author ? `<p class="sig">— ${h(author)}</p>` : ''}
  <p class="foot">Célula Kaspa · sem servidor</p>
</main>`;
  return shell({title, values: v, css, body});
}

// ---------------------------------------------------------------------------
// 6. QR code page
// ---------------------------------------------------------------------------
function renderQr(v) {
  const title = clean(v.title, 70) || 'Código QR';
  const caption = clean(v.caption, 140);
  const text = clean(v.qrText, 500) || 'https://kaspacell.cloud';
  const showLink = v.showLink === '1' || v.showLink === true || v.showLink === 'true' || v.showLink === undefined;
  let image = '';
  try { image = qrDataUrl(text, {cellSize: 5, margin: 1}); } catch {}
  const linkUrl = safeUrl(text, {mail: false, tel: false});
  const css = `
.card{width:min(100%,380px);background:var(--card);border:1px solid var(--line);border-radius:24px;padding:28px 24px 22px;text-align:center;box-shadow:0 22px 60px -34px rgba(20,30,26,.45)}
h1{font:700 25px/1.15 ui-serif,Georgia,"Times New Roman",serif;margin:0 0 16px;letter-spacing:-.01em}
.qr{background:#fff;border:1px solid var(--line);border-radius:18px;padding:12px;display:inline-block}
.qr img{display:block;width:min(100%,230px);height:auto;image-rendering:pixelated}
.cap{font-size:13.5px;color:var(--muted);margin:14px 0 0}
.link{display:inline-block;margin-top:9px;font-size:12.5px;color:var(--accent);word-break:break-all;text-decoration:none}
.foot{margin:18px 0 0;padding-top:13px;border-top:1px solid var(--line);font-size:10.5px;letter-spacing:.06em;color:var(--muted);text-transform:uppercase}`;
  const body = `<main class="card">
  <h1>${h(title)}</h1>
  <div class="qr">${image ? `<img src="${image}" alt="Código QR" width="232" height="232">` : '<p>QR indisponível</p>'}</div>
  ${caption ? `<p class="cap">${h(caption)}</p>` : ''}
  ${showLink ? (linkUrl ? `<a class="link" href="${h(linkUrl)}" target="_blank" rel="noopener">${h(text)}</a>` : `<span class="link">${h(text)}</span>`) : ''}
  <p class="foot">Célula Kaspa · ${todayLabel()}</p>
</main>`;
  return shell({title, values: v, css, body});
}

// ---------------------------------------------------------------------------
// 7. Free HTML
// ---------------------------------------------------------------------------
export const FREE_HTML_DEFAULT = `<!doctype html>
<html lang="pt">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>A minha página</title>
<style>
  body{margin:0;min-height:100vh;display:grid;place-items:center;background:#f6f1e7;color:#1d2420;font-family:ui-serif,Georgia,"Times New Roman",serif;padding:24px}
  main{max-width:560px;text-align:center}
  h1{font-size:42px;line-height:1.05;letter-spacing:-.02em;margin:0 0 14px}
  p{color:#5d6a62;font-size:16px;line-height:1.6;margin:0}
</style>
</head>
<body>
<main>
  <h1>Olá, Kaspa.</h1>
  <p>Esta página vive numa transação Kaspa. Edita o HTML à vontade no editor.</p>
</main>
</body>
</html>
`;

// ---------------------------------------------------------------------------
// Template registry
// ---------------------------------------------------------------------------
const msg = (pt, en) => ({pt, en});
const labels = {
  name: msg('Nome', 'Name'), role: msg('Cargo ou título', 'Role or title'), bio: msg('Descrição curta', 'Short bio'),
  phone: msg('Telefone', 'Phone'), email: msg('Email', 'Email'), website: msg('Website', 'Website'), showQr: msg('Mostrar QR do website', 'Show website QR'),
  tagline: msg('Frase de apresentação', 'Tagline'), hours: msg('Horário ou morada', 'Hours or address'), items: msg('Itens', 'Items'), footer: msg('Nota de rodapé', 'Footer note'),
  links: msg('Ligações', 'Links'), title: msg('Título', 'Title'), subtitle: msg('Anfitrião ou subtítulo', 'Host or subtitle'), date: msg('Data', 'Date'), time: msg('Hora', 'Time'),
  venue: msg('Local', 'Venue'), address: msg('Morada', 'Address'), description: msg('Descrição', 'Description'), mapUrl: msg('Link do mapa (opcional)', 'Map link (optional)'), rsvpUrl: msg('Link de confirmação ou email (opcional)', 'RSVP link or email (optional)'),
  text: msg('Texto', 'Text'), author: msg('Assinatura', 'Signature'), caption: msg('Legenda', 'Caption'), qrText: msg('Link ou texto do QR', 'QR link or text'), showLink: msg('Mostrar link por baixo do QR', 'Show link under the QR'),
  itemName: msg('Nome', 'Name'), itemDesc: msg('Descrição', 'Description'), itemPrice: msg('Preço (KAS)', 'Price (KAS)'), linkLabel: msg('Texto', 'Label'), linkUrl: msg('Link', 'Link'),
};
export { labels as FIELD_LABELS };

export const TEMPLATES = [
  {
    id: 'card', icon: 'icon-card', labelKey: 'tplCard', descKey: 'tplCardDesc', render: renderCard, stylable: true,
    defaults: {name: 'Ana Silva', role: 'Designer de produto', bio: 'Desenho marcas e produtos digitais simples e úteis.', phone: '+351 912 345 678', email: 'ana@exemplo.pt', website: 'https://exemplo.pt', showQr: '1', palette: 'teal', look: 'cream'},
    fields: [
      {key: 'name', type: 'text', label: labels.name, max: 60},
      {key: 'role', type: 'text', label: labels.role, max: 70},
      {key: 'bio', type: 'textarea', label: labels.bio, max: 220, full: true, rows: 2},
      {key: 'phone', type: 'tel', label: labels.phone, max: 40},
      {key: 'email', type: 'email', label: labels.email, max: 90},
      {key: 'website', type: 'url', label: labels.website, max: 200, full: true},
      {key: 'showQr', type: 'checkbox', label: labels.showQr},
    ],
  },
  {
    id: 'menu', icon: 'icon-menu-links', labelKey: 'tplMenu', descKey: 'tplMenuDesc', render: renderMenu, stylable: true,
    defaults: {name: 'Café Central', tagline: 'Café de bairro, aberto todos os dias das 7h às 19h.', hours: 'Rua das Flores 12 · Lisboa', footer: 'Guardado na Kaspa · sem servidor', palette: 'teal', look: 'cream',
      items: [{name: 'Espresso', desc: 'curto e intenso', price: '1'}, {name: 'Galão', desc: 'leite quente e espuma', price: '1,5'}, {name: 'Torrada', desc: 'manteiga da ilha', price: '2'}]},
    fields: [
      {key: 'name', type: 'text', label: labels.name, max: 60},
      {key: 'tagline', type: 'text', label: labels.tagline, max: 180, full: true},
      {key: 'hours', type: 'text', label: labels.hours, max: 120, full: true},
      {key: 'items', type: 'items', label: labels.items, max: 8, addLabel: msg('Adicionar item', 'Add item'), columns: [
        {key: 'name', label: labels.itemName, max: 60}, {key: 'desc', label: labels.itemDesc, max: 90}, {key: 'price', label: labels.itemPrice, max: 12},
      ]},
      {key: 'footer', type: 'text', label: labels.footer, max: 120, full: true},
    ],
  },
  {
    id: 'links', icon: 'icon-link', labelKey: 'tplLinks', descKey: 'tplLinksDesc', render: renderLinks, stylable: true,
    defaults: {name: 'Ana Silva', bio: 'Designer de produto · Lisboa', palette: 'teal', look: 'cream',
      links: [{label: 'Website', url: 'https://exemplo.pt'}, {label: 'Portefólio', url: 'https://exemplo.pt/trabalhos'}, {label: 'Email', url: 'mailto:ana@exemplo.pt'}]},
    fields: [
      {key: 'name', type: 'text', label: labels.name, max: 60},
      {key: 'bio', type: 'text', label: labels.bio, max: 160, full: true},
      {key: 'links', type: 'links', label: labels.links, max: 10, addLabel: msg('Adicionar ligação', 'Add link'), columns: [{key: 'label', label: labels.linkLabel, max: 60}, {key: 'url', label: labels.linkUrl, max: 300}]},
    ],
  },
  {
    id: 'event', icon: 'icon-calendar', labelKey: 'tplEvent', descKey: 'tplEventDesc', render: renderEvent, stylable: true,
    defaults: {title: 'Jantar de lançamento', subtitle: 'Casa da Ana', date: '2027-01-15', time: '19:30', venue: 'Casa da Ana', address: 'Rua das Flores 12, Lisboa', description: 'Uma noite simples para celebrar o novo projeto. Traz alguém e boa disposição.', mapUrl: '', rsvpUrl: '', palette: 'gold', look: 'cream'},
    fields: [
      {key: 'title', type: 'text', label: labels.title, max: 80},
      {key: 'subtitle', type: 'text', label: labels.subtitle, max: 80},
      {key: 'date', type: 'date', label: labels.date},
      {key: 'time', type: 'time', label: labels.time},
      {key: 'venue', type: 'text', label: labels.venue, max: 80},
      {key: 'address', type: 'text', label: labels.address, max: 140},
      {key: 'description', type: 'textarea', label: labels.description, max: 600, full: true, rows: 3},
      {key: 'mapUrl', type: 'url', label: labels.mapUrl, max: 300},
      {key: 'rsvpUrl', type: 'text', label: labels.rsvpUrl, max: 200},
    ],
  },
  {
    id: 'note', icon: 'icon-note', labelKey: 'tplNote', descKey: 'tplNoteDesc', render: renderNote, stylable: true,
    defaults: {title: 'Uma ideia simples', text: 'Isto é uma nota pública guardada diretamente numa transação Kaspa.\n\nNão há servidor, conta ou base de dados: só a cadeia e o link que partilhaste.\n\nEscreve aqui o que quiseres dizer.', author: 'Ana Silva', palette: 'ink', look: 'cream'},
    fields: [
      {key: 'title', type: 'text', label: labels.title, max: 100, full: true},
      {key: 'text', type: 'textarea', label: labels.text, max: 5000, full: true, rows: 7},
      {key: 'author', type: 'text', label: labels.author, max: 60},
    ],
  },
  {
    id: 'qr', icon: 'icon-qr', labelKey: 'tplQr', descKey: 'tplQrDesc', render: renderQr, stylable: true,
    defaults: {title: 'Abre a minha página', caption: 'Digitaliza para abrir no telemóvel.', qrText: 'https://kaspacell.cloud', showLink: '1', palette: 'teal', look: 'cream'},
    fields: [
      {key: 'title', type: 'text', label: labels.title, max: 70, full: true},
      {key: 'qrText', type: 'text', label: labels.qrText, max: 500, full: true},
      {key: 'caption', type: 'text', label: labels.caption, max: 140, full: true},
      {key: 'showLink', type: 'checkbox', label: labels.showLink},
    ],
  },
  {
    id: 'free', icon: 'icon-edit', labelKey: 'tplFree', descKey: 'tplFreeDesc', render: null, stylable: false, defaults: {},
    fields: [],
  },
];

export function templateById(id) { return TEMPLATES.find((template) => template.id === id) || TEMPLATES[0]; }

export function renderTemplate(id, values) {
  const template = templateById(id);
  if (!template.render) return String(values.html ?? FREE_HTML_DEFAULT);
  return template.render({...template.defaults, ...values});
}
