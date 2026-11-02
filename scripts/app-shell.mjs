// Reuse the approved preview markup so visual changes have one source of truth.
export function appShell(preview){
  function replaceOnce(source,search,replacement){if(!source.includes(search))throw Error('APP_SHELL_TEMPLATE_CHANGED: '+search.slice(0,60));return source.replace(search,replacement);}
  let html=preview.replace('<title>CellCloud · Interface concept</title>','<title>Kaspa CellCloud</title>').replace('<meta name="robots" content="noindex">','<meta name="description" content="Kaspa CellCloud — publicação e recuperação verificável de sites, ficheiros e backups.">');
  html=replaceOnce(html,'<link rel="stylesheet" href="/concept.css">','<link rel="icon" href="/logo-color.png"><link rel="stylesheet" href="/theme.css"><link rel="stylesheet" href="/concept.css"><link rel="stylesheet" href="/operations.css">');
  html=replaceOnce(html,'<body>','<body class="functional-app">');
  html=replaceOnce(html,'<strong>TESTNET-10</strong>','<strong>Kaspa Testnet-10</strong>');
  html=html.replace('CELLCLOUD / APPLICATIONS','CELLCLOUD / LIBRARY');
  html=replaceOnce(html,'<span class="preview-pill">DESIGN PREVIEW</span>','<span class="preview-pill">PILOT / TESTNET-10</span>');
  html=replaceOnce(html,'<section class="page active" data-section="home">','<div class="pilot-network-notice" role="note">Kaspa Testnet-10 · Piloto de Infraestrutura / Infrastructure Pilot · Mainnet desativada / disabled</div><div id="operations-status"></div><section class="page active" data-section="home">');
  for(const [page,marker,mount] of [['deploy','<div class="deploy-grid">','operations-deploy'],['wallet','<div class="wallet-grid">','operations-wallet']]){
    const start=html.indexOf('<section class="page" data-section="'+page+'">'),end=html.indexOf('</section>',start),body=html.slice(start,end),offset=body.indexOf(marker);
    if(start<0||end<0||offset<0)throw Error('APP_SHELL_SECTION_CHANGED: '+page);
    html=html.slice(0,start)+body.slice(0,offset)+'<div id="'+mount+'"></div>'+html.slice(end);
  }
  html=replaceOnce(html,'<div id="operations-wallet"></div>','<p>A conta e os carregamentos estão na Carteira.</p>');
  html=replaceOnce(html,'<div class="metric-grid">','<div id="operations-wallet"></div><div class="metric-grid">');
  html=replaceOnce(html,'<div id="app-list" class="app-list"></div>','<div id="app-list" class="app-list"></div><div id="operations-apps"></div>');
  html=replaceOnce(html,'<div id="receipt-list" class="app-list"></div>','<div id="receipt-list" class="app-list"></div><div id="operations-payments"></div>');
  // Controls belonging exclusively to the visual proposal are retained hidden
  // for its shared script; none can invoke wallet operations in the preview.
  html=html.replace('<script src="/runtime.js"></script>','<div id="root"></div><script src="/runtime.js"></script><script>window.CELLCLOUD_APP_MODE=true;</script>');
  html=html.replace('<script src="/concept.js" defer></script>','<script src="/concept.js" defer></script><script type="module" src="/main.js"></script>');
  return html;
}
