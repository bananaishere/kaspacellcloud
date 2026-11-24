// Reuse the approved preview markup so visual changes have one source of truth.
export function appShell(preview,{communityTestnet=false,publicTestnet=false,kasmailUrl,kasmailArchives=[]}={}){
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
    const links=[
      ['kasmail','k@sMail','<path d="M3 5h18v14H3zM3 6l9 7 9-7"/>'],
      ['kasorbit','KasOrbit','<circle cx="12" cy="12" r="3"/><ellipse cx="12" cy="12" rx="10" ry="5" transform="rotate(-35 12 12)"/>']
    ];
    const symbols=links.map(([route,,icon])=>'<symbol id="'+route+'-icon" viewBox="0 0 24 24">'+icon+'</symbol>').join('');
    html=replaceOnce(html,'<svg class="symbols" aria-hidden="true">','<svg class="symbols" aria-hidden="true">'+symbols);
    const group='<hr class="nav-separator">'+links.map(([route,name])=>
      '<button class="nav-item" data-page="'+route+'"><svg aria-hidden="true"><use href="#'+route+'-icon"/></svg><span>'+name+'</span></button>'
    ).join('');
    html=replaceOnce(html,'</button></nav>','</button>'+group+'</nav>');
    const mailTarget=kasmailUrl||(!publicTestnet?'http://127.0.0.1:4174/':'');
    const mailAction=mailTarget?
      '<a class="app-link" target="_blank" rel="noopener noreferrer" href="'+new URL(mailTarget).origin+'/" data-i18n="openKasmail">Abrir k@sMail ↗</a>'+
      (!kasmailUrl?'<p class="muted" data-i18n="kasmailLocal">Abre a app local do k@sMail neste computador.</p>':
        publicTestnet?'<p class="muted" data-i18n="kasmailHosted">Abre numa nova aba. O piloto pode pedir início de sessão.</p>':''):
      '<p class="muted" data-i18n="kasmailUnavailable">O k@sMail está disponível no ambiente local. Esta versão ainda não tem um endereço público de correio configurado.</p>';
    const previousMailbox=kasmailArchives.length?
      '<details><summary data-i18n="kasmailArchive">Caixas de teste anteriores</summary>'+kasmailArchives.map((url,i)=>
        '<p><a class="app-link" target="_blank" rel="noopener noreferrer" href="'+new URL(url).origin+'/" data-i18n="'+(i===0?'kasmailPrevious':'kasmailLegacy')+'">'+(i===0?'Abrir a caixa de teste anterior ↗':'Abrir a primeira caixa de teste ↗')+'</a></p>').join('')+'</details>':'';
    const orbitGuide=`<article class="surface page-help" aria-labelledby="kasorbit-guide-title">
      <h2 id="kasorbit-guide-title" data-i18n="kasorbitGuideTitle">Como funciona o KasOrbit</h2>
      <p class="page-help-purpose" data-i18n="kasorbitGuidePurpose">O objetivo é dar-te uma alternativa ao Supabase ou Firebase: uma base de dados privada e autenticação por carteira Kaspa, num nó que tu operas. Cada projeto pode usar o seu próprio nó, sem depender de uma base de dados central gerida pela CellCloud.</p>
      <div class="flow-grid">
        <div><h3 data-i18n="kasorbitStepProject">1. Cria um projeto</h3><p data-i18n="kasorbitStepProjectBody">Configura um projeto no teu nó e associa-o à interface que estás a construir.</p></div>
        <div><h3 data-i18n="kasorbitStepDeploy">2. Publica a interface</h3><p data-i18n="kasorbitStepDeployBody">Faz deploy do ZIP do frontend na CellCloud. O ZIP leva a interface e a configuração pública do projeto. A base de dados e as chaves privadas ficam fora do ZIP.</p></div>
        <div><h3 data-i18n="kasorbitStepAccess">3. Autoriza o endereço</h3><p data-i18n="kasorbitStepAccessBody">No KasOrbit, autoriza o endereço da app publicada. Cada utilizador assina com a carteira para aceder aos seus registos.</p></div>
        <div><h3 data-i18n="kasorbitStepManage">4. Gere o acesso</h3><p data-i18n="kasorbitStepManageBody">O dono do projeto pode consultar os dados, fazer backups e revogar o acesso da app.</p></div>
      </div>
      <div class="surface related-app">
        <h3 data-i18n="kasorbitExampleTitle">Exemplo: uma app pública de notas privadas</h3>
        <p data-i18n="kasorbitExampleBody">Publicas o ZIP da app de Notas e partilhas o link. Duas pessoas podem abrir a mesma interface. Depois de entrarem com as respetivas carteiras, cada uma vê e edita apenas as suas notas. Os registos ficam na base de dados do projeto, no teu nó.</p>
      </div>
      <details><summary data-i18n="kasorbitPrivacyTitle">Quem pode ver os dados? Já estão cifrados?</summary><p data-i18n="kasorbitPrivacyBody">No piloto, a ligação da app à API usa HTTPS, e o acesso aos registos é limitado à carteira autenticada. O administrador do projeto pode consultar os registos e os backups. A cifragem da base de dados e dos backups em repouso ainda está por implementar.</p></details>
      <details><summary data-i18n="kasorbitStatusTitle">O que já foi testado?</summary><p data-i18n="kasorbitStatusBody">Validámos a app de Notas localmente na Testnet-10, incluindo o isolamento entre carteiras, backups, revogação e reinício. As próximas fases incluem coleções reutilizáveis, cifragem em repouso e anexos privados.</p></details>
      <details><summary data-i18n="kasorbitVaultTitle">Qual é a diferença entre o KasOrbit e um Cofre?</summary><p data-i18n="kasorbitVaultBody">Um Cofre guarda ficheiros pessoais cifrados. O KasOrbit dá à tua app um lugar onde guardar os dados dos seus utilizadores, como as notas de cada carteira.</p></details>
    </article>`;
    const mailPreview=`<article class="surface related-app">
      <h2 data-i18n="kasmailPreviewTitle">Nova interface</h2>
      <p data-i18n="kasmailPreviewBody">Experimenta a Atividade, a agenda e as categorias com dados de demonstração.</p>
      <a class="app-link" target="_blank" rel="noopener noreferrer" href="https://bananaishere.github.io/kasmail-interface-preview/" data-i18n="openKasmailPreview">Experimentar a nova interface ↗</a>
    </article>`;
    const relatedApps='<section class="page" data-section="kasmail"><div class="page-heading"><div><h1>k@sMail</h1><p data-i18n="kasmailDescription">Correio cifrado entre contas Kaspa.</p></div></div>'+mailPreview+
      '<article class="surface related-app"><h2 data-i18n="kasmailLiveTitle">Enviar e receber correio</h2><p data-i18n="kasmailAccount">Liga a carteira para enviar e receber mensagens. A rede é a que selecionares na extensão.</p>'+mailAction+previousMailbox+'</article></section>'+
      `<section class="page" data-section="kasorbit"><div class="page-heading"><div><h1>KasOrbit</h1><p class="orbit-placeholder" data-i18n="kasorbitDescription">O backend privado das tuas apps, num nó que controlas.</p></div></div><div id="operations-kasorbit"></div>${publicTestnet?'<article class="surface related-app"><h2 data-i18n="kasorbitPublicTitle">Guia público · piloto local</h2><p data-i18n="kasorbitPublicBody">A criação de projetos e a app de Notas estão disponíveis no piloto local da Testnet-10.</p></article>':''}${orbitGuide}</section>`;
    html=html.replace(/(<section class="page" data-section="guide">[\s\S]*?<\/section>)/,'$1'+relatedApps);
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
