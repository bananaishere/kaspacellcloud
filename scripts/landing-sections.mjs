export const PUBLIC_EXPLORER_EXAMPLE='https://kaspacell.cloud/files.html#Teste%20Banana%20Cloudflare~c1.EVtQBVnMjtjw2mx-DHsRMCK67POd9OoJR2OeUVeCHd3zB_JLdmoDMqSKkrJx5f-WQ4Xn5y8TXNetx-H5PlhvnZMBFzxNU3sj8oExdC915aFqIM8UrEltT-7UYbWMx1aSM2QAABxjZWxsY2xvdWQtYmFuYW5hLmR1Y2tkbnMub3JnepveGQ';

export const landingSections=`
<div class="landing-sections">
  <article class="surface landing-section landing-network" aria-labelledby="landing-network-title">
    <div class="landing-section-copy">
      <span class="node-setup-symbol"><svg aria-hidden="true"><use href="#nodes"/></svg></span>
      <h2 id="landing-network-title" data-en="Storage nodes keep your links available.">Os nós de armazenamento mantêm os teus links disponíveis.</h2>
      <p data-en="Community-run CellCloud storage nodes provide space for the cells that make up each publication. A link opens while reachable storage nodes hold the cells needed to recover the content.">Os nós de armazenamento CellCloud, operados pela comunidade, disponibilizam espaço para as células de cada publicação. O link abre enquanto houver nós de armazenamento acessíveis com as células necessárias à recuperação.</p>
      <button class="secondary" type="button" data-go="nodes" data-en="View nodes">Consultar nós</button>
    </div>
    <div class="landing-network-status">
      <div class="surface-title"><h3 data-en="Storage node availability">Disponibilidade dos nós de armazenamento</h3><span class="status-badge">Testnet-10</span></div>
      <div id="landing-live-network" hidden>
        <div class="node-metrics">
          <div><strong id="landing-online">—</strong><span data-en="Storage nodes online">Nós de armazenamento ativos</span></div>
          <div><strong id="landing-ready">—</strong><span data-en="Accepting new uploads">Aceitam novos uploads</span></div>
        </div>
        <p id="landing-network-status" class="muted" role="status"></p>
      </div>
      <p id="landing-local-network" data-en="Open Nodes to check which operators are online and which accept uploads.">Abre Nós para consultar os operadores ativos e saber quais aceitam uploads.</p>
    </div>
  </article>

  <article class="surface landing-section landing-files" aria-labelledby="landing-files-title">
    <div class="landing-section-copy">
      <span class="node-setup-symbol"><svg aria-hidden="true"><use href="#library"/></svg></span>
      <h2 id="landing-files-title" data-en="Share files by link.">Partilha ficheiros por link.</h2>
      <p data-en="Open images, PDFs, compatible videos and ZIP folders in the explorer. The browser verifies the recovered content, and visitors can download the original.">Abre imagens, PDFs, vídeos compatíveis e pastas ZIP no explorador. O navegador verifica o conteúdo recuperado e quem recebe o link pode descarregar o original.</p>
      <button class="secondary" type="button" data-go="showcase" data-en="See examples in the Showcase">Ver exemplos na Vitrine</button>
    </div>
    <figure class="landing-example">
      <img src="/landing/explorer-example.png" width="1150" height="816" alt="" loading="lazy" decoding="async">
      <figcaption data-en="The CellCloud explorer with a verified public image.">O explorador CellCloud com uma imagem pública verificada.</figcaption>
    </figure>
  </article>

  <article class="surface landing-section landing-apps" aria-labelledby="landing-apps-title">
    <div class="landing-section-copy">
      <span class="node-setup-symbol"><svg aria-hidden="true"><use href="#grid"/></svg></span>
      <h2 id="landing-apps-title" data-en="Publish a site or app.">Publica um site ou uma app.</h2>
      <p data-en="Upload a compiled frontend ZIP with index.html at its root. When you authorise a new version, the stable link points to that version. Sites open in an isolated viewer.">Carrega o ZIP do frontend compilado com index.html na raiz. Quando autorizas uma nova versão, o link estável passa a apontar para essa versão. Os sites abrem num visualizador isolado.</p>
      <button class="secondary" type="button" data-go="applications" data-en="Explore Apps">Explorar Apps</button>
    </div>
    <div class="landing-kasmail">
      <div class="landing-product-title">
        <img src="/landing/kasmail-symbol.png" width="56" height="56" alt="" loading="lazy">
        <div><span class="status-badge" data-en="In preparation">Em preparação</span><h3>k@sMail</h3></div>
      </div>
      <p data-en="Our first planned app built entirely around CellCloud services. Its public frontend can keep the same address as the interface evolves.">A primeira app planeada para usar os serviços da CellCloud de ponta a ponta. O endereço público mantém-se à medida que a interface evolui.</p>
      <div class="landing-version-example">
        <span data-en="Example">Exemplo</span>
        <div><span data-en="Version 1">Versão 1</span><span aria-hidden="true">→</span><strong data-en="Version 2">Versão 2</strong></div>
        <span data-en="Same stable link">O mesmo link estável</span>
      </div>
    </div>
  </article>

  <article class="surface landing-section landing-orbit" aria-labelledby="landing-orbit-title">
    <div class="landing-section-copy">
      <span class="node-setup-symbol"><svg aria-hidden="true"><use href="#kasorbit-icon"/></svg></span>
      <h2 id="landing-orbit-title" data-en="A public app with private data.">Uma app pública com dados privados.</h2>
      <p data-en="KasOrbit is the private database layer for apps. In the k@sMail pilot, each person can open their encrypted drafts and calendar with their own wallet and recovery key. Mail delivery uses compatible mail nodes.">O KasOrbit é a base de dados privada das apps. No ensaio do k@sMail, cada pessoa abre a agenda e os rascunhos cifrados com a sua carteira e chave de recuperação. A entrega de mensagens usa nós de correio compatíveis.</p>
      <button class="secondary" type="button" data-go="kasorbit" data-en="See KasOrbit">Conhecer o KasOrbit</button>
    </div>
    <ol class="landing-flow" aria-label="k@sMail e KasOrbit">
      <li><span class="node-setup-symbol"><svg aria-hidden="true"><use href="#grid"/></svg></span><span><strong data-en="Public link">Link público</strong><small data-en="The k@sMail interface is published in Apps.">A interface do k@sMail é publicada em Apps.</small></span></li>
      <li><span class="node-setup-symbol"><svg aria-hidden="true"><use href="#wallet"/></svg></span><span><strong data-en="App in your browser">App no navegador</strong><small data-en="Your own wallet and recovery key.">A tua carteira e chave de recuperação.</small></span></li>
      <li><span class="node-setup-symbol"><svg aria-hidden="true"><use href="#vault-icon"/></svg></span><span><strong data-en="Private node">Nó privado</strong><small data-en="KasOrbit stores encrypted drafts and calendar records.">O KasOrbit guarda rascunhos e registos da agenda cifrados.</small></span></li>
    </ol>
  </article>

  <article class="surface landing-vaults" aria-labelledby="landing-vaults-title">
    <span class="node-setup-symbol"><svg aria-hidden="true"><use href="#vault-icon"/></svg></span>
    <div><h2 id="landing-vaults-title" data-en="Vaults">Cofres</h2><p data-en="Test encrypted storage with KasWare and a password on Testnet-10.">Testa o armazenamento cifrado com KasWare e palavra-passe na Testnet-10.</p></div>
    <button class="secondary" type="button" data-go="vaults" data-en="See Vaults">Conhecer os Cofres</button>
  </article>

  <article class="surface landing-section landing-showcase" aria-labelledby="landing-showcase-title">
    <div class="landing-section-copy">
      <span class="node-setup-symbol"><svg aria-hidden="true"><use href="#grid"/></svg></span>
      <h2 id="landing-showcase-title" data-en="Real publications, already online.">Publicações reais, já online.</h2>
      <p data-en="Published by the community and listed in the Showcase. Each link opens verified public content served by CellCloud storage nodes.">Publicadas pela comunidade e listadas na Vitrine. Cada link abre conteúdo público verificado, servido pelos nós de armazenamento CellCloud.</p>
      <button class="secondary" type="button" data-go="showcase" data-en="See the Showcase">Ver a Vitrine</button>
    </div>
    <div id="landing-showcase" class="showcase-grid landing-showcase-grid" hidden></div>
  </article>
</div>`;
