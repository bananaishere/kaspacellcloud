import {useContext,useMemo,useState} from 'react';
import {uiReact as React,LanguageContext} from './ui-language.jsx';
import {
  ArrowRight,
  BookOpen,
  Boxes,
  Database,
  ExternalLink,
  FileCheck2,
  FileText,
  GitBranch,
  HardDrive,
  KeyRound,
  Layers,
  LockKeyhole,
  Network,
  Printer,
  Search,
  ShieldCheck,
  Terminal,
  TriangleAlert,
  Wallet
} from 'lucide-react';

const groups=[
  {id:'start',pt:'Começar',en:'Get started'},
  {id:'publish',pt:'Publicar',en:'Publishing'},
  {id:'use',pt:'Usar conteúdo',en:'Using content'},
  {id:'operate',pt:'Operar e segurança',en:'Operations and security'},
  {id:'reference',pt:'Referência',en:'Reference'}
];

function Code({children}) {
  return <pre className="doc-code"><code>{children}</code></pre>;
}

function Note({tone='note',title,children}) {
  return <aside className={'doc-note is-'+tone}>{title&&<strong>{title}</strong>}<div>{children}</div></aside>;
}

export function DocumentationPage() {
  const language=useContext(LanguageContext);
  const en=language==='en';
  const t=(pt,english)=>en?english:pt;
  const whitepaperUrl='/whitepaper.html?lang='+(en?'en':'pt');
  const [query,setQuery]=useState('');
  const normalize=value=>value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  const q=normalize(query.trim());
  const go=id=>document.getElementById(id.startsWith('doc-')?id:'doc-'+id)?.scrollIntoView({behavior:'smooth',block:'start'});

  const sections=useMemo(()=>{
    const list=[
      {
        id:'quickstart',group:'start',icon:<BookOpen size={18}/>,
        title:t('Começar em cinco minutos','Get started in five minutes'),
        keywords:'instalar wallet kasware kastle kaspire testnet-10 no nó publicar ficheiro link',
        body:<>
          <p>{t('Esta é a sequência mínima para uma primeira publicação na Testnet-10. Usa um ficheiro pequeno e tKAS de teste.','This is the minimum sequence for a first Testnet-10 publication. Use a small file and test tKAS.')}</p>
          <ol className="doc-steps">
            <li><strong>{t('Liga a carteira','Connect the wallet')}</strong><span>{t('Instala KasWare, Kastle ou Kaspire no navegador, muda para Testnet-10 e usa Ligar carteira no topo. A app nunca pede a seed.','Install KasWare, Kastle or Kaspire in the browser, switch to Testnet-10 and use Connect wallet at the top. The app never asks for the seed.')}</span></li>
            <li><strong>{t('Confirma a rede','Check the network')}</strong><span>{t('A conta tem de estar em Testnet-10. Uma rede chamada apenas “testnet” não é aceite como Testnet-10.','The account must be on Testnet-10. A network named only “testnet” is not accepted as Testnet-10.')}</span></li>
            <li><strong>{t('Escolhe um nó','Choose a node')}</strong><span>{t('Em Nós de Armazenamento, vê os operadores ativos, o uptime e os que aceitam novos uploads. No Deploy podes escolher 1 a 3 nós compatíveis; sem seleção, a app escolhe automaticamente.','In Storage Nodes, see active operators, uptime and those accepting new uploads. In Deploy you can choose 1 to 3 compatible nodes; with no selection, the app chooses automatically.')}</span></li>
            <li><strong>{t('Publica um ficheiro','Publish a file')}</strong><span>{t('Em Deploy, escolhe Ficheiros, dá um nome, seleciona o ficheiro e revê o plano e o custo.','In Deploy, choose Files, give it a name, select the file and review the tier and cost.')}</span></li>
            <li><strong>{t('Abre o link','Open the link')}</strong><span>{t('Depois do pagamento e da autoria, abre o link numa janela nova. O explorador reconstrói e verifica os bytes.','After payment and authorship, open the link in a new window. The explorer reconstructs and verifies the bytes.')}</span></li>
          </ol>
          <Note tone="warning" title={t('Antes de começar','Before you start')}>{t('Mainnet está desativada. Não uses dados pessoais, segredos ou ficheiros de produção neste piloto.','Mainnet is disabled. Do not use personal data, secrets or production files in this pilot.')}</Note>
        </>
      },
      {
        id:'source',group:'start',icon:<GitBranch size={18}/>,
        title:t('Código aberto e repositórios','Open source and repositories'),
        keywords:'github repositório repositórios open source código aberto mit licença commits issues releases assinatura ci testes transparência',
        body:<>
          <p>{t('A CellCloud é desenvolvida em público. A app, o protocolo, o nó, o instalador Windows e a documentação estão em repositórios GitHub com licença MIT. O histórico de commits, os testes e as releases podem ser verificados por qualquer pessoa.','CellCloud is developed in public. The app, protocol, node, Windows installer and documentation are in GitHub repositories under the MIT license. The commit history, tests and releases can be verified by anyone.')}</p>
          <div className="doc-two-col">
            <article><h3>kaspacellcloud</h3><p>{t('Frontend React, protocolo de células, visualizador, worker Cloudflare, testes e documentação.','React frontend, cell protocol, viewer, Cloudflare worker, tests and documentation.')}</p><p><a className="doc-inline-link" href="https://github.com/bananaishere/kaspacellcloud" target="_blank" rel="noopener noreferrer">{t('Abrir repositório da app','Open app repository')}<ExternalLink size={13}/></a></p></article>
            <article><h3>Kaspa-CellCloud-Storage-Node</h3><p>{t('Nó de armazenamento, app Windows, instalador, atualizações assinadas, rondas e guias de operador.','Storage node, Windows app, installer, signed updates, rounds and operator guides.')}</p><p><a className="doc-inline-link" href="https://github.com/bananaishere/Kaspa-CellCloud-Storage-Node" target="_blank" rel="noopener noreferrer">{t('Abrir repositório do nó','Open node repository')}<ExternalLink size={13}/></a></p></article>
          </div>
          <dl className="doc-definitions">
            <div><dt>{t('Licença','License')}</dt><dd>MIT</dd></div>
            <div><dt>CI</dt><dd>{t('Os dois repositórios têm testes obrigatórios e branch protection; as alterações entram por pull request.','Both repositories have required tests and branch protection; changes land through pull requests.')}</dd></div>
            <div><dt>{t('Releases','Releases')}</dt><dd>{t('O instalador Windows é publicado com SHA-256, proveniência e um manifesto update.json assinado.','The Windows installer is published with SHA-256, provenance and a signed update.json manifest.')}</dd></div>
            <div><dt>{t('Atualizações','Updates')}</dt><dd>{t('O nó verifica a assinatura Ed25519, o hash e o URL antes de instalar; se a nova versão falhar, regressa à última versão boa conhecida.','The node checks the Ed25519 signature, hash and URL before installing; if the new version fails, it returns to the last known good version.')}</dd></div>
            <div><dt>{t('Chave privada','Private key')}</dt><dd>{t('A chave que assina as atualizações fica offline e nunca é publicada. Só a chave pública está no código.','The key that signs updates stays offline and is never published. Only the public key is in the code.')}</dd></div>
          </dl>
          <Note tone="note" title={t('Como verificar','How to verify')}>{t('Clona o repositório, corre pnpm test na app ou pnpm verify no nó, e compara o SHA-256 do instalador com a release. A documentação técnica, o modelo de segurança e a política de uso aceitável estão na pasta docs do repositório da app.','Clone the repository, run pnpm test in the app or pnpm verify in the node, and compare the installer SHA-256 with the release. Technical documentation, the security model and the acceptable-use policy are in the app repository’s docs folder.')}</Note>
          <Note tone="warning" title={t('Código aberto não significa mainnet','Open source does not mean mainnet')}>{t('O código público permite rever e reproduzir o piloto, mas não substitui uma auditoria independente, contratos de armazenamento ou as proteções que faltam para mainnet.','Public code lets anyone review and reproduce the pilot, but it does not replace an independent audit, storage contracts or the protections still missing before mainnet.')}</Note>
        </>
      },
      {
        id:'concepts',group:'start',icon:<Database size={18}/>,
        title:t('Conceitos fundamentais','Core concepts'),
        keywords:'manifesto célula stripe merkle raiz hash link estável recibo revisão peer',
        body:<>
          <p>{t('A CellCloud trata uma publicação como um conjunto verificável de bytes, não como um ficheiro opaco num servidor. Estes são os termos usados na app e na API.','CellCloud treats a publication as a verifiable set of bytes, not an opaque file on a server. These are the terms used in the app and API.')}</p>
          <dl className="doc-definitions">
            <div><dt>Manifesto</dt><dd>{t('Índice com nomes, tamanhos, hashes, faixas e modo (site, ficheiros ou cofre). O ID do manifesto é um SHA-256 de 64 caracteres hexadecimais.','Index with names, sizes, hashes, stripes and mode (site, files or vault). The manifest ID is a 64-character hexadecimal SHA-256.')}</dd></div>
            <div><dt>Faixa / stripe</dt><dd>{t('Bloco lógico de até 1,25 MiB. É dividido em 10 partes de dados e codificado em 30 células.','Logical block of up to 1.25 MiB. It is split into 10 data parts and encoded into 30 cells.')}</dd></div>
            <div><dt>Célula</dt><dd>{t('Unidade de 128 KiB guardada por um nó. Cada célula tem hash e posição próprios.','128 KiB unit stored by a node. Each cell has its own hash and position.')}</dd></div>
            <div><dt>Reed–Solomon 10+20</dt><dd>{t('Dez células de dados e vinte de paridade por faixa. Quaisquer dez posições válidas reconstroem a faixa.','Ten data cells and twenty parity cells per stripe. Any ten valid positions reconstruct the stripe.')}</dd></div>
            <div><dt>Raiz Merkle</dt><dd>{t('Resumo criptográfico das células de uma faixa. A raiz agregada representa a publicação inteira.','Cryptographic digest of a stripe’s cells. The aggregate root represents the whole publication.')}</dd></div>
            <div><dt>Link estável</dt><dd>{t('Endereço que mantém a raiz original e resolve a revisão ativa através de uma cadeia assinada.','Address that keeps the original root and resolves the active revision through a signed chain.')}</dd></div>
            <div><dt>Recibo</dt><dd>{t('Registo local do pagamento, da transação, dos inputs reservados e do estado de confirmação. Não guarda chaves.','Local record of the payment, transaction, reserved inputs and confirmation state. It stores no keys.')}</dd></div>
            <div><dt>Revisão</dt><dd>{t('Cada CREATE, UPDATE ou ROLLBACK acrescenta uma revisão assinada à mesma raiz.','Every CREATE, UPDATE or ROLLBACK appends a signed revision to the same root.')}</dd></div>
          </dl>
        </>
      },
      {
        id:'kaspa-wallet',group:'start',icon:<Wallet size={18}/>,
        title:t('Kaspa, carteira e assinaturas','Kaspa, wallet and signatures'),
        keywords:'kaspa testnet-10 carteira kasware kastle kaspire assinatura pagamento autoria kip-5 schnorr sighash_all consentimento',
        body:<>
          <p>{t('A CellCloud usa a Kaspa como camada de liquidação e compromisso; não guarda bytes. A carteira é a identidade e o consentimento. Nenhuma destas peças substitui as outras.','CellCloud uses Kaspa as the settlement and commitment layer; it does not store bytes. The wallet is identity and consent. None of these pieces replaces the others.')}</p>
          <dl className="doc-definitions">
            <div><dt>{t('Browser','Browser')}</dt><dd>{t('Divide o conteúdo em células, calcula SHA-256, cifra Cofres e verifica o que recebe.','Splits content into cells, computes SHA-256, encrypts Vaults and verifies what it receives.')}</dd></div>
            <div><dt>{t('Nós de armazenamento','Storage nodes')}</dt><dd>{t('Guardam células de 128 KiB, manifestos e recibos; respondem a leituras e podem replicar.','Store 128 KiB cells, manifests and receipts; answer reads and can replicate.')}</dd></div>
            <div><dt>{t('Kaspa Testnet-10','Kaspa Testnet-10')}</dt><dd>{t('Regista o pagamento e o compromisso do manifesto e confirma a transação. Não guarda os bytes.','Records the payment and manifest commitment and confirms the transaction. It does not store the bytes.')}</dd></div>
            <div><dt>{t('Carteira','Wallet')}</dt><dd>{t('Identifica a conta e a rede, assina o pagamento e as mensagens de autoria. A app nunca recebe a seed.','Identifies the account and network, signs the payment and authorship messages. The app never receives the seed.')}</dd></div>
          </dl>
          <h3>{t('O que assinas','What you sign')}</h3>
          <dl className="doc-definitions">
            <div><dt>{t('Ligar carteira','Connect wallet')}</dt><dd>{t('Não assina nada. Identifica a conta e a rede; não move fundos nem prova autoria.','Signs nothing. Identifies the account and network; it does not move funds or prove authorship.')}</dd></div>
            <div><dt>{t('Pagamento','Payment')}</dt><dd>{t('Assina a transação Kaspa com SIGHASH_ALL: total, taxa e destinos. Assinar não envia; o envio é uma confirmação separada.','Signs the Kaspa transaction with SIGHASH_ALL: total, fee and recipients. Signing does not submit; submission is a separate confirmation.')}</dd></div>
            <div><dt>{t('Autoria / versão','Authorship / version')}</dt><dd>{t('Assina uma mensagem KIP-5 com autor, manifesto e revisão. Ativa o link estável e reserva UPDATE/ROLLBACK ao autor. Não paga nem envia uma transação.','Signs a KIP-5 message with author, manifest and revision. Activates the stable link and reserves UPDATE/ROLLBACK to the author. It does not pay or submit a transaction.')}</dd></div>
            <div><dt>{t('Acesso ao nó','Node access')}</dt><dd>{t('Assina o desafio de upload do operador. Autoriza o upload dentro dos limites; não é pagamento nem prova de retenção.','Signs the operator upload challenge. Authorises the upload within limits; it is not a payment or proof of retention.')}</dd></div>
            <div><dt>{t('Cofre','Vault')}</dt><dd>{t('Assina a mensagem KIP-5 usada para derivar a chave. Combina carteira e palavra-passe; sem os dois fatores não há recuperação.','Signs the KIP-5 message used to derive the key. Combines wallet and password; without both factors there is no recovery.')}</dd></div>
          </dl>
          <h3>{t('O que cada lado vê','What each side sees')}</h3>
          <dl className="doc-definitions">
            <div><dt>{t('O nó vê','The node sees')}</dt><dd>{t('Bytes, nomes, tamanhos, hashes e datas de ficheiros públicos; a carteira que autoriza; IP, pedidos e horários. Num Cofre, vê o conteúdo cifrado, o tamanho e a carteira, não a palavra-passe.','Bytes, names, sizes, hashes and timestamps of public files; the authorising wallet; IP, requests and times. In a Vault, it sees the encrypted content, size and wallet, not the password.')}</dd></div>
            <div><dt>{t('O deployer expõe','The deployer exposes')}</dt><dd>{t('Conteúdo e link públicos, chave pública da carteira, transação de pagamento e nós escolhidos. Num Cofre, expõe o blob cifrado e o tamanho; a chave nunca sai do browser.','Public content and link, wallet public key, payment transaction and selected nodes. In a Vault, it exposes the encrypted blob and size; the key never leaves the browser.')}</dd></div>
            <div><dt>{t('Controlos do nó','Node controls')}</dt><dd>{t('Uploads desligados por omissão, quota, admissão por carteira, lista de carteiras bloqueadas, remoção por publicação, modo privado ou só leitura e paragem do serviço.','Uploads off by default, quota, wallet admission, blocked-wallet list, per-publication removal, private or read-only mode and service shutdown.')}</dd></div>
            <div><dt>{t('Controlos do deployer','Deployer controls')}</dt><dd>{t('Verificação SHA-256/Merkle no browser, identidade do nó fixada, assinaturas revistas, Cofres cifrados, escolha de nós e cópia local.','SHA-256/Merkle verification in the browser, pinned node identity, reviewed signatures, encrypted Vaults, node choice and a local copy.')}</dd></div>
          </dl>
          <p><a className="doc-inline-link" href="https://github.com/bananaishere/kaspacellcloud/blob/main/docs/SECURITY_MODEL.md" target="_blank" rel="noopener noreferrer">{t('Modelo de segurança completo','Full security model')}<ExternalLink size={13}/></a> · <a className="doc-inline-link" href="https://github.com/bananaishere/kaspacellcloud/blob/main/docs/ACCEPTABLE_USE.md" target="_blank" rel="noopener noreferrer">{t('Uso aceitável','Acceptable use')}<ExternalLink size={13}/></a></p>
          <div className="doc-two-col">
            <Note tone="note" title={t('O que a Kaspa resolve','What Kaspa solves')}><ul className="doc-list"><li>{t('Liquida o pagamento e regista destinos e taxa.','Settles the payment and records recipients and fee.')}</li><li>{t('Compromete o manifesto na transação.','Commits the manifest in the transaction.')}</li><li>{t('Dá prova pública de controlo da chave do autor.','Gives a public proof of control of the author key.')}</li><li>{t('Permite verificar o link sem uma conta central.','Lets anyone verify the link without a central account.')}</li></ul></Note>
            <Note tone="warning" title={t('O que a Kaspa não resolve','What Kaspa does not solve')}><ul className="doc-list"><li>{t('Não guarda bytes nem células.','Does not store bytes or cells.')}</li><li>{t('Não garante retenção, PoR ou disponibilidade futura.','Does not guarantee retention, PoR or future availability.')}</li><li>{t('Não paga automaticamente os operadores.','Does not pay operators automatically.')}</li><li>{t('Não substitui uma auditoria independente.','Does not replace an independent audit.')}</li></ul></Note>
          </div>
        </>
      },
      {
        id:'appmap',group:'start',icon:<Layers size={18}/>,
        title:t('Mapa da aplicação','Application map'),
        keywords:'página navegação overview deploy apps ficheiros cofres histórico vitrine nós orbit documentação',
        body:<>
          <p>{t('A barra lateral separa as operações por intenção. Esta tabela é o mapa rápido de cada página.','The sidebar separates operations by intent. This table is the quick map for every page.')}</p>
          <dl className="doc-definitions">
            <div><dt>{t('Visão geral','Overview')}</dt><dd>{t('Conta ligada, rede, saldo, resumo de publicações e acesso aos fluxos principais.','Connected account, network, balance, publication summary and access to the main flows.')}</dd></div>
            <div><dt>Deploy</dt><dd>{t('Publicação de sites, ficheiros e Cofres, com escolha de 1 a 3 nós, revisão, pagamento e autoria.','Publishing sites, files and Vaults, with a choice of 1 to 3 nodes, review, payment and authorship.')}</dd></div>
            <div><dt>Apps</dt><dd>{t('Sites publicados, versões, UPDATE, ROLLBACK e abertura do visualizador.','Published sites, versions, UPDATE, ROLLBACK and viewer opening.')}</dd></div>
            <div><dt>{t('Ficheiros','Files')}</dt><dd>{t('Ficheiros e ZIPs públicos, links, explorador e download do original.','Public files and ZIPs, links, explorer and original download.')}</dd></div>
            <div><dt>{t('Cofres','Vaults')}</dt><dd>{t('Conteúdo privado cifrado, desbloqueio com carteira e palavra-passe.','Encrypted private content, unlocked with wallet and password.')}</dd></div>
            <div><dt>{t('Histórico','History')}</dt><dd>{t('Recibos, transações, confirmações e retoma de publicações.','Receipts, transactions, confirmations and publication resume.')}</dd></div>
            <div><dt>{t('Vitrine','Showcase')}</dt><dd>{t('Publicações revistas durante o piloto e exemplos reais na página inicial. A submissão abre uma issue do GitHub num separador novo; não é um registo on-chain.','Reviewed publications during the pilot and real examples on the home page. Submission opens a GitHub issue in a new tab; it is not an on-chain registry.')}</dd></div>
            <div><dt>{t('Nós','Nodes')}</dt><dd>{t('Operadores da comunidade, disponibilidade, uptime, instalação, diagnóstico e atualizações assinadas.','Community operators, availability, uptime, setup, diagnostics and signed updates.')}</dd></div>
            <div><dt>Orbit</dt><dd>{t('Base de dados privada para apps, no teu nó. Utilizadores entram com a carteira Kaspa; o dono vê metadados, nunca o conteúdo. 250 tKAS por projeto e por 6 meses na Testnet; 250 KAS por 6 meses na mainnet, desativada. Não substitui o armazenamento de células.','Private app database on your node. Users sign in with a Kaspa wallet; the owner sees metadata, never content. 250 tKAS per project for six months on Testnet; 250 KAS for six months on mainnet, disabled. It does not replace cell storage.')}</dd></div>
            <div><dt>{t('Documentação','Documentation')}</dt><dd>{t('Este guia, referência de comandos, glossário e whitepaper.','This guide, command reference, glossary and whitepaper.')}</dd></div>
          </dl>
        </>
      },
      {
        id:'publish',group:'publish',icon:<FileCheck2 size={18}/>,
        title:t('Publicar um ficheiro','Publish a file'),
        keywords:'upload ficheiro zip inspeção plano tamanho expandido micro standard heavy super heavy enterprise',
        body:<>
          <p>{t('Ficheiros genéricos, imagens, documentos, backups e ZIPs sem index.html na raiz entram no explorador CellCloud. O upload é local até ao momento da revisão.','Generic files, images, documents, backups and ZIPs without index.html at the root open in the CellCloud explorer. Upload is local until the review step.')}</p>
          <ol className="doc-steps">
            <li><strong>{t('Escolhe o destino','Choose the destination')}</strong><span>{t('Em Deploy, seleciona Ficheiros. Para um site, usa Apps. O destino altera a forma como o conteúdo abre, não a forma como é guardado.','In Deploy, select Files. For a site, use Apps. The destination changes how content opens, not how it is stored.')}</span></li>
            <li><strong>{t('Seleciona o ficheiro','Select the file')}</strong><span>{t('A app lê o ficheiro no browser e, num ZIP, verifica entradas, caminhos, tamanho expandido e sinais de risco.','The app reads the file in the browser and, for a ZIP, checks entries, paths, expanded size and risk signals.')}</span></li>
            <li><strong>{t('Revê o plano','Review the tier')}</strong><span>{t('No Deploy P2P, o plano é automático e usa o tamanho do ficheiro ou do ZIP enviado. Para Cofres, conta o tamanho do envelope cifrado. Os limites do conteúdo descomprimido são verificados em separado.','In P2P Deploy, the tier is automatic and uses the uploaded file or ZIP size. For Vaults, pricing uses the encrypted envelope size. Expanded content limits are checked separately.')}</span></li>
            <li><strong>{t('Confirma o upload','Confirm the upload')}</strong><span>{t('O nó guarda as células, verifica cada uma e devolve provas. Só depois surge a revisão do pagamento.','The node stores the cells, verifies each one and returns proofs. Only then does the payment review appear.')}</span></li>
          </ol>
          <Note title={t('O que não é permitido','What is not allowed')}>{t('ZIPs cifrados, multi-disco, caminhos inseguros, symlinks, entradas duplicadas, mais de 1.000 entradas ou diretório central acima de 4 MiB são recusados.','Encrypted ZIPs, multi-disk archives, unsafe paths, symlinks, duplicate entries, more than 1,000 entries or a central directory above 4 MiB are rejected.')}</Note>
        </>
      },
      {
        id:'apps',group:'publish',icon:<Layers size={18}/>,
        title:t('Publicar uma app ou site','Publish an app or site'),
        keywords:'app site index.html zip compilado visualizador isolado csp react vite spa rotas',
        body:<>
          <p>{t('Um site é um ZIP compilado com index.html exatamente na raiz. O visualizador serve o bundle verificado numa origem isolada por publicação.','A site is a compiled ZIP with index.html exactly at the root. The viewer serves the verified bundle from an origin isolated per publication.')}</p>
          <Code>{`site.zip
├── index.html
├── assets/
│   ├── app.js
│   └── app.css
└── data.json`}</Code>
          <ul className="doc-list">
            <li>{t('Compila o frontend antes de criar o ZIP. Não envies node_modules, .git, .env ou ficheiros de servidor.','Build the frontend before creating the ZIP. Do not upload node_modules, .git, .env or server files.')}</li>
            <li>{t('O visualizador suporta HTML, CSS, módulos ES, imports dinâmicos, imagens, JSON, navegação SPA e MIME types.','The viewer supports HTML, CSS, ES modules, dynamic imports, images, JSON, SPA navigation and MIME types.')}</li>
            <li>{t('O código publicado não tem acesso à carteira, ao token do operador ou aos fatores dos Cofres.','Published code has no access to the wallet, the operator token or Vault factors.')}</li>
            <li>{t('APIs externas por CORS e serviços como bases de dados ou email continuam fora da verificação Merkle.','External APIs over CORS and services such as databases or email remain outside Merkle verification.')}</li>
          </ul>
          <Note tone="warning">{t('O visualizador isola o site, mas não esconde o código. Qualquer pessoa com o link pode descarregar os recursos públicos.','The viewer isolates the site, but does not hide the code. Anyone with the link can download the public resources.')}</Note>
        </>
      },
      {
        id:'payment',group:'publish',icon:<Wallet size={18}/>,
        title:t('Revisão, assinatura e pagamento','Review, signature and payment'),
        keywords:'pagar assinar enviar confirmação 10 blocos 90 10 plataforma pool taxa recibo retoma',
        body:<>
          <p>{t('O pagamento é uma transação Kaspa Testnet-10. A assinatura não envia; o envio é confirmado separadamente. A app acompanha a mesma transação até às 10 confirmações.','Payment is a Kaspa Testnet-10 transaction. The signature does not submit; submission is confirmed separately. The app tracks the same transaction until 10 confirmations.')}</p>
          <div className="doc-flow">
            <span>REVIEW</span><ArrowRight size={14}/><span>SIGN</span><ArrowRight size={14}/><span>SUBMIT</span><ArrowRight size={14}/><span>10 BLOCKS</span>
          </div>
          <ul className="doc-list">
            <li>{t('A revisão mostra plano, total, taxa, destinos, manifesto e raiz Merkle.','The review shows tier, total, fee, recipients, manifest and Merkle root.')}</li>
            <li>{t('A carteira assina com SIGHASH_ALL. A app não usa funções de envio direto nem recebe chaves privadas.','The wallet signs with SIGHASH_ALL. The app uses no direct-send functions and receives no private keys.')}</li>
            <li>{t('O envio exige uma confirmação explícita e é registado antes de chegar ao RPC. Pedidos repetidos da mesma transação são recusados.','Submission requires explicit confirmation and is recorded before reaching RPC. Repeated requests for the same transaction are refused.')}</li>
            <li>{t('Uma transação só é considerada confirmada quando o ID aparece numa cadeia aceite e passam pelo menos 10 blocos.','A transaction is only considered confirmed when its ID appears in an accepted chain and at least 10 blocks follow.')}</li>
            <li>{t('Se a janela fechar, o recibo fica guardado. Retoma com a mesma carteira e nó; não repitas o upload nem o pagamento.','If the window closes, the receipt is saved. Resume with the same wallet and node; do not repeat the upload or payment.')}</li>
          </ul>
          <div className="doc-split"><div><span>90%</span><strong>Pool</strong></div><div><span>10%</span><strong>{t('Plataforma','Platform')}</strong></div><div><span>+</span><strong>{t('Taxa de rede','Network fee')}</strong></div></div>
          <Note tone="warning" title={t('A pool paga por rondas verificadas','The pool pays in verified rounds')}>{t('Os 90% vão para a pool de Testnet-10. Não são um pagamento imediato por nó: são distribuídos em rondas depois de provas PoR verificadas. Não há garantia de retenção nem de rendimento.','The 90% go to the Testnet-10 pool. They are not an immediate per-node payment: they are distributed in rounds after verified PoR proofs. There is no retention or income guarantee.')}</Note>
        </>
      },
      {
        id:'versions',group:'publish',icon:<GitBranch size={18}/>,
        title:t('Autoria, UPDATE e ROLLBACK','Authorship, UPDATE and ROLLBACK'),
        keywords:'autoria update rollback versão revisão link estável assinatura KIP-5 autor histórico',
        body:<>
          <p>{t('Um link estável resolve a revisão ativa através de uma cadeia de mensagens KIP-5/Schnorr. O autor, o nome, a raiz original e a revisão anterior fazem parte de cada prova.','A stable link resolves the active revision through a chain of KIP-5/Schnorr messages. The author, name, original root and previous revision are part of every proof.')}</p>
          <div className="doc-version-grid">
            <article><span className="status-badge">CREATE</span><strong>{t('Revisão 1','Revision 1')}</strong><p>{t('Assina o primeiro manifesto. Não pede um segundo pagamento além do deploy.','Signs the first manifest. It requests no second payment beyond the deploy.')}</p></article>
            <article><span className="status-badge">UPDATE</span><strong>{t('Nova versão paga','New paid version')}</strong><p>{t('Mesmo autor, mesmo link. O upload e o pagamento são novos; a autoria ativa a revisão.','Same author, same link. Upload and payment are new; authorship activates the revision.')}</p></article>
            <article><span className="status-badge">ROLLBACK</span><strong>{t('Versão anterior','Previous version')}</strong><p>{t('Reaponta para um manifesto já pago do mesmo histórico. Não há novo pagamento.','Points back to an already paid manifest in the same history. There is no new payment.')}</p></article>
          </div>
          <ul className="doc-list">
            <li>{t('Só a carteira autora pode atualizar ou restaurar a publicação.','Only the author wallet can update or restore the publication.')}</li>
            <li>{t('O ROLLBACK cria uma nova revisão; não apaga o histórico. A revisão mais alta válida ganha.','ROLLBACK creates a new revision; it does not erase history. The highest valid revision wins.')}</li>
            <li>{t('Ramos divergentes são sinalizados. O visualizador recusa regressões silenciosas com VERSION_CONSISTENCY_ERROR.','Divergent branches are flagged. The viewer refuses silent regressions with VERSION_CONSISTENCY_ERROR.')}</li>
            <li>{t('Limite atual: 128 revisões por aplicação e 128 aplicações por nó.','Current limit: 128 revisions per application and 128 applications per node.')}</li>
          </ul>
        </>
      },
      {
        id:'explorer',group:'use',icon:<Search size={18}/>,
        title:t('Explorador e visualizador','Explorer and viewer'),
        keywords:'files.html explorador pdf imagem vídeo texto download zip drive visualizador isolado csp',
        body:<>
          <p>{t('O explorador público abre ficheiros e ZIPs genéricos em /files.html. Sites e apps usam o visualizador isolado. Ambos reconstroem os bytes a partir das células e verificam o SHA-256.','The public explorer opens generic files and ZIPs at /files.html. Sites and apps use the isolated viewer. Both reconstruct bytes from cells and verify SHA-256.')}</p>
          <div className="doc-two-col">
            <article><h3>{t('Explorador de ficheiros','File explorer')}</h3><ul className="doc-list"><li>{t('Lista pesquisável, pré-visualização e download do original.','Searchable list, preview and original download.')}</li><li>{t('Imagens, vídeo/áudio compatível, texto UTF-8 e PDF.','Images, compatible video/audio, UTF-8 text and PDF.')}</li><li>{t('PDF até 32 MiB, 1.000 páginas e 8 milhões de pixels por canvas.','PDF up to 32 MiB, 1,000 pages and 8 million pixels per canvas.')}</li><li>{t('Texto apresentado como textContent, com limite de 256 KiB.','Text rendered as textContent, limited to 256 KiB.')}</li></ul></article>
            <article><h3>{t('Visualizador isolado','Isolated viewer')}</h3><ul className="doc-list"><li>{t('Uma origem por publicação, com CSP sandbox e nosniff.','One origin per publication, with CSP sandbox and nosniff.')}</li><li>{t('Sem acesso à carteira, ao token ou aos Cofres.','No access to the wallet, token or Vaults.')}</li><li>{t('Recursos apenas do bundle verificado; APIs externas por CORS não são verificadas.','Resources only from the verified bundle; external CORS APIs are not verified.')}</li><li>{t('Service workers da publicação não são registados.','Publication service workers are not registered.')}</li></ul></article>
          </div>
          <Note>{t('Descarregamentos acima de 64 MiB usam gravação direta para disco em Chrome/Edge. Ficheiros menores podem usar Blob.','Downloads above 64 MiB use direct-to-disk saving in Chrome/Edge. Smaller files may use Blob.')}</Note>
        </>
      },
      {
        id:'vaults',group:'use',icon:<LockKeyhole size={18}/>,
        title:t('Cofres privados','Private Vaults'),
        keywords:'cofre privado cifra aes gcm pbkdf2 hkdf palavra-passe kasware kastle 500 mib',
        body:<>
          <p>{t('Os Cofres são um modo experimental para ficheiros privados. O conteúdo e os metadados são cifrados no browser antes do upload.','Vaults are an experimental mode for private files. Content and metadata are encrypted in the browser before upload.')}</p>
          <ul className="doc-list">
            <li>{t('Carteira compatível + palavra-passe de pelo menos 12 caracteres. KasWare é o caminho validado.','Compatible wallet + password of at least 12 characters. KasWare is the validated path.')}</li>
            <li>{t('AES-256-GCM com tags de 128 bits, IVs aleatórios e cabeçalho autenticado.','AES-256-GCM with 128-bit tags, random IVs and an authenticated header.')}</li>
            <li>{t('PBKDF2-SHA-256 com 600.000 iterações, HKDF-SHA-256 e uma assinatura KIP-5 reproduzível.','PBKDF2-SHA-256 with 600,000 iterations, HKDF-SHA-256 and a reproducible KIP-5 signature.')}</li>
            <li>{t('Limite de 500 MiB, incluindo o envelope cifrado. O preço conta os bytes cifrados.','500 MiB limit, including the encrypted envelope. Pricing counts encrypted bytes.')}</li>
            <li>{t('A sessão bloqueia ao sair, mudar de carteira, ocultar o separador ou após dois minutos de inatividade.','The session locks on exit, wallet change, tab hiding or after two minutes of inactivity.')}</li>
          </ul>
          <Note tone="warning" title={t('Kastle e Kaspire','Kastle and Kaspire')}>{t('A Kastle é recusada para criar ou abrir Cofres nesta versão. A Kaspire ainda não tem derivação reproduzível validada. O Deploy público com ambas continua disponível.','Kastle is refused for creating or opening Vaults in this version. Kaspire does not yet have validated reproducible derivation. Public Deploy with both remains available.')}</Note>
        </>
      },
      {
        id:'nodes',group:'operate',icon:<Network size={18}/>,
        title:t('Nós de armazenamento e rede','Storage nodes and network'),
        keywords:'nó público privado wss tls registo github descoberta 30 segundos replicação quota ed25519',
        body:<>
          <p>{t('Os nós de armazenamento CellCloud guardam células, manifestos e recibos. Não são nós Kaspa, não mineram e não recebem KAS automaticamente.','CellCloud storage nodes store cells, manifests and receipts. They are not Kaspa nodes, they do not mine and they do not receive KAS automatically.')}</p>
          <div className="doc-two-col">
            <article><h3>{t('Nó de armazenamento público','Public storage node')}</h3><ul className="doc-list"><li>{t('Endpoint WSS com TLS válido, por exemplo wss://host/peer.','WSS endpoint with valid TLS, for example wss://host/peer.')}</li><li>{t('Registo público no GitHub com nome, URL e nodeId Ed25519.','Public GitHub registration with name, URL and Ed25519 nodeId.')}</li><li>{t('Pode aceitar uploads públicos por carteira, se o operador ativar a política.','It can accept public wallet uploads if the operator enables the policy.')}</li><li>{t('Para receber uma ronda: payout assinado, endpoint estável e provas PoR válidas.','To receive a round: signed payout, stable endpoint and valid PoR proofs.')}</li></ul></article>
            <article><h3>{t('Nó de armazenamento privado','Private storage node')}</h3><ul className="doc-list"><li>{t('Corre em loopback e usa um token de operador local.','Runs on loopback and uses a local operator token.')}</li><li>{t('Não é registado publicamente e não recebe ligações externas.','It is not publicly registered and receives no external connections.')}</li><li>{t('Serve para testar armazenamento e diagnóstico neste computador.','Used to test storage and diagnostics on this computer.')}</li></ul></article>
          </div>
          <ul className="doc-list">
            <li>{t('A app lê o diretório inicial revisto e os registos públicos abertos no GitHub. Cada nó tem de responder com a sua identidade Ed25519; a disponibilidade é verificada a cada 30 segundos enquanto a app está visível.','The app reads the reviewed seed directory and open public GitHub registrations. Each node must answer with its Ed25519 identity; availability is checked every 30 seconds while the app is visible.')}</li>
            <li>{t('Os nós de armazenamento podem replicar cópias completas entre até três peers configurados. A replicação é assíncrona.','Storage nodes can replicate full copies between up to three configured peers. Replication is asynchronous.')}</li>
            <li>{t('Não existe quórum global, cobertura PoR contínua, recompensa automática ou resolução de conflitos entre operadores.','There is no global quorum, continuous PoR coverage, automatic reward or cross-operator conflict resolution.')}</li>
            <li>{t('Em Nós, cada operador mostra há quanto tempo está online desde o último arranque do processo. No Deploy podes escolher 1 a 3 nós compatíveis e a app indica quantos receberam a publicação.','In Nodes, each operator shows how long it has been online since the process last started. In Deploy you can choose 1 to 3 compatible nodes and the app reports how many received the publication.')}</li>
            <li>{t('A app Windows atualiza-se sozinha a partir de releases assinadas: verifica assinatura Ed25519, SHA-256 e URL, instala e mantém uma versão boa conhecida para rollback. A chave privada de assinatura fica offline.','The Windows app updates itself from signed releases: it checks the Ed25519 signature, SHA-256 and URL, installs, and keeps a known-good version for rollback. The private signing key stays offline.')}</li>
          </ul>
          <Code>{`git clone https://github.com/bananaishere/Kaspa-CellCloud-Storage-Node.git
cd Kaspa-CellCloud-Storage-Node
pnpm install --frozen-lockfile --ignore-scripts
pnpm verify
node bin/cellcloud-node.mjs init --out cellcloud-node.json`}</Code>
          <p><a className="doc-inline-link" href="https://github.com/bananaishere/Kaspa-CellCloud-Storage-Node/blob/main/docs/PUBLIC_TESTNET.md" target="_blank" rel="noopener noreferrer">{t('Guia completo de operadores','Full operator guide')}<ExternalLink size={13}/></a> · <a className="doc-inline-link" href="https://github.com/bananaishere/Kaspa-CellCloud-Storage-Node/releases" target="_blank" rel="noopener noreferrer">{t('Releases do nó Windows','Windows node releases')}<ExternalLink size={13}/></a> · <a className="doc-inline-link" href="https://github.com/bananaishere/Kaspa-CellCloud-Storage-Node" target="_blank" rel="noopener noreferrer">{t('Repositório público','Public repository')}<ExternalLink size={13}/></a></p>
        </>
      },
      {
        id:'orbit',group:'operate',icon:<Database size={18}/>,
        title:t('Orbit: base de dados para apps','Orbit: app database'),
        keywords:'orbit kasorbit supabase firebase base de dados login carteira perfil perfil cifrado app dono metadados 250 tkas 250 kas 6 meses licença',
        body:<>
          <p>{t('O Orbit é uma camada de dados privada para apps, executada no nó do dono da app. Funciona como uma alternativa simples a Supabase ou Firebase: o dono cria um projeto, publica a app e os utilizadores entram com a carteira Kaspa. Os registos são cifrados no browser antes de chegar ao nó.','Orbit is a private data layer for apps, running on the app owner’s node. It is a simple alternative to Supabase or Firebase: the owner creates a project, publishes the app, and users sign in with a Kaspa wallet. Records are encrypted in the browser before reaching the node.')}</p>
          <div className="doc-split"><div><span>250</span><strong>tKAS / 6 {t('meses','months')}</strong></div><div><span>250</span><strong>KAS / 6 {t('meses','months')}</strong></div><div><span>100%</span><strong>{t('Plataforma','Platform')}</strong></div></div>
          <Note tone="note" title={t('Preço e licença','Price and licence')}>{t('O dono paga 250 tKAS por projeto e por 6 meses na Testnet-10. Na mainnet serão 250 KAS por 6 meses; pagamentos mainnet continuam desativados. Cada projeto novo recebe uma licença de piloto de 6 meses. Para a licença paga, usa Pagar 250 tKAS / 6 meses na página Orbit com a carteira do dono: a app envia a transação para a tesouraria e o nó ativa após a confirmação. O token assinado manual continua disponível como alternativa. Os utilizadores finais não pagam.','The owner pays 250 tKAS per project for six months on Testnet-10. On mainnet it will be 250 KAS for six months; mainnet payments remain disabled. Each new project receives a six-month pilot licence. For a paid licence, use Pay 250 tKAS / 6 months on the Orbit page with the owner wallet: the app sends the transaction to the treasury and the node activates after confirmation. The manual signed token remains available as a fallback. End users do not pay.')}</Note>
          <h3>{t('Do lado do dono da app','On the app owner side')}</h3>
          <ol className="doc-steps">
            <li><strong>{t('Atualiza o nó','Update the node')}</strong><span>{t('O Orbit faz parte do nó de armazenamento. Usa a release atual e mantém o WSS e o token de operador guardados.','Orbit is part of the storage node. Use the current release and keep the WSS endpoint and operator token safe.')}</span></li>
            <li><strong>{t('Cria o projeto','Create the project')}</strong><span>{t('Em Orbit, liga ao nó com o URL WSS e o token de operador, confirma o nodeId e cria um projeto com o nome, a carteira do dono e a origem exata da app.','In Orbit, connect to the node with the WSS URL and operator token, confirm the nodeId and create a project with the name, owner wallet and exact app origin.')}</span></li>
            <li><strong>{t('Copia a configuração','Copy the configuration')}</strong><span>{t('Copia projectId, appKey, nodeId, URL e network para a app. A appKey é pública; não é uma chave de administração.','Copy projectId, appKey, nodeId, URL and network into the app. The appKey is public; it is not an admin key.')}</span></li>
            <li><strong>{t('Publica a app com o SDK','Publish the app with the SDK')}</strong><span>{t('Inclui o orbit-client.js no bundle, liga ao nó e usa as coleções. A app tem de ser publicada na origem autorizada no projeto.','Bundle orbit-client.js, connect to the node and use collections. The app must be published on the origin authorised in the project.')}</span></li>
            <li><strong>{t('Paga a licença','Pay the licence')}</strong><span>{t('Na página Orbit, liga a carteira do dono e usa Pagar 250 tKAS / 6 meses. A app envia a transação para a tesouraria e o nó ativa a licença após a confirmação. A licença de piloto cobre os primeiros 6 meses.','On the Orbit page, connect the owner wallet and use Pay 250 tKAS / 6 months. The app sends the transaction to the treasury and the node activates the licence after confirmation. The pilot licence covers the first six months.')}</span></li>
          </ol>
          <h3>{t('Do lado do utilizador','On the user side')}</h3>
          <p>{t('O utilizador abre a app, liga a carteira Kaspa e assina dois pedidos: um desafio de login e uma mensagem fixa que deriva a chave local. A partir daí, o perfil e os registos são lidos e escritos sem pedir a seed.','The user opens the app, connects a Kaspa wallet and signs two requests: a login challenge and a fixed message that derives the local key. After that, the profile and records are read and written without asking for the seed.')}</p>
          <Code>{`import {createOrbit} from './orbit-client.js';

const orbit = createOrbit({
  url: 'wss://o-teu-no/peer',
  networkId: 'testnet-10',
  projectId: '…',
  appKey: '…',
  nodeId: '…',
  wallet: {address, publicKey, signMessage}
});

await orbit.signIn();
await orbit.profile.put('me', {name: 'Ana', locale: 'pt'});
const profile = await orbit.profile.get('me');
await orbit.collection('notes').put('n1', {text: 'Olá'});`}</Code>
          <div className="doc-two-col">
            <article><h3>{t('O que o dono vê','What the owner sees')}</h3><ul className="doc-list"><li>{t('Nome do projeto, origem, carteira do dono e estado da licença.','Project name, origin, owner wallet and licence state.')}</li><li>{t('Número de utilizadores, coleções, registos, tamanhos e datas.','Number of users, collections, records, sizes and dates.')}</li><li>{t('Nunca vê o conteúdo, a lista individual de carteiras, a chave ou a seed.','Never sees content, the individual wallet list, the key or the seed.')}</li></ul></article>
            <article><h3>{t('O que o nó guarda','What the node stores')}</h3><ul className="doc-list"><li>{t('Ciphertext AES-256-GCM, IV, carteira, coleção, id, tamanho e datas.','AES-256-GCM ciphertext, IV, wallet, collection, id, size and dates.')}</li><li>{t('A chave é derivada de uma assinatura da carteira e nunca é enviada.','The key is derived from a wallet signature and is never uploaded.')}</li><li>{t('Sem a carteira original não há recuperação do conteúdo.','Without the original wallet there is no content recovery.')}</li></ul></article>
          </div>
          <Note tone="warning" title={t('Limites atuais','Current limits')}>{t('Cada registo até 64 KiB; 10.000 registos por utilizador; 10.000 utilizadores e 256 MiB por projeto; 8 projetos por nó. É uma base de dados de chave-valor, não SQL. O dono pode apagar o projeto, mas não ler os registos. A app publicada e o código que corre no browser continuam a ser a fronteira de confiança do utilizador.','Each record up to 64 KiB; 10,000 records per user; 10,000 users and 256 MiB per project; 8 projects per node. It is a key-value database, not SQL. The owner can delete the project but cannot read the records. The published app and the code running in the browser remain the user’s trust boundary.')}</Note>
          <Note tone="warning" title={t('Licença e mainnet','Licence and mainnet')}>{t('A licença de piloto é criada localmente pelo nó e dura 6 meses. A licença paga pode ser comprada na página Orbit com a carteira do dono; o nó verifica a transação e ativa os 6 meses. O token assinado manual é emitido fora do nó com a chave privada da CellCloud, que fica offline; só a chave pública está no código. Não há pagamentos mainnet nesta versão.','The pilot licence is created locally by the node and lasts six months. A paid licence can be bought on the Orbit page with the owner wallet; the node verifies the transaction and activates six months. The manual signed token is issued outside the node with CellCloud’s offline private key; only the public key is in the code. There are no mainnet payments in this version.')}</Note>
        </>
      },
      {
        id:'retention',group:'operate',icon:<ShieldCheck size={18}/>,
        title:t('Retenção e cópias','Retention and copies'),
        keywords:'retenção prova retenção por leitura cópia nó completa parcial disponibilidade',
        body:<>
          <p>{t('Uma prova de retenção é um recibo assinado pelo nó depois de reler as células que guarda. A app envia um nonce e verifica a assinatura, a identidade, o manifesto, a transação, a raiz Merkle e a idade do recibo.','A retention proof is a receipt signed by the node after re-reading the cells it stores. The app sends a nonce and verifies the signature, identity, manifest, transaction, Merkle root and receipt age.')}</p>
          <dl className="doc-definitions">
            <div><dt>{t('Prova completa','Complete proof')}</dt><dd>{t('O nó tem todas as células da publicação e relê-as antes de assinar.','The node has every cell in the publication and re-reads them before signing.')}</dd></div>
            <div><dt>{t('Prova parcial','Partial proof')}</dt><dd>{t('O nó tem apenas as células que lhe foram atribuídas numa distribuição.','The node has only the cells assigned to it in a placement.')}</dd></div>
            <div><dt>{t('O que prova','What it proves')}</dt><dd>{t('Que o nó conseguiu ler as células no momento indicado.','That the node could read the cells at the indicated time.')}</dd></div>
            <div><dt>{t('O que não prova','What it does not prove')}</dt><dd>{t('Disponibilidade futura, retenção permanente, independência de máquinas ou pagamento.','Future availability, permanent retention, machine independence or payment.')}</dd></div>
          </dl>
          <p>{t('A amostra PoR lê quatro células escolhidas pelo nonce e devolve os bytes com os caminhos Merkle. Prova a leitura dessas células, não o ficheiro inteiro.','The PoR sample reads four cells chosen by the nonce and returns the bytes with Merkle paths. It proves the read of those cells, not the whole file.')}</p>
          <Note tone="note" title={t('Onde ver','Where to see it')}>{t('Em Ficheiros ou Apps, abre uma publicação concluída e usa Verificar retenção ou Verificar amostra PoR. Podes exportar os recibos assinados como evidência local. O resultado não é um registo on-chain nem um pagamento.','In Files or Apps, open a completed publication and use Check retention or Check PoR sample. You can export the signed receipts as local evidence. The result is not an on-chain record or a payment.')}</Note>
        </>
      },
      {
        id:'backup',group:'operate',icon:<HardDrive size={18}/>,
        title:t('Backup e recuperação','Backup and recovery'),
        keywords:'backup restauro recuperação identidade token peer nó pasta nova receita',
        body:<>
          <p>{t('O backup protege identidades, recibos, manifestos, células, históricos assinados e os projetos/registos cifrados do Orbit. Não é um formato cifrado: contém chaves privadas e tokens. Guarda-o fora do Git, numa cópia cifrada e fora da máquina, e testa o restauro.','A backup protects identities, receipts, manifests, cells, signed histories and Orbit projects/encrypted records. It is not an encrypted format: it contains private keys and tokens. Keep it outside Git, in an encrypted copy and off-machine, and test the restore.')}</p>
          <p>{t('O restauro valida os ficheiros dos projetos Orbit e reporta projetos, utilizadores, registos e bytes. O conteúdo continua cifrado; sem a carteira original de cada utilizador não há forma de o abrir.','Restore validates the Orbit project files and reports projects, users, records and bytes. Content remains encrypted; without each user’s original wallet it cannot be opened.')}</p>
          <h3>{t('Nó CellCloud','CellCloud node')}</h3>
          <Code>{`node bin/cellcloud-node.mjs backup .local/cellcloud-node .local/private-backup-new
node bin/cellcloud-node.mjs restore .local/private-backup-new .local/private-restore-new`}</Code>
          <ul className="doc-list">
            <li>{t('O restauro exige uma pasta nova; nunca restaurares sobre a pasta original.','Restore requires a new folder; never restore over the original folder.')}</li>
            <li>{t('Um nó restaurado fica em modo de verificação de pagamentos até ser reconciliado. Não o corras ao lado do original como se fosse outra identidade.','A restored node stays in payment-verification mode until reconciled. Do not run it beside the original as if it were another identity.')}</li>
            <li>{t('O backup inclui a identidade privada do nó, grants e recibos assinados.','The backup includes the node private identity, grants and signed receipts.')}</li>
          </ul>
          <h3>{t('Peer e histórico assinado','Peer and signed history')}</h3>
          <p>{t('O percurso P2P usa scripts/peer-backup.mjs create|restore. O restauro valida hashes, identidade, assinaturas de pagamento, manifestos, autoria e todas as células. Um recibo restaurado pode voltar a verificar o mesmo transactionId, mas não pode iniciar um novo envio.','The P2P path uses scripts/peer-backup.mjs create|restore. Restore validates hashes, identity, payment signatures, manifests, authorship and every cell. A restored receipt can re-verify the same transactionId, but cannot initiate a new send.')}</p>
          <p>{t('Para a identidade do registo de versões, usa o backup do nó que inclui a identidade privada e os históricos assinados. A recuperação apenas pública pode ser configurada com CELLCLOUD_VERSION_PUBLIC_KEY, mas fica em leitura.','For the version-registry identity, use the node backup that includes the private identity and signed histories. Public-only recovery can be configured with CELLCLOUD_VERSION_PUBLIC_KEY, but remains read-only.')}</p>
        </>
      },
      {
        id:'security',group:'operate',icon:<ShieldCheck size={18}/>,
        title:t('Segurança e privacidade','Security and privacy'),
        keywords:'segurança chave seed privacidade ameaça auditoria frontend extensão malware público cofre',
        body:<>
          <p>{t('A segurança depende de vários limites: o browser, a extensão da carteira, o nó, o RPC e o visualizador. Nenhum deles deve ser tratado como confiável por omissão.','Security depends on several boundaries: the browser, wallet extension, node, RPC and viewer. None should be treated as trusted by default.')}</p>
          <div className="doc-security-grid">
            <article><KeyRound size={18}/><h3>{t('Chaves','Keys')}</h3><p>{t('A app nunca recebe a seed nem a chave privada. A identidade do nó é Ed25519 e é separada da carteira.','The app never receives the seed or private key. Node identity is Ed25519 and separate from the wallet.')}</p></article>
            <article><ShieldCheck size={18}/><h3>{t('Isolamento','Isolation')}</h3><p>{t('Cada publicação abre numa origem própria. O código não partilha DOM, localStorage, token ou fatores com a app da carteira.','Each publication opens on its own origin. Code does not share DOM, localStorage, token or factors with the wallet app.')}</p></article>
            <article><TriangleAlert size={18}/><h3>{t('Limites','Limits')}</h3><p>{t('Sem auditoria independente, sem proteção contra malware ou captura de ecrã, sem retenção garantida.','No independent audit, no protection against malware or screen capture, no guaranteed retention.')}</p></article>
          </div>
          <Note tone="danger" title={t('Conteúdo público é público','Public content is public')}>{t('Ficheiros e sites publicados podem ser descarregados por qualquer pessoa com o link. Só os Cofres cifram conteúdo. Não coloques segredos, chaves, .env ou dados pessoais em publicações públicas.','Published files and sites can be downloaded by anyone with the link. Only Vaults encrypt content. Do not put secrets, keys, .env files or personal data in public publications.')}</Note>
          <Note tone="note" title={t('Atualizações assinadas','Signed updates')}>{t('O nó Windows só instala uma atualização depois de verificar a assinatura Ed25519 do manifesto, o SHA-256 e o URL. A chave pública está fixada no código; a privada fica offline. Se a nova versão não arrancar ou falhar a verificação, o nó regressa à última versão boa conhecida. As verificações correm diariamente às 04:00.','The Windows node installs an update only after checking the manifest’s Ed25519 signature, the SHA-256 and the URL. The public key is pinned in code; the private key stays offline. If the new version does not start or fails verification, the node returns to the last known good version. Checks run daily at 04:00.')}</Note>
        </>
      },
      {
        id:'limits',group:'operate',icon:<Boxes size={18}/>,
        title:t('Limites e preços','Limits and pricing'),
        keywords:'preço tabela limite 5 gib 500 mib pdf 1000 entradas update taxa',
        body:<>
          <p>{t('Os valores abaixo são os do piloto. A taxa de rede é sempre separada e depende da transação.','The values below are the pilot’s. The network fee is always separate and depends on the transaction.')}</p>
          <table className="doc-table"><caption>{t('Deploy','Deploy')}</caption><thead><tr><th>{t('Plano','Tier')}</th><th>{t('Limite','Limit')}</th><th>{t('Preço','Price')}</th></tr></thead><tbody>
            <tr><td>Micro</td><td>5 MiB</td><td>50 tKAS</td></tr><tr><td>Standard</td><td>50 MiB</td><td>100 tKAS</td></tr><tr><td>Heavy</td><td>500 MiB</td><td>250 tKAS</td></tr><tr><td>Super Heavy</td><td>1 GiB</td><td>500 tKAS</td></tr><tr><td>Enterprise</td><td>2 GiB</td><td>800 tKAS</td></tr><tr><td>Enterprise Plus</td><td>5 GiB</td><td>800 + 200/GiB (above 2 GiB)</td></tr>
          </tbody></table>
          <table className="doc-table"><caption>{t('UPDATE','UPDATE')}</caption><thead><tr><th>{t('Tamanho','Size')}</th><th>{t('Preço','Price')}</th></tr></thead><tbody>
            <tr><td>≤ 100 MiB</td><td>10 tKAS</td></tr><tr><td>100–500 MiB</td><td>50 tKAS</td></tr><tr><td>500 MiB–1 GiB</td><td>100 tKAS</td></tr><tr><td>1–2 GiB</td><td>150 tKAS</td></tr><tr><td>&gt; 2 GiB</td><td>+50 tKAS/GiB</td></tr>
          </tbody></table>
          <ul className="doc-list">
            <li>{t('Limite de transporte: 5 GiB por publicação; Cofres: 500 MiB.','Transport limit: 5 GiB per publication; Vaults: 500 MiB.')}</li>
            <li>{t('ZIP: até 1.000 entradas, diretório central até 4 MiB, métodos STORE/DEFLATE e ZIP64.','ZIP: up to 1,000 entries, central directory up to 4 MiB, STORE/DEFLATE and ZIP64.')}</li>
            <li>{t('Site: conteúdo expandido até 500 MiB e 64 MiB por recurso.','Site: expanded content up to 500 MiB and 64 MiB per resource.')}</li>
            <li>{t('PDF: 32 MiB, 1.000 páginas e 8 milhões de pixels por canvas.','PDF: 32 MiB, 1,000 pages and 8 million pixels per canvas.')}</li>
            <li>{t('Divisão 90% pool / 10% plataforma, mais taxa de rede; fee cap de 0,1 KAS.','90% pool / 10% platform split, plus network fee; fee cap of 0.1 KAS.')}</li>
            <li>{t('Nó privado: publicar no teu próprio nó é gratuito; a plataforma ganha em publicações públicas e UPDATE pagos.','Private node: publishing to your own node is free; the platform earns on public publications and paid updates.')}</li>
            <li>{t('Orbit: 250 tKAS por projeto e por 6 meses na Testnet; 250 KAS por 6 meses na mainnet, desativada.','Orbit: 250 tKAS per project for six months on Testnet; 250 KAS for six months on mainnet, disabled.')}</li>
          </ul>
          <Note tone="note" title={t('Recompensas em Testnet','Testnet rewards')}>{t('Os 90% da pool são distribuídos por rondas depois de provas PoR verificadas. Um nó sem provas válidas não recebe. O relatório de cada ronda confirma o valor, o endereço assinado e que o pagamento saiu da pool. Duas rondas de 100 tKAS já foram pagas na Testnet-10. tKAS não tem valor monetário e não há garantia de rendimento.','The 90% pool is distributed in rounds after verified PoR proofs. A node without valid proofs receives nothing. Each round report checks the amount, the signed address and that the payment came from the pool. Two 100 tKAS rounds have already been paid on Testnet-10. tKAS has no monetary value and there is no income guarantee.')}</Note>
        </>
      },
      {
        id:'troubleshooting',group:'operate',icon:<TriangleAlert size={18}/>,
        title:t('Resolução de problemas','Troubleshooting'),
        keywords:'erro carteira rede nó pendente assinatura pdf cofre link 404 token desligado',
        body:<>
          <p>{t('Começa pelo estado que a app mostra. Um pagamento pendente não significa que devas pagar outra vez.','Start with the state the app shows. A pending payment does not mean you should pay again.')}</p>
          <table className="doc-table doc-table-trouble"><thead><tr><th>{t('Sintoma','Symptom')}</th><th>{t('Causa provável','Likely cause')}</th><th>{t('Ação','Action')}</th></tr></thead><tbody>
            <tr><td>{t('Carteira não detetada','Wallet not detected')}</td><td>{t('Extensão ausente, bloqueada ou noutro navegador.','Extension missing, disabled or in another browser.')}</td><td>{t('Abre a app no navegador onde a extensão está instalada e recarrega.','Open the app in the browser where the extension is installed and reload.')}</td></tr>
            <tr><td>{t('Rede errada','Wrong network')}</td><td>{t('A conta não está em Testnet-10.','The account is not on Testnet-10.')}</td><td>{t('Muda a rede na extensão e volta a ligar a carteira.','Switch the network in the extension and reconnect the wallet.')}</td></tr>
            <tr><td>{t('Sem nós disponíveis','No nodes available')}</td><td>{t('Diretório vazio, nó offline ou WSS inacessível.','Empty directory, offline node or unreachable WSS.')}</td><td>{t('Abre Nós, verifica o estado e tenta outro operador.','Open Nodes, check status and try another operator.')}</td></tr>
            <tr><td>{t('Publicação pendente','Publication pending')}</td><td>{t('Falta confirmação, autoria ou o recibo foi interrompido.','Confirmation or authorship is missing, or the receipt was interrupted.')}</td><td>{t('Usa Continuar em Pendentes com a mesma carteira e nó. Não repitas o upload.','Use Continue under Pending with the same wallet and node. Do not repeat the upload.')}</td></tr>
            <tr><td>{t('Confirmada mas ainda pendente','Confirmed but still pending')}</td><td>{t('Estado local desatualizado ou um nó secundário falhou.','Local state is stale or a secondary node failed.')}</td><td>{t('Abre o registo e usa Verificar agora ou Continuar. Não pagues outra vez; a confirmação do nó principal é autoritativa.','Open the record and use Check now or Continue. Do not pay again; the primary node confirmation is authoritative.')}</td></tr>
            <tr><td>{t('Nó secundário não responde','Secondary node does not respond')}</td><td>{t('Endpoint offline, grant de placement indisponível ou contexto de pagamento diferente.','Offline endpoint, unavailable placement grant or a different payment context.')}</td><td>{t('A app mantém o nó principal, mostra um aviso e o link continua ativo. Não é criado um novo pagamento.','The app keeps the primary node, shows a warning and the link stays active. No new payment is created.')}</td></tr>
            <tr><td>{t('Assinatura recusada','Signature declined')}</td><td>{t('A extensão recusou ou expirou o pedido.','The extension declined or the request expired.')}</td><td>{t('Revê os valores e tenta de novo; não há envio automático.','Review the amounts and try again; there is no automatic submission.')}</td></tr>
            <tr><td>{t('Link não abre','Link does not open')}</td><td>{t('Nó inacessível, peer errado ou link incompleto.','Unreachable node, wrong peer or incomplete link.')}</td><td>{t('Copia o link completo na Biblioteca e confirma os peers.','Copy the complete link from the Library and check the peers.')}</td></tr>
            <tr><td>{t('PDF em branco','Blank PDF')}</td><td>{t('Documento protegido, inválido ou acima dos limites.','Protected, invalid or over-limit document.')}</td><td>{t('Descarrega o original; o leitor não abre documentos protegidos.','Download the original; the reader does not open protected documents.')}</td></tr>
            <tr><td>{t('Cofre não abre','Vault does not open')}</td><td>{t('Carteira diferente, palavra-passe errada ou Kastle.','Different wallet, wrong password or Kastle.')}</td><td>{t('Usa a mesma conta KasWare e a palavra-passe original. Não há recuperação sem os dois fatores.','Use the same KasWare account and original password. There is no recovery without both factors.')}</td></tr>
          </tbody></table>
        </>
      },
      {
        id:'reference',group:'reference',icon:<Terminal size={18}/>,
        title:t('Referência rápida','Quick reference'),
        keywords:'comandos cli build test dev peer node backup restore variáveis ambiente',
        body:<>
          <h3>{t('App local','Local app')}</h3>
          <Code>{`git clone https://github.com/bananaishere/kaspacellcloud.git
cd kaspacellcloud
pnpm install --frozen-lockfile
pnpm test
pnpm dev
pnpm build`}</Code>
          <h3>{t('Nó peer local','Local peer node')}</h3>
          <Code>{`pnpm peer-node --network testnet-10 --port 6091 \\
  --data .local/browser-peer-node --quota 1073741824`}</Code>
          <h3>{t('Nó público','Public node')}</h3>
          <Code>{`git clone https://github.com/bananaishere/Kaspa-CellCloud-Storage-Node.git
cd Kaspa-CellCloud-Storage-Node
pnpm install --frozen-lockfile --ignore-scripts
pnpm verify
node bin/cellcloud-node.mjs init --out cellcloud-node.json
node bin/cellcloud-node.mjs check --config cellcloud-node.json
node bin/cellcloud-node.mjs start --config cellcloud-node.json
node bin/cellcloud-node.mjs doctor --config cellcloud-node.json`}</Code>
          <h3>{t('Backup e restauro','Backup and restore')}</h3>
          <Code>{`node bin/cellcloud-node.mjs backup .local/cellcloud-node .local/private-backup-new
node bin/cellcloud-node.mjs restore .local/private-backup-new .local/private-restore-new`}</Code>
          <Note tone="warning">{t('O restauro exige uma pasta nova. Os backups contêm identidade privada e tokens; não são um formato cifrado. Guarda-os fora do Git e testa o restauro.','Restore requires a new folder. Backups contain private identity and tokens; they are not an encrypted format. Keep them outside Git and test the restore.')}</Note>
          <p><a className="doc-inline-link" href="https://github.com/bananaishere/kaspacellcloud/tree/main/docs" target="_blank" rel="noopener noreferrer">{t('Documentação técnica no GitHub','Technical documentation on GitHub')}<ExternalLink size={13}/></a> · <a className="doc-inline-link" href="https://github.com/bananaishere/kaspacellcloud" target="_blank" rel="noopener noreferrer">{t('Repositório da app','App repository')}<ExternalLink size={13}/></a> · <a className="doc-inline-link" href="https://github.com/bananaishere/Kaspa-CellCloud-Storage-Node/releases" target="_blank" rel="noopener noreferrer">{t('Releases do nó','Node releases')}<ExternalLink size={13}/></a></p>
        </>
      },
      {
        id:'glossary',group:'reference',icon:<FileText size={18}/>,
        title:t('Glossário','Glossary'),
        keywords:'glossário termos definições manifesto célula stripe merkle hash cofre peer',
        body:<>
          <dl className="doc-definitions">
            <div><dt>SHA-256</dt><dd>{t('Função de hash usada para identificar conteúdo, células e manifestos.','Hash function used to identify content, cells and manifests.')}</dd></div>
            <div><dt>Merkle root</dt><dd>{t('Resumo de uma árvore de hashes. Prova que um conjunto de células pertence à publicação.','Digest of a hash tree. Proves a set of cells belongs to the publication.')}</dd></div>
            <div><dt>Peer</dt><dd>{t('Nó CellCloud com identidade Ed25519 e endpoint WebSocket.','CellCloud node with an Ed25519 identity and WebSocket endpoint.')}</dd></div>
            <div><dt>WSS</dt><dd>{t('WebSocket seguro sobre TLS. Obrigatório para nós públicos.','Secure WebSocket over TLS. Required for public nodes.')}</dd></div>
            <div><dt>KIP-5</dt><dd>{t('Formato de assinatura de mensagens Kaspa usado na autoria e nos Cofres.','Kaspa message-signing format used for authorship and Vaults.')}</dd></div>
            <div><dt>SIGHASH_ALL</dt><dd>{t('Modo de assinatura que cobre toda a transação.','Signature mode covering the entire transaction.')}</dd></div>
            <div><dt>PoR</dt><dd>{t('Proof of Retrievability contínuo. As provas de retenção atuais são leituras datadas, não um PoR contínuo com incentivos.','Continuous Proof of Retrievability. Current retention proofs are dated reads, not continuous PoR with incentives.')}</dd></div>
            <div><dt>Mainnet</dt><dd>{t('Rede principal Kaspa. Nesta versão está desativada para uploads e pagamentos.','Kaspa main network. In this version it is disabled for uploads and payments.')}</dd></div>
            <div><dt>{t('Atualização assinada','Signed update')}</dt><dd>{t('Pacote com manifesto assinado por Ed25519, SHA-256 e URL verificados. Se falhar, o nó volta à última versão boa.','Package with an Ed25519-signed manifest, verified SHA-256 and URL. If it fails, the node returns to the last known good version.')}</dd></div>
            <div><dt>Uptime</dt><dd>{t('Tempo desde o último arranque do processo do nó. Não é um histórico de SLA nem prova de retenção.','Time since the node process last started. It is not an SLA history or proof of retention.')}</dd></div>
            <div><dt>{t('Código aberto','Open source')}</dt><dd>{t('App e nó publicados no GitHub com licença MIT, testes e histórico de commits verificáveis.','App and node published on GitHub under the MIT license, with tests and verifiable commit history.')}</dd></div>
          </dl>
        </>
      }
    ];
    if(!q)return list;
    return list.filter(section=>normalize(section.title+' '+section.keywords+' '+section.id).includes(q));
  },[q,en]);

  const visibleIds=useMemo(()=>new Set(sections.map(section=>section.id)),[sections]);

  return <div className="docs-page">
    <header className="docs-hero">
      <div>
        <span className="eyebrow">CELLCLOUD / DOCUMENTATION</span>
        <h1>{t('Documentação','Documentation')}</h1>
        <p>{t('Guia completo da aplicação: conceitos, publicação, pagamentos, autoria, explorador, cofres, nós e segurança. Código aberto em repositórios públicos, com licença MIT.','Complete application guide: concepts, publishing, payments, authorship, explorer, vaults, nodes and security. Open source in public repositories under the MIT license.')}</p>
      </div>
      <div className="docs-hero-actions">
        <button className="primary" type="button" onClick={()=>go('quickstart')}><BookOpen size={16}/>{t('Começar','Get started')}</button>
        <a className="secondary" href={whitepaperUrl} target="_blank" rel="noopener noreferrer"><FileCheck2 size={16}/>Whitepaper<ExternalLink size={14}/></a>
        <a className="secondary" href="https://github.com/bananaishere/kaspacellcloud" target="_blank" rel="noopener noreferrer"><GitBranch size={16}/>{t('Código aberto','Open source')}<ExternalLink size={14}/></a>
        <button className="secondary" type="button" onClick={()=>window.print()}><Printer size={16}/>{t('Imprimir / PDF','Print / PDF')}</button>
      </div>
    </header>

    <div className="docs-quick">
      <button type="button" onClick={()=>go('publish')}><HardDrive size={18}/><span><strong>{t('Publicar','Publish')}</strong><small>{t('Ficheiros, sites e ZIPs','Files, sites and ZIPs')}</small></span></button>
      <button type="button" onClick={()=>go('payment')}><Wallet size={18}/><span><strong>{t('Pagar','Pay')}</strong><small>{t('Revisão, assinatura e confirmação','Review, signature and confirmation')}</small></span></button>
      <button type="button" onClick={()=>go('versions')}><GitBranch size={18}/><span><strong>{t('Versões','Versions')}</strong><small>{t('UPDATE, ROLLBACK e autoria','UPDATE, ROLLBACK and authorship')}</small></span></button>
      <button type="button" onClick={()=>go('nodes')}><Network size={18}/><span><strong>{t('Operar nós','Operate nodes')}</strong><small>{t('WSS, registo e réplica','WSS, registration and replication')}</small></span></button>
    </div>

    <div className="docs-layout">
      <aside className="docs-toc" aria-label={t('Índice da documentação','Documentation index')}>
        <label className="docs-search"><Search size={15}/><input value={query} onChange={event=>setQuery(event.target.value)} type="search" placeholder={t('Pesquisar na documentação…','Search documentation…')} aria-label={t('Pesquisar na documentação','Search documentation')}/></label>
        {groups.map(group=>{
          const items=sections.filter(section=>section.group===group.id);
          if(!items.length)return null;
          return <div className="docs-toc-group" key={group.id}>
            <span>{en?group.en:group.pt}</span>
            {items.map(section=><button key={section.id} type="button" className={visibleIds.has(section.id)?'':'is-hidden'} onClick={()=>go(section.id)}><span>{section.icon}</span>{section.title}</button>)}
          </div>;
        })}
        {!sections.length&&<p className="docs-empty">{t('Sem resultados.','No results.')}</p>}
      </aside>

      <div className="docs-content">
        {sections.map(section=><section key={section.id} id={'doc-'+section.id} className="doc-section" aria-labelledby={'doc-'+section.id+'-title'}>
          <div className="doc-section-head"><span className="doc-section-icon">{section.icon}</span><h2 id={'doc-'+section.id+'-title'}>{section.title}</h2></div>
          <div className="doc-section-body">{section.body}</div>
        </section>)}
        {!sections.length&&<div className="doc-no-results"><Search size={28}/><h2>{t('Sem resultados','No results')}</h2><p>{t('Tenta outro termo ou limpa a pesquisa.','Try another term or clear the search.')}</p><button type="button" className="secondary" onClick={()=>setQuery('')}>{t('Limpar pesquisa','Clear search')}</button></div>}
        <section className="doc-whitepaper-cta">
          <span className="eyebrow">WHITEPAPER</span>
          <h2>{t('O modelo completo, num documento.','The full model, in one document.')}</h2>
          <p>{t('Arquitetura, protocolo de publicação, autoria, segurança, economia e limites. Versão 1.0, novembro de 2026.','Architecture, publication protocol, authorship, security, economics and limits. Version 1.0, November 2026.')}</p>
          <a className="primary" href={whitepaperUrl} target="_blank" rel="noopener noreferrer">{t('Abrir whitepaper','Open whitepaper')}<ExternalLink size={15}/></a>
        </section>
      </div>
    </div>
  </div>;
}
