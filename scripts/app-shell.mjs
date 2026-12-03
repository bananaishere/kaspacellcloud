import {landingSections,PUBLIC_EXPLORER_EXAMPLE} from './landing-sections.mjs';
import {publicSiteMetadata} from './site-metadata.mjs';

// Reuse the approved preview markup so visual changes have one source of truth.
export function appShell(preview,{communityTestnet=false,publicTestnet=false}={}){
  function replaceOnce(source,search,replacement){if(!source.includes(search))throw Error('APP_SHELL_TEMPLATE_CHANGED: '+search.slice(0,60));return source.replace(search,replacement);}
  let html=preview.replace('<html lang="pt"','<html lang="en"');
  const previewMetadata='<meta name="robots" content="noindex"><title>CellCloud · Interface concept</title>';
  const title=communityTestnet?'Kaspa CellCloud · Testnet operators':'Kaspa CellCloud';
  html=replaceOnce(html,previewMetadata,publicTestnet?publicSiteMetadata:`<meta name="robots" content="noindex"><title>${title}</title>`);
  const appIcons='<link rel="icon" href="/favicon.ico" sizes="16x16 32x32 48x48"><link rel="apple-touch-icon" href="/apple-touch-icon.png" sizes="180x180">';
  const manifest=communityTestnet?'':'<link rel="manifest" href="/site.webmanifest">';
  html=replaceOnce(html,'<link rel="stylesheet" href="/concept.css">',appIcons+manifest+'<link rel="stylesheet" href="/theme.css"><link rel="stylesheet" href="/concept.css"><link rel="stylesheet" href="/operations.css"><link rel="stylesheet" href="/docs.css">');
  html=replaceOnce(html,'<body>','<body class="functional-app">');
  html=replaceOnce(html,'<strong>TESTNET-10</strong>','<strong>Kaspa Testnet-10</strong>');
  html=replaceOnce(html,'<button class="nav-item" data-page="deploy">','<button class="nav-item" data-page="vaults"><svg viewBox="0 0 24 24"><path d="M5 10h14v11H5zM8 10V6a4 4 0 0 1 8 0v4"/></svg><span data-i18n="vaults">Cofres</span></button><button class="nav-item" data-page="deploy">');
  html=replaceOnce(html,'<section class="page" data-section="guide">','<section class="page" data-section="vaults"><div class="page-heading"><div><h1 data-i18n="vaultsTitle">Cofres privados</h1><p data-i18n="vaultsDescription">Um espaço separado, bloqueado por defeito, sem expor nomes ou pré-visualizações.</p></div></div><article class="surface vault-locked"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 10h14v11H5zM8 10V6a4 4 0 0 1 8 0v4"/></svg><h2 data-i18n="vaultLocked">Cofre bloqueado</h2><p data-i18n="vaultUnavailable">A dupla proteção criptográfica por carteira e palavra-passe ainda não está disponível. Esta versão não cria nem guarda cofres privados.</p><button class="secondary" type="button" disabled data-i18n="vaultValidation">Dupla proteção em validação</button><p data-i18n="vaultSecrets">Não introduzas palavras-passe ou PIN. Os uploads atuais em Ficheiros são públicos.</p></article></section><section class="page" data-section="guide">');
  html=html.replace(/<article class="surface vault-locked">[\s\S]*?<\/article>/,'<div id="operations-vaults"></div><div id="operations-vault-payment"></div><div id="operations-vault-ownership"></div>');
  html=html.replace('CELLCLOUD / APPLICATIONS','CELLCLOUD / LIBRARY');
  html=replaceOnce(html,'<span class="preview-pill">DESIGN PREVIEW</span>','<span class="preview-pill">PILOT / TESTNET-10</span>');
  html=replaceOnce(html,'<section class="page active" data-section="home">','<div id="operations-status"></div><section class="page active" data-section="home">');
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
  html=html.replace(/<nav id="navigation">([\s\S]*?)<\/nav>/,(_,body)=>{const buttons=[...body.matchAll(/<button class="nav-item" data-page="([^"]+)"[\s\S]*?<\/button>/g)];const map=new Map(buttons.map(m=>[m[1],m[0]]));map.set('applications','<button class="nav-item" data-page="applications"><svg><use href="#grid"/></svg><span>Apps</span><small id="nav-apps-count">0</small></button>');map.set('nodes','<button class="nav-item" data-page="nodes"><svg><use href="#nodes"/></svg><span data-i18n="nodes">Nós de Armazenamento</span></button>');return '<nav id="navigation">'+['overview','nodes','deploy','applications','apps','vaults','receipts','showcase','guide'].map(key=>map.get(key)).join('')+'</nav>';});
  html=html.replace('<section class="page" data-section="guide">','<section class="page" data-section="applications"><div class="page-heading"><div><h1 data-i18n="applicationsTitle">As tuas apps, verificáveis.</h1><p data-i18n="applicationsDescription">Publica o frontend compilado e mantém os serviços externos de que a tua app precisa.</p></div></div><div id="operations-peer-apps"></div>'+(publicTestnet?'':'<p class="muted"><a href="#apps" data-i18n="existingVersions">Gerir endereços com versões existentes em Ficheiros →</a></p>')+'</section><section class="page" data-section="guide">');
  html=html.replace('<section class="page" data-section="guide">','<section class="page" data-section="nodes"><div id="operations-peer-nodes"></div></section><section class="page" data-section="guide">');
  html=html.replace('<div id="operations-wallet"></div><div class="metric-grid">','<div id="operations-wallet"></div><div id="operations-storage-usage"></div><div class="metric-grid">');
  if(!communityTestnet){
    html=replaceOnce(html,'<svg class="symbols" aria-hidden="true">','<svg class="symbols" aria-hidden="true"><symbol id="orbit-icon" viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><ellipse cx="12" cy="12" rx="10" ry="5" transform="rotate(-35 12 12)"/></symbol>');
    const guideNav=html.match(/<button class="nav-item" data-page="guide">[\s\S]*?<\/button>/)[0];
    html=replaceOnce(html,guideNav+'</nav>',
      '<hr class="nav-separator"><button class="nav-item" data-page="orbit"><svg aria-hidden="true"><use href="#orbit-icon"/></svg><span>Orbit</span></button>'+
      '<div class="nav-resources">'+guideNav+'<button class="nav-item" data-page="documentation"><svg aria-hidden="true"><use href="#receipt"/></svg><span data-i18n="documentation">Documentação</span></button></div></nav>');
    const orbitPage=`<section class="page" data-section="orbit">
      <div class="page-heading"><div><h1>Orbit</h1><p data-i18n="orbitDescription">Base de dados privada para as tuas apps, no teu nó. Os utilizadores entram com a carteira Kaspa; o dono vê metadados, nunca o conteúdo.</p><p class="muted" data-en="250 tKAS per project for six months on Testnet-10. Mainnet: 250 KAS per six months; mainnet payments remain disabled.">250 tKAS por projeto e por 6 meses na Testnet-10. Na mainnet: 250 KAS por 6 meses; pagamentos mainnet continuam desativados.</p></div></div>
      <div id="operations-orbit"></div>
      <article class="surface page-help" aria-labelledby="orbit-guide-title">
        <h2 id="orbit-guide-title" data-i18n="orbitGuideTitle">Como funciona o Orbit</h2>
        <p class="page-help-purpose" data-i18n="orbitGuidePurpose">Uma alternativa a Supabase ou Firebase para guardar dados privados. O projeto corre no teu nó, a app é publicada na CellCloud e cada utilizador entra com a carteira Kaspa. O conteúdo é cifrado no browser; o dono vê apenas metadados.</p>
        <ol class="orbit-steps orbit-placeholder">
          <li><strong data-i18n="orbitStepProject">Liga o nó e cria o projeto</strong><p data-i18n="orbitStepProjectBody">Abre o painel Orbit, liga ao WSS do teu nó com o token de operador e cria um projeto com a carteira do dono e a origem da app.</p></li>
          <li><strong data-i18n="orbitStepDeploy">Publica a app com o SDK</strong><p data-i18n="orbitStepDeployBody">Inclui o orbit-client.js na app, copia a configuração pública e publica a app na origem autorizada.</p></li>
          <li><strong data-i18n="orbitStepAccess">Os utilizadores entram com a carteira</strong><p data-i18n="orbitStepAccessBody">Cada pessoa liga a carteira Kaspa, assina o login e usa o perfil e as coleções. A chave fica no browser.</p></li>
        </ol>
      </article>
      <div class="node-install-options workspace-help orbit-guide-options">
        <details class="node-setup-path workspace-disclosure"><summary><span class="node-setup-symbol"><svg aria-hidden="true"><use href="#vault-icon"/></svg></span><strong data-i18n="orbitPrivacyTitle">Quem pode ver os dados?</strong><span class="node-card-chevron" aria-hidden="true">⌄</span></summary>
          <div class="node-setup-body"><p data-i18n="orbitPrivacyBody">O nó guarda ciphertext AES-256-GCM, a carteira, a coleção, o id, o tamanho e as datas. O dono vê contagens e metadados, mas não o conteúdo nem a lista individual de carteiras. A chave é derivada de uma assinatura da carteira do utilizador e nunca sai do browser.</p></div>
        </details>
        <details class="node-setup-path workspace-disclosure"><summary><span class="node-setup-symbol"><svg aria-hidden="true"><use href="#library"/></svg></span><strong data-i18n="orbitBackupTitle">Como mudo de servidor?</strong><span class="node-card-chevron" aria-hidden="true">⌄</span></summary>
          <div class="node-setup-body"><p data-i18n="orbitBackupBody">Guarda o backup cifrado do nó num local privado. Restaura-o com a mesma identidade e autoriza novamente a origem da app. Cada utilizador continua a usar a sua carteira original; sem ela não há recuperação do conteúdo.</p></div>
        </details>
      </div>
    </section>`;
    html=html.replace(/(<section class="page" data-section="guide">[\s\S]*?<\/section>)/,'$1'+orbitPage);
    html=replaceOnce(html,orbitPage,orbitPage+`<section class="page" data-section="documentation"><div id="documentation-root"></div></section>`);
    html=replaceOnce(html,'<span class="eyebrow">CELLCLOUD / EXPLAINED</span>','');
  }
  html=replaceOnce(html,html.match(/<section class="page" data-section="guide">[\s\S]*?<\/section>/)[0],
    '<section class="page" data-section="guide"><div id="page-help-guide"></div></section>');
  html=html.replace(/<p data-i18n="featureTwo">[^<]+<\/p>/,
    '<p data-en="The browser uses SHA-256 to check that the recovered bytes match the publication. Reed–Solomon parity helps recover content when some cells are missing.">O navegador usa SHA-256 para confirmar que os bytes recuperados correspondem à publicação. A paridade Reed–Solomon ajuda a recuperar conteúdo quando faltam células.</p>');
  html=html.replace(/<p data-i18n="honestBody">[^<]+<\/p>/,
    '<p data-en="Deployment payments use test tKAS. The publication link depends on reachable nodes with the required content. Guaranteed retention and automatic replication across operators are still being tested.">Os pagamentos das publicações usam tKAS de teste. O link depende de nós acessíveis com o conteúdo necessário. A retenção garantida e a replicação automática entre operadores ainda estão em teste.</p>');
  html=html.replace('<span class="live-label">LOCAL LAB</span>','<span class="live-label">TESTNET-10</span>');
  if(!communityTestnet)html=replaceOnce(html,'<div class="section-heading">',landingSections+'<div class="section-heading">');
  html=html.replace(/<section class="page" data-section="overview">[\s\S]*?<\/section>/,`<section class="page" data-section="overview">
    <div class="page-heading"><div><h1 data-i18n="overview">Visão geral</h1><p data-en="Publish verifiable websites and files. Check the network and resume your publications.">Publica sites e ficheiros verificáveis. Consulta a rede e retoma as tuas publicações.</p></div></div>
    <article class="surface overview-intro">
      <span class="eyebrow">KASPA CELLCLOUD / TESTNET-10</span>
      <h2 data-en="Publish websites and files. Verify every byte.">Publica sites e ficheiros. Verifica cada byte.</h2>
      <p data-en="Kaspa CellCloud is a verifiable publishing app. Your browser splits content into 128 KiB cells, community storage nodes keep the cells, and Kaspa Testnet-10 records the payment and the manifest commitment. Your wallet signs the payment and authorship; the stable link stays the same across versions.">A Kaspa CellCloud é uma app de publicação verificável. O browser divide o conteúdo em células de 128 KiB, os nós de armazenamento da comunidade guardam as células e a Kaspa Testnet-10 regista o pagamento e o compromisso do manifesto. A tua carteira assina o pagamento e a autoria; o link estável mantém-se entre versões.</p>
      <ul class="overview-intro-facts">
        <li data-en="Browser: prepares, encrypts and verifies."><strong>Browser</strong> prepara, cifra e verifica.</li>
        <li data-en="Nodes: store and serve the cells."><strong>Nós</strong> guardam e servem as células.</li>
        <li data-en="Kaspa: settles and commits."><strong>Kaspa</strong> liquida e compromete.</li>
        <li data-en="Wallet: identifies and authorises."><strong>Carteira</strong> identifica e autoriza.</li>
      </ul>
      <div class="entry-actions"><button type="button" class="secondary" data-go="guide" data-en="How it works">Como funciona</button><button type="button" class="secondary" data-go="nodes" data-en="View nodes">Ver nós</button></div>
    </article>
    <div class="workspace-overview">
      <article class="surface overview-publish">
        <h2 data-en="Publish a file or app">Publicar um ficheiro ou app</h2>
        <p data-en="Choose a photo, a document or a compiled site ZIP. Review the cost in tKAS before signing.">Escolhe uma foto, um documento ou o ZIP compilado de um site. Revê o custo em tKAS antes de assinar.</p>
        <div class="entry-actions"><button type="button" class="primary" data-go="deploy" data-en="Start a deployment">Iniciar publicação</button><a class="secondary" href="${PUBLIC_EXPLORER_EXAMPLE}" target="_blank" rel="noopener noreferrer" data-en="Open public example ↗">Abrir exemplo público ↗</a></div>
      </article>
      <article class="surface overview-network"><div class="surface-title"><h2 data-en="Storage node availability">Disponibilidade dos nós de armazenamento</h2><span class="status-badge">Testnet-10</span></div>
        <div class="node-metrics"><div><strong id="metric-nodes">—</strong><span data-en="Storage nodes online">Nós de armazenamento ativos</span></div><div class="overview-public-only" hidden><strong id="metric-writable">—</strong><span data-en="Accepting new uploads">Aceitam novos uploads</span></div></div>
        <p id="backend-status" class="muted"></p><div id="node-map" hidden></div>
        <button type="button" class="secondary" data-go="nodes" data-en="View nodes">Consultar nós</button>
      </article>
    </div>
    <article class="surface overview-library"><div class="surface-title"><h2 data-en="Your publications">As tuas publicações</h2></div>
      <div class="node-metrics"><div><strong id="metric-apps">—</strong><span data-en="Publications">Publicações</span></div><div><strong id="metric-stable">—</strong><span data-en="Stable links">Links estáveis</span></div></div>
      <div class="entry-actions"><button type="button" class="secondary" data-go="applications">Apps</button><button type="button" class="secondary" data-go="apps" data-en="Files">Ficheiros</button><button type="button" class="secondary" data-go="receipts" data-en="History">Histórico</button></div>
    </article>
    <div id="operations-wallet"></div><div id="operations-storage-usage"></div>
  </section>`);
  for(const [page,title,en,description,enDescription] of [
    ['deploy','Publicar','Publish','Escolhe o conteúdo e revê o custo antes de publicar.','Choose your content and review its cost before publishing.'],
    ['applications','Apps','Apps','Gere os sites publicados e as suas versões.','Manage published sites and their versions.'],
    ['apps','Ficheiros','Files','Abre, atualiza ou partilha os teus ficheiros públicos.','Open, update or share your public files.'],
    ['vaults','Cofres','Vaults','Consulta e desbloqueia os teus ficheiros privados.','View and unlock your private files.'],
    ['receipts','Histórico','History','Acompanha o estado das publicações e consulta recibos.','Track your publications and view receipts.']
  ]){
    const heading=new RegExp('(<section class="page" data-section="'+page+'">\\s*<div class="page-heading"><div>)[\\s\\S]*?(</div>)');
    html=html.replace(heading,(_whole,open,close)=>open+`<h1 data-en="${en}">${title}</h1><p data-en="${enDescription}">${description}</p>`+close);
  }
  if(communityTestnet){html=html.replace('<body class="functional-app">','<body class="functional-app community-mode">').replace('Kaspa Testnet-10 · Piloto · Mainnet desativada','Testnet-10 · Adesão e diagnóstico de operadores / Operator registration and diagnostics · Mainnet desativada / disabled');}
  if(publicTestnet){html=html.replace('<body class="functional-app">','<body class="functional-app public-testnet">').replace('CELLCLOUD / LOCAL LAB','CELLCLOUD / TESTNET').replace('<span class="status-badge">LOCAL</span>','<span class="status-badge">P2P</span>');}
  return html;
}
