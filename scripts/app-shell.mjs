// Reuse the approved preview markup so visual changes have one source of truth.
export function appShell(preview,{communityTestnet=false,publicTestnet=false}={}){
  function replaceOnce(source,search,replacement){if(!source.includes(search))throw Error('APP_SHELL_TEMPLATE_CHANGED: '+search.slice(0,60));return source.replace(search,replacement);}
  let html=preview.replace('<title>CellCloud · Interface concept</title>','<title>Kaspa CellCloud</title>').replace('<meta name="robots" content="noindex">','<meta name="description" content="Kaspa CellCloud — publicação e recuperação verificável de sites, ficheiros e backups.">');
  html=replaceOnce(html,'<link rel="stylesheet" href="/concept.css">','<link rel="icon" href="/logo-color.png"><link rel="stylesheet" href="/theme.css"><link rel="stylesheet" href="/concept.css"><link rel="stylesheet" href="/operations.css">');
  html=replaceOnce(html,'<body>','<body class="functional-app">');
  html=replaceOnce(html,'<strong>TESTNET-10</strong>','<strong>Kaspa Testnet-10</strong>');
  html=replaceOnce(html,'<button class="nav-item" data-page="deploy">','<button class="nav-item" data-page="vaults"><svg viewBox="0 0 24 24"><path d="M5 10h14v11H5zM8 10V6a4 4 0 0 1 8 0v4"/></svg><span data-i18n="vaults">Cofres</span></button><button class="nav-item" data-page="deploy">');
  html=replaceOnce(html,'<section class="page" data-section="guide">','<section class="page" data-section="vaults"><div class="page-heading"><div><h1 data-i18n="vaultsTitle">Cofres privados</h1><p data-i18n="vaultsDescription">Um espaço separado, bloqueado por defeito, sem expor nomes ou pré-visualizações.</p></div></div><article class="surface vault-locked"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 10h14v11H5zM8 10V6a4 4 0 0 1 8 0v4"/></svg><h2 data-i18n="vaultLocked">Cofre bloqueado</h2><p data-i18n="vaultUnavailable">A dupla proteção criptográfica por carteira e palavra-passe ainda não está disponível. Esta versão não cria nem guarda cofres privados.</p><button class="secondary" type="button" disabled data-i18n="vaultValidation">Dupla proteção em validação</button><p data-i18n="vaultSecrets">Não introduzas palavras-passe ou PIN. Os uploads atuais em Ficheiros são públicos.</p></article></section><section class="page" data-section="guide">');
  html=html.replace(/<article class="surface vault-locked">[\s\S]*?<\/article>/,'<div id="operations-vaults"></div><div id="operations-vault-payment"></div><div id="operations-vault-ownership"></div>');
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
  html=replaceOnce(html,'<div id="operations-payments"></div>','<div id="operations-peer-history"></div><details class="surface legacy-receipts"><summary data-i18n="legacyReceipts">Cofres e histórico do percurso local anterior</summary><div id="operations-payments"></div></details>');
  html=replaceOnce(html,'<div id="operations-deploy"></div>','<div id="operations-deploy"></div><div id="operations-deploy-payment"></div><div id="operations-deploy-ownership"></div>');
  html=replaceOnce(html,'<div id="operations-deploy"></div>','<div id="operations-deploy-options"></div><div id="operations-peer-deploy"></div><div id="operations-deploy"></div>');
  html=replaceOnce(html,'<div id="operations-apps"></div>','<div id="operations-peer-library"></div><div id="operations-apps"></div>');
  html=replaceOnce(html,'<div id="operations-apps"></div>','<div id="operations-apps"></div><div id="operations-library-payment"></div><div id="operations-library-ownership"></div>');
  // Controls belonging exclusively to the visual proposal are retained hidden
  // for its shared script; none can invoke wallet operations in the preview.
  html=html.replace('<script src="/runtime.js"></script>','<div id="operations-peer-dialog"></div><div id="root"></div><script src="/runtime.js"></script><script>window.CELLCLOUD_APP_MODE=true;</script>');
  html=html.replace('<script src="/concept.js" defer></script>','<script src="/concept.js" defer></script><script type="module" src="/main.js"></script>');
  html=html.replace(/<nav id="navigation">([\s\S]*?)<\/nav>/,(_,body)=>{const buttons=[...body.matchAll(/<button class="nav-item" data-page="([^"]+)"[\s\S]*?<\/button>/g)];const map=new Map(buttons.map(m=>[m[1],m[0]]));map.set('applications','<button class="nav-item" data-page="applications"><svg><use href="#grid"/></svg><span>Apps</span><small id="nav-apps-count">0</small></button>');map.set('nodes','<button class="nav-item" data-page="nodes"><svg><use href="#nodes"/></svg><span data-i18n="nodes">Nós</span></button>');return '<nav id="navigation">'+['overview','deploy','applications','apps','vaults','receipts','nodes','guide'].map(key=>map.get(key)).join('')+'</nav>';});
  html=html.replace('<section class="page" data-section="guide">','<section class="page" data-section="applications"><div class="page-heading"><div><h1 data-i18n="applicationsTitle">As tuas apps, verificáveis.</h1><p data-i18n="applicationsDescription">Publica o frontend compilado e mantém os serviços externos de que a tua app precisa.</p></div></div><div id="operations-peer-apps"></div>'+(publicTestnet?'':'<p class="muted"><a href="#apps" data-i18n="existingVersions">Gerir endereços com versões existentes em Ficheiros →</a></p>')+'</section><section class="page" data-section="guide">');
  html=html.replace('<section class="page" data-section="guide">','<section class="page" data-section="nodes"><div id="operations-peer-nodes"></div><div id="operations-nodes"></div></section><section class="page" data-section="guide">');
  html=html.replace('<div id="operations-wallet"></div><div class="metric-grid">','<div id="operations-wallet"></div><div id="operations-storage-usage"></div><div class="metric-grid">');
  if(!communityTestnet){
    html=replaceOnce(html,'<svg class="symbols" aria-hidden="true">','<svg class="symbols" aria-hidden="true"><symbol id="kasorbit-icon" viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><ellipse cx="12" cy="12" rx="10" ry="5" transform="rotate(-35 12 12)"/></symbol>');
    html=replaceOnce(html,'</button></nav>','</button><hr class="nav-separator"><button class="nav-item" data-page="kasorbit"><svg aria-hidden="true"><use href="#kasorbit-icon"/></svg><span>KasOrbit</span></button></nav>');
    const orbitPage=`<section class="page" data-section="kasorbit">
      <div class="page-heading"><div><h1>KasOrbit</h1><p data-i18n="kasorbitDescription">Base de dados privada para as tuas apps, num nó que controlas.</p></div></div>
      <div id="operations-kasorbit"></div>
      <article class="surface page-help" aria-labelledby="kasorbit-guide-title">
        <h2 id="kasorbit-guide-title" data-i18n="kasorbitGuideTitle">Como funciona o KasOrbit</h2>
        <p class="page-help-purpose" data-i18n="kasorbitGuidePurpose">Uma alternativa para apps que usam Supabase ou Firebase para guardar dados privados. Com o KasOrbit, os registos ficam no teu nó. Numa app de notas, cada pessoa abre as suas notas com a carteira Kaspa e a chave de recuperação.</p>
        <ol class="kasorbit-steps orbit-placeholder">
          <li><strong data-i18n="kasorbitStepProject">Cria um projeto cifrado</strong><p data-i18n="kasorbitStepProjectBody">No painel local do teu nó, liga a carteira Testnet-10 e cria o projeto.</p></li>
          <li><strong data-i18n="kasorbitStepDeploy">Publica a app</strong><p data-i18n="kasorbitStepDeployBody">Em Apps, publica o frontend preparado para cifrar os registos no navegador.</p></li>
          <li><strong data-i18n="kasorbitStepAccess">Liga a app ao projeto</strong><p data-i18n="kasorbitStepAccessBody">Autoriza o endereço da app no KasOrbit e copia a configuração pública para a app.</p></li>
        </ol>
        <details><summary data-i18n="kasorbitPrivacyTitle">Quem pode ver os dados?</summary><p data-i18n="kasorbitPrivacyBody">Nos projetos cifrados, o nó guarda conteúdo cifrado e metadados, como o endereço da carteira. A chave de recuperação fica com cada utilizador. Os projetos antigos podem conter dados legíveis.</p></details>
        <details><summary data-i18n="kasorbitBackupTitle">Como mudo de servidor?</summary><p data-i18n="kasorbitBackupBody">Guarda o backup cifrado num local privado fora do servidor. Restaura-o com a mesma carteira de administração, autoriza novamente o endereço da app e atualiza a configuração. Cada utilizador usa a sua chave original.</p></details>
      </article>
    </section>`;
    html=html.replace(/(<section class="page" data-section="guide">[\s\S]*?<\/section>)/,'$1'+orbitPage);
    html=replaceOnce(html,'<span class="eyebrow">CELLCLOUD / EXPLAINED</span>','');
  }
  html=html.replace(/(<section class="page" data-section="guide">[\s\S]*?)(<\/div><\/section>)/,(_,guide,close)=>guide.replace(/(\d{2}) \/ (UPLOAD|STORAGE|VERIFY|TESTNET)<\/span>/g,'$1</span>')+
    '<details><summary data-i18n="guidePermissions">Que permissões tenho de dar?</summary><p data-i18n="guidePermissionsBody">A assinatura de acesso ao nó autoriza o armazenamento. O pagamento e a autoria são aprovados em passos separados.</p></details>'+
    '<details><summary data-i18n="guideVersion">Como atualizo sem mudar de link?</summary><p data-i18n="guideVersionBody">Abre a publicação em Apps ou Ficheiros e escolhe UPDATE. O endereço estável aponta para a nova versão após a confirmação do pagamento e a assinatura do autor.</p></details>'+close);
  if(communityTestnet){html=html.replace('<body class="functional-app">','<body class="functional-app community-mode">').replace('<title>Kaspa CellCloud</title>','<title>Kaspa CellCloud · Testnet operators</title>').replace('Kaspa Testnet-10 · Piloto de Infraestrutura / Infrastructure Pilot · Mainnet desativada / disabled','Testnet-10 · Adesão e diagnóstico de operadores / Operator registration and diagnostics · Mainnet desativada / disabled');}
  if(publicTestnet){html=html.replace('<body class="functional-app">','<body class="functional-app public-testnet">').replace('CELLCLOUD / LOCAL LAB','CELLCLOUD / TESTNET').replace('<span class="status-badge">LOCAL</span>','<span class="status-badge">P2P</span>');}
  // A dedicated mount at the bottom of each page keeps help below every flow,
  // including panels rendered later through React portals.
  html=html.replace(/(<section class="page(?: active)?" data-section="([^"]+)">)([\s\S]*?)(<\/section>)/g,(_,open,page,body,close)=>open+body+'<div class="page-help-mount" id="page-help-'+page+'"></div>'+close);
  return html;
}
