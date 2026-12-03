import {useContext} from 'react';
import {uiReact as React,LanguageContext} from './ui-language.jsx';
import {
  ArrowRight,
  BookOpen,
  Boxes,
  CircleCheck,
  Database,
  ExternalLink,
  FileCheck2,
  Fingerprint,
  GitBranch,
  HardDrive,
  Layers,
  Link2,
  LockKeyhole,
  Network,
  RefreshCw,
  ShieldCheck,
  TriangleAlert,
  Wallet
} from 'lucide-react';

function Icon({children,className=''}) {
  return <span className={'guide-icon '+className} aria-hidden="true">{children}</span>;
}

function Callout({tone='note',title,children}) {
  return <aside className={'guide-callout is-'+tone}>{title&&<strong>{title}</strong>}<div>{children}</div></aside>;
}

export function GuidePage() {
  const language=useContext(LanguageContext);
  const en=language==='en';
  const t=(pt,english)=>en?english:pt;
  const operatorOnly=typeof window!=='undefined'&&window.CELLCLOUD_CONFIG?.communityTestnet===true;
  const whitepaperUrl='/whitepaper.html'+(en?'?lang=en':'');

  return <div className="guide-page">
    <header className="guide-hero">
      <div className="guide-hero-copy">
        <span className="eyebrow">CELLCLOUD / EXPLAINED</span>
        <h1>{t('Como funciona','How it works')}</h1>
        <p>{t('Do ficheiro ao link verificável: o que a app faz, o que os nós guardam, onde entra a Kaspa e o que a tua carteira assina.','From file to verifiable link: what the app does, what nodes store, where Kaspa fits and what your wallet signs.')}</p>
        <div className="guide-badges">
          <span className="status-badge">Testnet-10</span>
          <span className="status-badge">P2P</span>
          <span className="status-badge">{t('Mainnet desativada','Mainnet disabled')}</span>
          <span className="status-badge">MIT / {t('Código aberto','Open source')}</span>
        </div>
      </div>
      <aside className="guide-principle-card">
        <span className="eyebrow">{t('A REGRA MAIS IMPORTANTE','THE MOST IMPORTANT RULE')}</span>
        <strong>{t('A Kaspa não guarda o teu ficheiro.','Kaspa does not store your file.')}</strong>
        <p>{t('Os bytes ficam nos nós de armazenamento CellCloud. A transação Kaspa regista o compromisso do manifesto e o pagamento do protocolo.','The bytes stay on CellCloud storage nodes. The Kaspa transaction records the manifest commitment and the protocol payment.')}</p>
      </aside>
    </header>

    <section className="guide-section" aria-labelledby="guide-idea">
      <div className="guide-section-heading">
        <span className="eyebrow">01 / {t('A IDEIA','THE IDEA')}</span>
        <h2 id="guide-idea">{t('Três camadas, uma identidade de conteúdo.','Three layers, one content identity.')}</h2>
        <p>{t('Cada publicação combina armazenamento distribuído, verificação criptográfica e liquidação na Kaspa. Nenhuma destas camadas substitui as outras.','Every publication combines distributed storage, cryptographic verification and Kaspa settlement. None of these layers replaces the others.')}</p>
      </div>
      <div className="guide-principles">
        <article className="surface guide-card">
          <Icon><FileCheck2 size={22}/></Icon>
          <h3>{t('Conteúdo endereçado por hash','Content addressed by hash')}</h3>
          <p>{t('O ficheiro é dividido, o manifesto é calculado por SHA-256 e cada recurso tem hashes próprios. O identificador muda quando o conteúdo muda.','The file is split, the manifest is computed with SHA-256, and every resource has its own hashes. The identifier changes when the content changes.')}</p>
        </article>
        <article className="surface guide-card">
          <Icon><Boxes size={22}/></Icon>
          <h3>{t('Células com redundância','Cells with redundancy')}</h3>
          <p>{t('Cada faixa é codificada em 30 células de 128 KiB: 10 de dados e 20 de paridade. Dez posições válidas bastam para reconstruir.','Each stripe is encoded into 30 cells of 128 KiB: 10 data and 20 parity. Ten valid positions are enough to reconstruct.')}</p>
        </article>
        <article className="surface guide-card">
          <Icon><Link2 size={22}/></Icon>
          <h3>{t('Kaspa para pagar e comprometer','Kaspa to pay and commit')}</h3>
          <p>{t('A rede confirma o pagamento e o compromisso do manifesto. A autoria é uma assinatura separada que ativa o link estável.','The network confirms the payment and the manifest commitment. Authorship is a separate signature that activates the stable link.')}</p>
        </article>
      </div>
    </section>

    <section className="guide-section" aria-labelledby="guide-path">
      <div className="guide-section-heading">
        <span className="eyebrow">02 / {t('O PERCURSO','THE PATH')}</span>
        <h2 id="guide-path">{t('O que acontece quando publicas.','What happens when you publish.')}</h2>
        <p>{t('O fluxo é sequencial. Assinar nunca envia; confirmar o envio é um passo distinto; a autoria vem depois do pagamento confirmado.','The flow is sequential. Signing never submits; confirming submission is a separate step; authorship comes after the confirmed payment.')}</p>
      </div>
      <ol className="guide-timeline">
        <li>
          <span className="guide-step-number">01</span>
          <div><h3>{t('Escolher e inspecionar','Choose and inspect')}</h3><p>{t('O browser lê o ficheiro local e, num ZIP, verifica a estrutura, os caminhos e o conteúdo expandido. Nada é enviado nesta fase.','The browser reads the local file and, for a ZIP, checks the structure, paths and expanded content. Nothing is uploaded at this stage.')}</p></div>
        </li>
        <li>
          <span className="guide-step-number">02</span>
          <div><h3>{t('Calcular o plano','Calculate the tier')}</h3><p>{t('O plano P2P segue o tamanho enviado. Num ZIP, conta o arquivo. Num Cofre, conta o envelope cifrado. A app mostra o preço, a taxa de rede e a divisão 90/10 antes de pedir uma assinatura.','The P2P tier uses the uploaded size. For a ZIP, it uses the archive. For a Vault, it uses the encrypted envelope. The app shows the price, network fee and 90/10 split before requesting a signature.')}</p></div>
        </li>
        <li>
          <span className="guide-step-number">03</span>
          <div><h3>{t('Dividir e codificar','Split and encode')}</h3><p>{t('O ficheiro é processado em faixas de até 1,25 MiB. Cada faixa produz 30 células de 128 KiB com Reed–Solomon 10+20.','The file is processed in stripes of up to 1.25 MiB. Each stripe produces 30 cells of 128 KiB with Reed–Solomon 10+20.')}</p></div>
        </li>
        <li>
          <span className="guide-step-number">04</span>
          <div><h3>{t('Guardar e verificar','Store and verify')}</h3><p>{t('O nó confirma cada célula por tamanho e SHA-256, guarda o manifesto e devolve provas. A app compara a raiz Merkle e o SHA-256 final antes de considerar o upload completo.','The node confirms every cell by size and SHA-256, stores the manifest and returns proofs. The app compares the Merkle root and final SHA-256 before treating the upload as complete.')}</p></div>
        </li>
        <li>
          <span className="guide-step-number">05</span>
          <div><h3>{t('Rever o pagamento','Review the payment')}</h3><p>{t('Vês o plano, o total, a taxa, os destinos e o manifesto. A revisão tem validade curta e é recalculada se os dados da rede mudarem.','You see the tier, total, fee, recipients and manifest. The review has a short validity and is recalculated if network data changes.')}</p></div>
        </li>
        <li>
          <span className="guide-step-number">06</span>
          <div><h3>{t('Assinar, enviar e confirmar','Sign, submit and confirm')}</h3><p>{t('A carteira assina sem enviar. Só depois de uma confirmação explícita a transação é submetida. A app acompanha a confirmação da mesma transação e não repete pagamentos.','The wallet signs without submitting. Only after explicit confirmation is the transaction submitted. The app tracks the same transaction and does not repeat payments.')}</p></div>
        </li>
        <li>
          <span className="guide-step-number">07</span>
          <div><h3>{t('Assinar a autoria','Sign authorship')}</h3><p>{t('Uma mensagem KIP-5 liga o autor, o manifesto e a revisão. O link estável passa a apontar para a versão ativa. Sem esta assinatura, a versão anterior mantém-se pública.','A KIP-5 message binds the author, manifest and revision. The stable link then points to the active version. Without this signature, the previous version remains public.')}</p></div>
        </li>
      </ol>
    </section>

    <section className="guide-section" aria-labelledby="guide-where">
      <div className="guide-section-heading">
        <span className="eyebrow">03 / {t('ONDE ENCAIXA','WHERE IT FITS')}</span>
        <h2 id="guide-where">{t('Quatro peças, uma publicação verificável.','Four pieces, one verifiable publication.')}</h2>
        <p>{t('O browser prepara e verifica, os nós guardam as células, a Kaspa liquida e compromete, e a carteira dá identidade e consentimento. Nenhuma peça substitui as outras.','The browser prepares and verifies, nodes store the cells, Kaspa settles and commits, and the wallet provides identity and consent. No piece replaces the others.')}</p>
      </div>
      <div className="guide-where-grid is-four">
        <article className="surface guide-where-card">
          <Icon><HardDrive size={22}/></Icon>
          <span className="eyebrow">BROWSER</span>
          <h3>{t('Prepara e verifica','Prepares and verifies')}</h3>
          <ul>
            <li>{t('Lê o ficheiro e calcula hashes.','Reads the file and computes hashes.')}</li>
            <li>{t('Cifra Cofres e guarda fatores só em memória.','Encrypts Vaults and keeps factors only in memory.')}</li>
            <li>{t('Nunca recebe a seed ou a chave privada da carteira.','Never receives the wallet seed or private key.')}</li>
          </ul>
        </article>
        <article className="surface guide-where-card">
          <Icon><Database size={22}/></Icon>
          <span className="eyebrow">CELLCLOUD NODE</span>
          <h3>{t('Guarda as células','Stores the cells')}</h3>
          <ul>
            <li>{t('Mantém células de 128 KiB, manifestos e recibos.','Keeps 128 KiB cells, manifests and receipts.')}</li>
            <li>{t('Confirma tamanho, SHA-256 e provas Merkle.','Confirms size, SHA-256 and Merkle proofs.')}</li>
            <li>{t('Tem uma identidade Ed25519 própria, separada da carteira.','Has its own Ed25519 identity, separate from the wallet.')}</li>
          </ul>
        </article>
        <article className="surface guide-where-card">
          <Icon><Network size={22}/></Icon>
          <span className="eyebrow">KASPA TESTNET-10</span>
          <h3>{t('Liquida e compromete','Settles and commits')}</h3>
          <ul>
            <li>{t('Confirma o pagamento e a taxa de rede.','Confirms the payment and network fee.')}</li>
            <li>{t('Inclui o compromisso do manifesto na transação.','Includes the manifest commitment in the transaction.')}</li>
            <li>{t('Não guarda os bytes do ficheiro.','Does not store the file bytes.')}</li>
          </ul>
        </article>
        <article className="surface guide-where-card">
          <Icon><Wallet size={22}/></Icon>
          <span className="eyebrow">{t('CARTEIRA','WALLET')}</span>
          <h3>{t('Identifica e autoriza','Identifies and authorises')}</h3>
          <ul>
            <li>{t('Identifica a conta e a rede Testnet-10.','Identifies the account and Testnet-10 network.')}</li>
            <li>{t('Assina o pagamento e as mensagens de autoria.','Signs the payment and authorship messages.')}</li>
            <li>{t('A app nunca recebe a seed nem a chave privada.','The app never receives the seed or private key.')}</li>
          </ul>
        </article>
      </div>
      <h3 className="guide-subheading">{t('O que assinas, e porquê','What you sign, and why')}</h3>
      <div className="guide-price-table-wrap guide-signature-wrap">
        <table className="guide-price-table guide-signature-table">
          <caption>{t('Assinaturas da carteira','Wallet signatures')}</caption>
          <thead><tr><th>{t('Ação','Action')}</th><th>{t('O que é assinado','What is signed')}</th><th>{t('Para quê','Why')}</th><th>{t('O que não faz','What it does not do')}</th></tr></thead>
          <tbody>
            <tr><td>{t('Ligar carteira','Connect wallet')}</td><td>{t('Nada. A extensão só identifica a conta e a rede.','Nothing. The extension only identifies the account and network.')}</td><td>{t('Confirma que estás na Testnet-10 e qual é a chave pública.','Confirms you are on Testnet-10 and which public key is in use.')}</td><td>{t('Não move fundos nem prova autoria.','Does not move funds or prove authorship.')}</td></tr>
            <tr><td>{t('Pagamento','Payment')}</td><td>{t('Transação Kaspa com SIGHASH_ALL: total, taxa e destinos.','Kaspa transaction with SIGHASH_ALL: total, fee and recipients.')}</td><td>{t('Autoriza o pagamento do plano escolhido.','Authorises the payment for the chosen tier.')}</td><td>{t('Assinar não envia. O envio é uma confirmação separada.','Signing does not submit. Submission is a separate confirmation.')}</td></tr>
            <tr><td>{t('Autoria / versão','Authorship / version')}</td><td>{t('Mensagem KIP-5 com autor, manifesto e revisão.','KIP-5 message with author, manifest and revision.')}</td><td>{t('Ativa o link estável e reserva UPDATE/ROLLBACK ao autor.','Activates the stable link and reserves UPDATE/ROLLBACK to the author.')}</td><td>{t('Não paga, não envia transação e não altera o conteúdo.','Does not pay, submit a transaction or change the content.')}</td></tr>
            <tr><td>{t('Acesso ao nó','Node access')}</td><td>{t('Desafio assinado pela carteira.','Challenge signed by the wallet.')}</td><td>{t('Autoriza uploads públicos dentro dos limites do operador.','Authorises public uploads within the operator limits.')}</td><td>{t('Não é pagamento nem prova de retenção.','Is not a payment or proof of retention.')}</td></tr>
            <tr><td>{t('Cofre','Vault')}</td><td>{t('Assinatura KIP-5 para derivar a chave.','KIP-5 signature used to derive the key.')}</td><td>{t('Combina carteira + palavra-passe para cifrar e abrir.','Combines wallet + password to encrypt and open.')}</td><td>{t('Não envia dados nem paga. Sem os dois fatores não há recuperação.','Does not upload data or pay. Without both factors there is no recovery.')}</td></tr>
          </tbody>
        </table>
      </div>
      <div className="guide-kaspa-split">
        <article className="surface guide-where-card">
          <Icon><Database size={22}/></Icon>
          <span className="eyebrow">{t('O NÓ VÊ','THE NODE SEES')}</span>
          <h3>{t('Ficheiros públicos, metadados e carteira','Public files, metadata and wallet')}</h3>
          <ul>
            <li>{t('Bytes, nomes, tamanhos, hashes e datas dos ficheiros públicos.','Bytes, names, sizes, hashes and timestamps of public files.')}</li>
            <li>{t('A carteira que autoriza o upload e o endereço de pagamento.','The wallet that authorises the upload and the payment address.')}</li>
            <li>{t('Endereço IP, pedidos e horários da ligação.','IP address, requests and connection times.')}</li>
            <li>{t('Num Cofre: conteúdo cifrado, tamanho e carteira; não a palavra-passe.','In a Vault: encrypted content, size and wallet; not the password.')}</li>
          </ul>
        </article>
        <article className="surface guide-where-card">
          <Icon><Wallet size={22}/></Icon>
          <span className="eyebrow">{t('O DEPLOYER EXPÕE','THE DEPLOYER EXPOSES')}</span>
          <h3>{t('Conteúdo público, carteira e link','Public content, wallet and link')}</h3>
          <ul>
            <li>{t('O conteúdo e o link ficam públicos para quem os tiver.','Content and link become public to anyone who has them.')}</li>
            <li>{t('A chave pública da carteira e a transação de pagamento.','The wallet public key and the payment transaction.')}</li>
            <li>{t('Os nós escolhidos e os metadados técnicos da publicação.','The selected nodes and the publication’s technical metadata.')}</li>
            <li>{t('Num Cofre: o blob cifrado e o tamanho; a chave nunca sai do browser.','In a Vault: the encrypted blob and size; the key never leaves the browser.')}</li>
          </ul>
        </article>
      </div>
      <Callout tone="note" title={t('Proteções atuais e o que falta','Current protections and what is missing')}>
        <ul>
          <li>{t('Já existe: quotas, admissão assinada por carteira, identidade Ed25519, verificação SHA-256/Merkle e assinaturas explícitas.','Already present: quotas, wallet-signed admission, Ed25519 identity, SHA-256/Merkle verification and explicit signatures.')}</li>
          <li>{t('O operador pode desativar uploads, limitar a quota, bloquear carteiras, remover uma publicação e correr em modo privado ou só leitura.','The operator can disable uploads, limit the quota, block wallets, remove a publication and run private or read-only.')}</li>
          <li>{t('Ainda não existe: retenção garantida, cobertura PoR contínua 24/7, recompensa automática, moderação global e ocultação do IP. A amostragem PoR agendada já existe.','Not yet present: guaranteed retention, continuous 24/7 PoR coverage, automatic rewards, global moderation and IP hiding. Scheduled PoR sampling exists.')}</li>
        </ul>
      </Callout>
      <div className="guide-kaspa-split">
        <Callout tone="note" title={t('O que a Kaspa resolve','What Kaspa solves')}>
          <ul>
            <li>{t('Liquida o pagamento em tKAS e regista destinos e taxa.','Settles the tKAS payment and records recipients and fee.')}</li>
            <li>{t('Inclui um compromisso do manifesto na transação.','Includes a manifest commitment in the transaction.')}</li>
            <li>{t('Dá uma prova pública de controlo da chave do autor.','Gives a public proof of control of the author key.')}</li>
            <li>{t('Permite verificar o link estável sem uma conta central.','Lets anyone verify the stable link without a central account.')}</li>
          </ul>
        </Callout>
        <Callout tone="warning" title={t('O que a Kaspa não resolve','What Kaspa does not solve')}>
          <ul>
            <li>{t('Não guarda os bytes nem as células.','Does not store bytes or cells.')}</li>
            <li>{t('Não garante retenção contínua, cobertura PoR contínua ou disponibilidade futura.','Does not guarantee continuous retention, continuous PoR coverage or future availability.')}</li>
            <li>{t('Não paga automaticamente os operadores.','Does not pay operators automatically.')}</li>
            <li>{t('Não torna públicos os Cofres nem privadas as publicações públicas.','Does not make Vaults public or public publications private.')}</li>
            <li>{t('Não substitui uma auditoria independente nem ativa a mainnet.','Does not replace an independent audit or enable mainnet.')}</li>
          </ul>
        </Callout>
      </div>
      <Callout tone="warning" title={t('Não confundir','Do not confuse')}>
        <p>{t('Uma transação confirmada prova que o pagamento foi aceite. Não prova, por si só, que um operador vai guardar o conteúdo para sempre. A amostragem PoR, o monitor agendado e as rondas já existem; a retenção contínua garantida e a remuneração automática não.','A confirmed transaction proves the payment was accepted. It does not, by itself, prove that an operator will keep the content forever. PoR sampling, the scheduled monitor and rounds exist; guaranteed continuous retention and automatic rewards do not.')}</p>
      </Callout>
    </section>

    <section className="guide-section" aria-labelledby="guide-types">
      <div className="guide-section-heading">
        <span className="eyebrow">04 / {t('TIPOS DE CONTEÚDO','CONTENT TYPES')}</span>
        <h2 id="guide-types">{t('Site, ficheiro ou pasta.','Site, file or folder.')}</h2>
        <p>{t('A presença de index.html na raiz do ZIP decide se o conteúdo abre como site ou como explorador de ficheiros.','The presence of index.html at the ZIP root decides whether the content opens as a site or as a file explorer.')}</p>
      </div>
      <div className="guide-types-grid">
        <article className="surface guide-type-card">
          <Icon><BookOpen size={22}/></Icon>
          <span className="status-badge">{t('SITE / APP','SITE / APP')}</span>
          <h3>index.html {t('na raiz','at the root')}</h3>
          <p>{t('O frontend compilado abre num visualizador isolado, numa origem própria por publicação. O código não tem acesso à carteira, ao token do operador ou aos fatores dos Cofres.','The compiled frontend opens in an isolated viewer, on its own origin per publication. The code cannot access the wallet, the operator token or Vault factors.')}</p>
          <ul>
            <li>{t('HTML, CSS, módulos ES, imagens, JSON e navegação SPA.','HTML, CSS, ES modules, images, JSON and SPA navigation.')}</li>
            <li>{t('CSP sandbox, nosniff e recursos apenas do bundle verificado.','CSP sandbox, nosniff and resources only from the verified bundle.')}</li>
            <li>{t('APIs externas por CORS continuam fora da verificação Merkle.','External APIs over CORS remain outside Merkle verification.')}</li>
          </ul>
        </article>
        <article className="surface guide-type-card">
          <Icon><Layers size={22}/></Icon>
          <span className="status-badge">{t('FICHEIROS / DRIVE','FILES / DRIVE')}</span>
          <h3>ZIP {t('sem index.html','without index.html')}</h3>
          <p>{t('O conteúdo abre no explorador CellCloud, com lista pesquisável, pré-visualização e download do ZIP original reconstruído.','The content opens in the CellCloud explorer, with a searchable list, previews and download of the reconstructed original ZIP.')}</p>
          <ul>
            <li>{t('Imagens, vídeo/áudio compatível, texto UTF-8 e PDF.','Images, compatible video/audio, UTF-8 text and PDF.')}</li>
            <li>{t('PDF até 32 MiB, 1.000 páginas e 8 milhões de pixels por canvas.','PDF up to 32 MiB, 1,000 pages and 8 million pixels per canvas.')}</li>
            <li>{t('HTML, JavaScript e SVG não são executados no explorador.','HTML, JavaScript and SVG are not executed in the explorer.')}</li>
          </ul>
        </article>
      </div>
    </section>

    <section className="guide-section" aria-labelledby="guide-versions">
      <div className="guide-section-heading">
        <span className="eyebrow">05 / {t('LINKS E VERSÕES','LINKS AND VERSIONS')}</span>
        <h2 id="guide-versions">{t('Um endereço, várias revisões assinadas.','One address, many signed revisions.')}</h2>
        <p>{t('O link estável mantém-se; a revisão ativa muda. Cada mudança é uma mensagem assinada e verificável, não uma substituição silenciosa.','The stable link stays the same; the active revision changes. Every change is a signed, verifiable message, not a silent replacement.')}</p>
      </div>
      <div className="guide-version-flow">
        <article className="surface guide-version-card"><span className="status-badge">CREATE</span><h3>{t('Revisão 1','Revision 1')}</h3><p>{t('O autor assina o primeiro manifesto e a raiz original.','The author signs the first manifest and original root.')}</p></article>
        <ArrowRight className="guide-version-arrow" size={22} aria-hidden="true"/>
        <article className="surface guide-version-card"><span className="status-badge">UPDATE</span><h3>{t('Revisão 2','Revision 2')}</h3><p>{t('Novo upload, novo pagamento e uma nova assinatura do mesmo autor.','New upload, new payment and a new signature from the same author.')}</p></article>
        <ArrowRight className="guide-version-arrow" size={22} aria-hidden="true"/>
        <article className="surface guide-version-card"><span className="status-badge">ROLLBACK</span><h3>{t('Revisão 3','Revision 3')}</h3><p>{t('Reaponta para uma versão já paga do histórico, sem novo pagamento.','Points back to an already paid version in the history, with no new payment.')}</p></article>
      </div>
      <div className="guide-version-rules">
        <div><strong>{t('Quem pode atualizar','Who can update')}</strong><span>{t('Apenas a carteira autora da publicação original.','Only the wallet that authored the original publication.')}</span></div>
        <div><strong>{t('O que o link contém','What the link contains')}</strong><span>{t('Raiz original, chave pública do autor e peers com identidade fixada.','Original root, author public key and peers with pinned identity.')}</span></div>
        <div><strong>{t('Limite de histórico','History limit')}</strong><span>{t('128 revisões por aplicação e 128 aplicações por nó.','128 revisions per application and 128 applications per node.')}</span></div>
        <div><strong>{t('Se a autoria falhar','If authorship fails')}</strong><span>{t('O pagamento fica guardado; a versão anterior continua ativa. Retoma em Pendentes sem pagar outra vez.','The payment is kept; the previous version stays active. Resume from Pending without paying again.')}</span></div>
      </div>
    </section>

    <section className="guide-section" aria-labelledby="guide-payment">
      <div className="guide-section-heading">
        <span className="eyebrow">06 / {t('CARTEIRA E PAGAMENTO','WALLET AND PAYMENT')}</span>
        <h2 id="guide-payment">{t('Assinar não é enviar.','Signing is not submitting.')}</h2>
        <p>{t('O fluxo separa revisão, assinatura, envio e confirmação. Cada passo tem uma consequência diferente e pode ser retomado sem duplicar a transação.','The flow separates review, signature, submission and confirmation. Each step has a different consequence and can be resumed without duplicating the transaction.')}</p>
      </div>
      <div className="guide-payment-grid">
        <article className="surface guide-payment-card">
          <Icon><Wallet size={22}/></Icon>
          <h3>{t('Carteiras suportadas','Supported wallets')}</h3>
          <p>{t('KasWare, Kastle e Kaspire em Testnet-10. A app nunca pede a seed e não usa funções de envio direto.','KasWare, Kastle and Kaspire on Testnet-10. The app never asks for a seed and does not use direct-send functions.')}</p>
          <div className="guide-wallet-list"><span>KasWare</span><span>Kastle</span><span>Kaspire</span></div>
        </article>
        <article className="surface guide-payment-card">
          <Icon><CircleCheck size={22}/></Icon>
          <h3>{t('Confirmação','Confirmation')}</h3>
          <p>{t('A transação só é considerada confirmada quando o ID aparece numa cadeia aceite e passam pelo menos 10 blocos. Isto é uma política do piloto, não finalidade económica.','A transaction is only considered confirmed when its ID appears in an accepted chain and at least 10 blocks follow. This is a pilot policy, not economic finality.')}</p>
        </article>
        <article className="surface guide-payment-card">
          <Icon><RefreshCw size={22}/></Icon>
          <h3>{t('Retoma sem repetir','Resume without repeating')}</h3>
          <p>{t('Se fechares a janela, o recibo e o rascunho ficam guardados. Volta com a mesma carteira e nó; a app reutiliza a transação existente.','If you close the window, the receipt and draft are saved. Return with the same wallet and node; the app reuses the existing transaction.')}</p>
        </article>
      </div>
      <div className="guide-price-table-wrap">
        <table className="guide-price-table">
          <caption>{t('Planos de publicação (tKAS, mais taxa de rede)','Publication tiers (tKAS, plus network fee)')}</caption>
          <thead><tr><th>{t('Plano','Tier')}</th><th>{t('Tamanho','Size')}</th><th>{t('Preço','Price')}</th></tr></thead>
          <tbody>
            <tr><td>Micro</td><td>≤ 5 MiB</td><td>50</td></tr>
            <tr><td>Standard</td><td>≤ 50 MiB</td><td>100</td></tr>
            <tr><td>Heavy</td><td>≤ 500 MiB</td><td>250</td></tr>
            <tr><td>Super Heavy</td><td>≤ 1 GiB</td><td>500</td></tr>
            <tr><td>Enterprise</td><td>≤ 2 GiB</td><td>800</td></tr>
            <tr><td>Enterprise Plus</td><td>≤ 5 GiB</td><td>{t('800 + 200/GiB acima de 2 GiB','800 + 200/GiB above 2 GiB')}</td></tr>
            <tr><td>UPDATE</td><td>{t('por faixa de tamanho','by size band')}</td><td>{t('desde 10','from 10')}</td></tr>
          </tbody>
        </table>
        <p className="guide-table-note">{t('Divisão fixa: 90% para a pool, 10% para a plataforma, mais a taxa de rede. A pool de Testnet-10 é distribuída por rondas depois de provas PoR; não é um contrato de remuneração automática. Publicar no teu próprio nó privado é gratuito.','Fixed split: 90% to the pool, 10% to the platform, plus the network fee. The Testnet-10 pool is distributed in rounds after PoR proofs; it is not an automatic node-reward contract. Publishing to your own private node is free.')}</p>
      </div>
    </section>

    <section className="guide-section" aria-labelledby="guide-nodes">
      <div className="guide-section-heading">
        <span className="eyebrow">07 / {t('NÓS DE ARMAZENAMENTO E REDE','STORAGE NODES AND NETWORK')}</span>
        <h2 id="guide-nodes">{t('Quem mantém o link disponível.','Who keeps the link available.')}</h2>
        <p>{t('Os operadores da comunidade disponibilizam armazenamento. Um nó ativo responde a um handshake assinado; isso não é uma garantia de retenção permanente.','Community operators provide storage. An active node answers a signed handshake; that is not a guarantee of permanent retention.')}</p>
      </div>
      <div className="guide-limit-grid guide-node-role">
        <div><strong>{t('O que faz','What it does')}</strong><span>{t('Recebe células de 128 KiB, confirma tamanho e SHA-256, guarda manifestos e recibos, responde a leituras e pode replicar para peers configurados.','Receives 128 KiB cells, confirms size and SHA-256, stores manifests and receipts, answers reads and can replicate to configured peers.')}</span></div>
        <div><strong>{t('Como se liga','How it connects')}</strong><span>{t('O operador instala o nó, escolhe pasta e quota, configura WSS/TLS e a origem exata da app, inicia, verifica o nodeId e publica o registo no GitHub.','The operator installs the node, chooses a folder and quota, configures WSS/TLS and the exact app origin, starts it, checks the nodeId and publishes the GitHub registration.')}</span></div>
        <div><strong>{t('Para que serve','What it is for')}</strong><span>{t('Fornece armazenamento comunitário sem um servidor central. O link mantém-se enquanto houver nós acessíveis com as células e o manifesto.','Provides community storage without a central server. The link stays available while reachable nodes hold the cells and manifest.')}</span></div>
      </div>
      <div className="guide-node-grid">
        <article className="surface guide-node-card">
          <Icon><Network size={22}/></Icon>
          <h3>{t('Descoberta','Discovery')}</h3>
          <p>{t('A app lê o diretório inicial revisto e os registos públicos abertos no GitHub. Cada nó tem de responder a um handshake assinado; a disponibilidade é repetida a cada 30 segundos.','The app reads the reviewed seed directory and open public GitHub registrations. Each node must answer a signed handshake; availability is checked every 30 seconds.')}</p>
        </article>
        <article className="surface guide-node-card">
          <Icon><GitBranch size={22}/></Icon>
          <h3>{t('Replicação','Replication')}</h3>
          <p>{t('Os nós de armazenamento podem replicar cópias completas entre peers configurados. A replicação é assíncrona e não substitui um quórum global.','Storage nodes can replicate full copies between configured peers. Replication is asynchronous and does not replace a global quorum.')}</p>
        </article>
        <article className="surface guide-node-card">
          <Icon><TriangleAlert size={22}/></Icon>
          <h3>{t('Limites atuais','Current limits')}</h3>
          <p>{t('As provas de retenção são leituras datadas; não há PoR contínuo, recompensa automática, consenso aberto ou resolução de conflitos entre operadores. O piloto não promete retenção perpétua.','Retention proofs are dated reads; there is no continuous PoR, automatic reward, open consensus or cross-operator conflict resolution. The pilot does not promise perpetual retention.')}</p>
        </article>
      </div>
      <Callout tone="note" title={t('Uptime, escolha de nós e atualizações','Uptime, node choice and updates')}>
        <p>{t('Em Nós, cada operador mostra há quanto tempo está online desde o último arranque do processo. No Deploy, podes escolher 1 a 3 nós compatíveis; o primeiro é o principal e a app confirma quantos nós receberam a publicação. Sem escolha, a app usa o modo automático. A app Windows organiza o deploy em três passos (privado, público e avançado), com temas claro e escuro, e atualiza-se sozinha a partir de releases assinadas; se a nova versão falhar, volta à última versão boa conhecida.','In Nodes, each operator shows how long it has been online since the process last started. In Deploy, you can choose 1 to 3 compatible nodes; the first is the primary and the app confirms how many nodes received the publication. With no selection, the app uses automatic mode. The Windows app arranges deployment in three steps (private, public and advanced), supports light and dark themes, and updates itself from signed releases; if the new version fails, it returns to the last known good version.')}</p>
      </Callout>
      <Callout tone="note" title={t('Prova de retenção','Retention proof')}>
        <p>{t('O nó pode assinar uma prova depois de reler as células que guarda. A app verifica a assinatura, o manifesto, a transação, a raiz Merkle e o nonce. A prova demonstra leitura no momento indicado; não garante disponibilidade futura nem pagamento.','The node can sign a proof after re-reading the cells it stores. The app verifies the signature, manifest, transaction, Merkle root and nonce. The proof demonstrates a read at the indicated time; it does not guarantee future availability or payment.')}</p>
      </Callout>
    </section>

    <section className="guide-section" aria-labelledby="guide-vaults">
      <div className="guide-section-heading">
        <span className="eyebrow">08 / {t('COFRES','VAULTS')}</span>
        <h2 id="guide-vaults">{t('Privado por cifra, não por promessa.','Private by encryption, not by promise.')}</h2>
        <p>{t('Os Cofres são um modo experimental. O conteúdo e os metadados são cifrados no browser antes de sair do dispositivo.','Vaults are an experimental mode. Content and metadata are encrypted in the browser before leaving the device.')}</p>
      </div>
      <div className="guide-vault-grid">
        <article className="surface guide-vault-card">
          <Icon><LockKeyhole size={22}/></Icon>
          <h3>{t('Dois fatores','Two factors')}</h3>
          <p>{t('Carteira compatível + palavra-passe de pelo menos 12 caracteres. A chave combina PBKDF2-SHA-256 com 600.000 iterações, HKDF-SHA-256 e uma assinatura KIP-5.','Compatible wallet + password of at least 12 characters. The key combines PBKDF2-SHA-256 with 600,000 iterations, HKDF-SHA-256 and a KIP-5 signature.')}</p>
        </article>
        <article className="surface guide-vault-card">
          <Icon><ShieldCheck size={22}/></Icon>
          <h3>AES-256-GCM</h3>
          <p>{t('Tags de 128 bits, IVs aleatórios e cabeçalho autenticado. O limite é 500 MiB, incluindo o envelope cifrado.','128-bit tags, random IVs and an authenticated header. The limit is 500 MiB, including the encrypted envelope.')}</p>
        </article>
        <article className="surface guide-vault-card">
          <Icon><Fingerprint size={22}/></Icon>
          <h3>{t('Sem atalho de recuperação','No recovery shortcut')}</h3>
          <p>{t('Sem a carteira e a palavra-passe, não há forma de abrir o cofre. KasWare é o caminho validado; Kastle é recusada nesta versão e Kaspire ainda não foi validada.','Without the wallet and password, there is no way to open the vault. KasWare is the validated path; Kastle is refused in this version and Kaspire is not yet validated.')}</p>
        </article>
      </div>
      <Callout tone="warning" title={t('O que o operador ainda vê','What the operator can still see')}>
        <p>{t('O formato público expõe proprietário, salts, IVs, tamanho, identidade da carteira e existência do conteúdo. Nomes, tipo original e bytes em claro ficam cifrados.','The public format exposes the owner, salts, IVs, size, wallet identity and existence of the content. Names, original type and plaintext bytes remain encrypted.')}</p>
      </Callout>
    </section>

    <section className="guide-section" aria-labelledby="guide-limits">
      <div className="guide-section-heading">
        <span className="eyebrow">09 / {t('LIMITES DO PILOTO','PILOT LIMITS')}</span>
        <h2 id="guide-limits">{t('O que ainda não está resolvido.','What is not solved yet.')}</h2>
        <p>{t('A documentação distingue o que foi implementado do que ainda é experimental. Esta distinção faz parte do produto.','The documentation separates what is implemented from what is still experimental. This distinction is part of the product.')}</p>
      </div>
      <Callout tone="note" title={t('Piloto hoje','Pilot today')}>
        <p>{t('Dois nós públicos conhecidos. O Banana tem payout assinado, rondas pagas e uptime visível; o stp está online mas ainda sem attestation, endpoint estável e provas PoR. Duas rondas de 100 tKAS foram pagas e verificadas na Testnet-10, incluindo a origem dos fundos. O nó Windows está em .40, com atualização assinada, rollback, Orbit e backup do Orbit. O Deploy permite escolher 1 a 3 nós compatíveis e indica quantos receberam a publicação. Mainnet continua desligada. O código está em repositórios públicos, com licença MIT.','Two public nodes are known. Banana has a signed payout, paid rounds and visible uptime; stp is online but still lacks an attestation, a stable endpoint and PoR proofs. Two 100 tKAS rounds were paid and verified on Testnet-10, including the source of funds. The Windows node is on .40 with signed updates, rollback, Orbit and Orbit backups. Deploy lets you choose 1 to 3 compatible nodes and shows how many received the publication. Mainnet remains disabled. The code is in public repositories under the MIT license.')}</p>
      </Callout>
      <div className="guide-limit-grid">
        <div><strong>{t('Mainnet','Mainnet')}</strong><span>{t('Desativada no código. Apenas Testnet-10.','Disabled in code. Testnet-10 only.')}</span></div>
        <div><strong>{t('Auditoria','Audit')}</strong><span>{t('Sem auditoria criptográfica independente.','No independent cryptographic audit.')}</span></div>
        <div><strong>{t('Retenção','Retention')}</strong><span>{t('Sem contrato de armazenamento nem garantia perpétua. Existe PoR por amostragem.','No storage contract or perpetual guarantee. Sampled PoR exists.')}</span></div>
        <div><strong>{t('Rede','Network')}</strong><span>{t('Nós públicos já respondem pela Internet; retenção contínua, operadores independentes e recuperação entre redes ainda não têm garantias formais.','Public nodes already answer over the Internet; continuous retention, independent operators and cross-network recovery still have no formal guarantees.')}</span></div>
        <div><strong>{t('Recompensas','Rewards')}</strong><span>{t('Os operadores não recebem automaticamente 90% da pool. Só rondas com PoR válido e payout assinado pagam.','Operators do not automatically receive 90% of the pool. Only rounds with valid PoR and a signed payout pay.')}</span></div>
        <div><strong>{t('Privacidade','Privacy')}</strong><span>{t('Publicações públicas são públicas. Só os Cofres cifram conteúdo.','Public publications are public. Only Vaults encrypt content.')}</span></div>
      </div>
    </section>

    <section className="guide-section" aria-labelledby="guide-source">
      <div className="guide-section-heading">
        <span className="eyebrow">10 / {t('CÓDIGO ABERTO','OPEN SOURCE')}</span>
        <h2 id="guide-source">{t('Código público, verificável e aberto.','Public, verifiable and open code.')}</h2>
        <p>{t('A app, o protocolo, o nó de armazenamento, o instalador Windows e a documentação estão em repositórios públicos com licença MIT. Podes ler o código, correr os testes, comparar hashes de release e abrir issues ou pull requests.','The app, protocol, storage node, Windows installer and documentation are in public repositories under the MIT license. You can read the code, run the tests, compare release hashes and open issues or pull requests.')}</p>
      </div>
      <div className="guide-kaspa-split">
        <article className="surface guide-where-card">
          <Icon><GitBranch size={22}/></Icon>
          <span className="eyebrow">APP / PROTOCOLO</span>
          <h3>kaspacellcloud</h3>
          <p>{t('Frontend React, protocolo de células, visualizador, worker Cloudflare, testes e documentação.','React frontend, cell protocol, viewer, Cloudflare worker, tests and documentation.')}</p>
          <p><a className="doc-inline-link" href="https://github.com/bananaishere/kaspacellcloud" target="_blank" rel="noopener noreferrer">{t('Abrir repositório','Open repository')}<ExternalLink size={13}/></a></p>
        </article>
        <article className="surface guide-where-card">
          <Icon><HardDrive size={22}/></Icon>
          <span className="eyebrow">NÓ / WINDOWS</span>
          <h3>Kaspa-CellCloud-Storage-Node</h3>
          <p>{t('Nó de armazenamento, app Windows, instalador, atualizações assinadas e guias de operador.','Storage node, Windows app, installer, signed updates and operator guides.')}</p>
          <p><a className="doc-inline-link" href="https://github.com/bananaishere/Kaspa-CellCloud-Storage-Node" target="_blank" rel="noopener noreferrer">{t('Abrir repositório','Open repository')}<ExternalLink size={13}/></a></p>
        </article>
      </div>
      <div className="guide-version-rules">
        <div><strong>{t('Licença','License')}</strong><span>MIT</span></div>
        <div><strong>CI</strong><span>{t('Testes obrigatórios e branch protection nos dois repositórios.','Required tests and branch protection in both repositories.')}</span></div>
        <div><strong>{t('Releases','Releases')}</strong><span>{t('Instalador Windows assinado, SHA-256 publicado e manifesto update.json.','Signed Windows installer, published SHA-256 and update.json manifest.')}</span></div>
        <div><strong>{t('Atualizações','Updates')}</strong><span>{t('Diárias, com assinatura Ed25519 e rollback para a última versão boa.','Daily, with Ed25519 signature and rollback to the last known good version.')}</span></div>
      </div>
      <Callout tone="note" title={t('O que podes verificar','What you can verify')}>
        <p>{t('Clona o repositório, corre pnpm test ou pnpm verify, lê o modelo de segurança e compara o SHA-256 do instalador com a release. A chave privada que assina as atualizações não está no repositório; só a chave pública está no código.','Clone the repository, run pnpm test or pnpm verify, read the security model and compare the installer SHA-256 with the release. The private key that signs updates is not in the repository; only the public key is in the code.')}</p>
      </Callout>
    </section>

    <section className="guide-section" aria-labelledby="guide-pages">
      <div className="guide-section-heading">
        <span className="eyebrow">11 / {t('MAPA DA APP','APP MAP')}</span>
        <h2 id="guide-pages">{t('A app, página a página.','The app, page by page.')}</h2>
        <p>{t('Cada secção da barra lateral tem uma responsabilidade própria. Nenhuma página executa uma operação de carteira sem uma ação explícita.','Every sidebar section has its own responsibility. No page performs a wallet operation without an explicit action.')}</p>
      </div>
      <div className="guide-pages-grid">
        <div><strong>{t('Visão geral','Overview')}</strong><span>{t('Conta ligada, rede, saldo e resumo das publicações.','Connected account, network, balance and publication summary.')}</span></div>
        <div><strong>Deploy</strong><span>{t('Publicar, escolher 1 a 3 nós, rever custo, assinar, confirmar e autorizar.','Publish, choose 1 to 3 nodes, review cost, sign, confirm and authorise.')}</span></div>
        <div><strong>Apps</strong><span>{t('Sites publicados, versões, UPDATE e ROLLBACK.','Published sites, versions, UPDATE and ROLLBACK.')}</span></div>
        <div><strong>{t('Ficheiros','Files')}</strong><span>{t('Ficheiros e ZIPs públicos, links e explorador.','Public files and ZIPs, links and explorer.')}</span></div>
        <div><strong>{t('Cofres','Vaults')}</strong><span>{t('Conteúdo privado com carteira e palavra-passe.','Private content with wallet and password.')}</span></div>
        <div><strong>{t('Histórico','History')}</strong><span>{t('Recibos, transações e estado de confirmação.','Receipts, transactions and confirmation state.')}</span></div>
        <div><strong>{t('Vitrine','Showcase')}</strong><span>{t('Publicações reais na página inicial; submissão por issue do GitHub, aberta num separador novo.','Real publications on the home page; submission via GitHub issue, opened in a new tab.')}</span></div>
        <div><strong>{t('Nós de armazenamento','Storage nodes')}</strong><span>{t('Operadores, disponibilidade, uptime, instalação, diagnóstico e atualizações assinadas.','Operators, availability, uptime, setup, diagnostics and signed updates.')}</span></div>
        <div><strong>Orbit</strong><span>{t('Base de dados privada para apps, no teu nó. Utilizadores entram com a carteira Kaspa; o dono vê metadados, nunca o conteúdo. 250 tKAS por projeto e por 6 meses na Testnet; 250 KAS por 6 meses na mainnet, desativada.','Private app database on your node. Users sign in with a Kaspa wallet; the owner sees metadata, never content. 250 tKAS per project for six months on Testnet; 250 KAS for six months on mainnet, disabled.')}</span></div>
        <div><strong>{t('Documentação','Documentation')}</strong><span>{t('Guias completos, referência, whitepaper e repositórios públicos.','Complete guides, reference, whitepaper and public repositories.')}</span></div>
      </div>
      <Callout tone="note" title={t('Orbit não é armazenamento de ficheiros','Orbit is not file storage')}>
        <p>{t('O Orbit é uma base de dados de chave-valor para apps: corre no teu nó, a app cifra os registos no browser e cada utilizador entra com a carteira Kaspa. O dono vê contagens, tamanhos e datas, não o conteúdo. A licença paga de 250 tKAS por 6 meses é comprada na página Orbit com a carteira do dono. Não substitui os nós de armazenamento CellCloud que guardam células e manifestos.','Orbit is a key-value database for apps: it runs on your node, the app encrypts records in the browser and each user signs in with a Kaspa wallet. The owner sees counts, sizes and dates, not content. The paid 250 tKAS six-month licence is bought on the Orbit page with the owner wallet. It does not replace the CellCloud storage nodes that store cells and manifests.')}</p>
      </Callout>
    </section>

    <section className="guide-section" aria-labelledby="guide-faq">
      <div className="guide-section-heading">
        <span className="eyebrow">12 / FAQ</span>
        <h2 id="guide-faq">{t('Perguntas frequentes.','Frequently asked questions.')}</h2>
      </div>
      <div className="guide-faq">
        <details open><summary>{t('Os ficheiros ficam na blockchain?','Are files stored on the blockchain?')}</summary><p>{t('Não. Os bytes ficam nos nós de armazenamento CellCloud. A transação Kaspa inclui um compromisso do manifesto e o pagamento; não transporta o ZIP.','No. The bytes stay on CellCloud nodes. The Kaspa transaction includes a manifest commitment and the payment; it does not carry the ZIP.')}</p></details>
        <details><summary>{t('O que acontece se um nó falhar?','What happens if a node fails?')}</summary><p>{t('Cada faixa tolera células em falta até ao limite de Reed–Solomon: quaisquer 10 posições válidas reconstroem a faixa. A disponibilidade real depende de existirem nós acessíveis com as posições necessárias.','Each stripe tolerates missing cells up to the Reed–Solomon limit: any 10 valid positions reconstruct the stripe. Real availability depends on reachable nodes holding the required positions.')}</p></details>
        <details><summary>{t('Posso atualizar sem mudar o link?','Can I update without changing the link?')}</summary><p>{t('Sim. O UPDATE mantém o endereço estável, exige um novo pagamento e uma nova assinatura de autoria. O ROLLBACK reutiliza uma versão já paga e não pede outro pagamento.','Yes. UPDATE keeps the stable address, requires a new payment and a new authorship signature. ROLLBACK reuses an already paid version and requests no new payment.')}</p></details>
        <details><summary>{t('A assinatura do pagamento envia a transação?','Does the payment signature submit the transaction?')}</summary><p>{t('Não. Assinar apenas autoriza a transação. O envio é uma confirmação separada e a app acompanha exatamente a mesma transação até às 10 confirmações.','No. Signing only authorizes the transaction. Submission is a separate confirmation and the app tracks exactly the same transaction until 10 confirmations.')}</p></details>
        <details><summary>{t('O que preciso para abrir um link?','What do I need to open a link?')}</summary><p>{t('Um nó acessível com as células e o manifesto, e o visualizador ou explorador correto. O link completo inclui os peers e as identidades fixadas.','A reachable node with the cells and manifest, and the correct viewer or explorer. The complete link includes peers and pinned identities.')}</p></details>
        <details><summary>{t('Os Cofres funcionam com Kastle?','Do Vaults work with Kastle?')}</summary><p>{t('Não nesta versão. A Kastle devolveu assinaturas diferentes para a mesma mensagem no ensaio de derivação. O fluxo é recusado antes de cifrar ou enviar.','Not in this version. Kastle returned different signatures for the same message in the derivation test. The flow is refused before encrypting or uploading.')}</p></details>
        <details><summary>{t('Isto já serve para produção?','Is this production-ready?')}</summary><p>{t('Não. É um piloto Testnet-10 sem auditoria independente, sem contratos de armazenamento e sem garantia de retenção. Não uses para dados sensíveis ou pagamentos mainnet.','No. It is a Testnet-10 pilot without an independent audit, storage contracts or retention guarantees. Do not use it for sensitive data or mainnet payments.')}</p></details>
        <details><summary>{t('O que é a pool de 90%?','What is the 90% pool?')}</summary><p>{t('É um endereço de Testnet-10 que recebe 90% do valor da publicação. É distribuído por rondas com provas PoR verificadas; não é um pagamento imediato aos operadores nem prova de armazenamento.','It is a Testnet-10 address that receives 90% of the publication value. It is distributed in rounds with verified PoR proofs; it is not an immediate payment to operators and not proof of storage.')}</p></details>
        <details><summary>{t('O código é aberto?','Is the code open source?')}</summary><p>{t('Sim. A app e o nó estão em repositórios públicos no GitHub, com licença MIT. Podes ler o código, correr os testes e comparar o SHA-256 de cada release. As atualizações do nó são assinadas; a chave privada fica fora do repositório.','Yes. The app and node are in public GitHub repositories under the MIT license. You can read the code, run the tests and compare each release SHA-256. Node updates are signed; the private key stays outside the repository.')}</p></details>
        <details><summary>{t('Posso escolher os nós?','Can I choose the nodes?')}</summary><p>{t('Sim. No Deploy podes marcar 1 a 3 nós compatíveis; o primeiro é o principal. Sem seleção, a app escolhe automaticamente. Só entram nós com o mesmo contexto de pagamento.','Yes. In Deploy you can select 1 to 3 compatible nodes; the first is the primary. With no selection, the app chooses automatically. Only nodes with the same payment context are used.')}</p></details>
        <details><summary>{t('E se um nó secundário falhar?','What if a secondary node fails?')}</summary><p>{t('A confirmação do nó principal é autoritativa. A publicação mantém-se ativa, a app mostra um aviso e não é criado um novo pagamento. Podes continuar a verificação mais tarde.','The primary node confirmation is authoritative. The publication stays active, the app shows a warning and no new payment is created. You can continue the check later.')}</p></details>
      </div>
    </section>

    <section className="guide-section" aria-labelledby="guide-glossary">
      <div className="guide-section-heading">
        <span className="eyebrow">13 / {t('GLOSSÁRIO','GLOSSARY')}</span>
        <h2 id="guide-glossary">{t('Termos que vais ver.','Terms you will see.')}</h2>
      </div>
      <dl className="guide-glossary">
        <div><dt>Manifesto</dt><dd>{t('Índice verificável de ficheiros, tamanhos, hashes e faixas de uma publicação.','Verifiable index of files, sizes, hashes and stripes in a publication.')}</dd></div>
        <div><dt>Faixa / stripe</dt><dd>{t('Bloco lógico de até 1,25 MiB que é codificado em 30 células.','Logical block of up to 1.25 MiB encoded into 30 cells.')}</dd></div>
        <div><dt>Célula</dt><dd>{t('Unidade de 128 KiB guardada por um nó.','128 KiB unit stored by a node.')}</dd></div>
        <div><dt>Raiz Merkle</dt><dd>{t('Resumo criptográfico de todas as células de uma faixa.','Cryptographic digest of all cells in a stripe.')}</dd></div>
        <div><dt>Link estável</dt><dd>{t('Endereço que mantém a raiz original e resolve a revisão ativa assinada.','Address that keeps the original root and resolves the signed active revision.')}</dd></div>
        <div><dt>Recibo</dt><dd>{t('Registo local do pagamento, da transação e do estado de confirmação.','Local record of the payment, transaction and confirmation state.')}</dd></div>
      </dl>
    </section>

    <footer className="guide-footer">
      <div><span className="eyebrow">NEXT</span><h2>{t('Queres os detalhes técnicos?','Want the technical details?')}</h2><p>{t('A documentação cobre cada fluxo, limites, erros comuns e operação de nós. O whitepaper apresenta o modelo completo e o que falta para mainnet.','The documentation covers every flow, limits, common errors and node operation. The whitepaper presents the full model and what remains before mainnet.')}</p></div>
      <div className="guide-footer-actions">
        {operatorOnly
          ?<button className="primary" type="button" onClick={()=>window.dispatchEvent(new CustomEvent('cellcloud:go',{detail:{page:'nodes'}}))}><Network size={16}/>{t('Abrir Nós','Open Nodes')}</button>
          :<><button className="primary" type="button" onClick={()=>window.dispatchEvent(new CustomEvent('cellcloud:go',{detail:{page:'documentation'}}))}><BookOpen size={16}/>{t('Abrir documentação','Open documentation')}</button>
          <a className="secondary" href={whitepaperUrl} target="_blank" rel="noopener noreferrer"><FileCheck2 size={16}/>Whitepaper<ExternalLink size={14}/></a></>}
      </div>
    </footer>
  </div>;
}
