// Complete in-app guide (PT/EN): what the app does, how it works, prices, privacy, security and limits.
// Update this file whenever product behaviour changes so the guide always matches the app.
import {getLanguage} from './i18n.js';
import {icon} from './ui.js';

const UPDATED_PT = 'Última atualização: 28 de dezembro de 2026';
const UPDATED_EN = 'Last updated: 28 December 2026';

export const GUIDE = {
  pt: {
    title: 'Tudo o que precisas de saber.',
    intro: 'O KaspaCell Cloud guarda páginas, álbuns e ficheiros em transações Kaspa e dá-te um Cofre privado cifrado no browser. Aqui está tudo: o que faz, como funciona, quanto custa e quais são os limites.',
    sections: [
      {id: 'oque', heading: 'O que é o KaspaCell Cloud', paragraphs: [
        'O <b>KaspaCell Cloud</b> é uma app da <a class="link" href="https://ramalhodigital.ramalholab.workers.dev/" target="_blank" rel="noopener noreferrer">RamalhoDigital</a> para criar e partilhar <b>células</b> na blockchain Kaspa. Uma célula é um conteúdo guardado no payload de uma transação Kaspa: uma página, uma imagem, um PDF, um ficheiro, um álbum de fotos ou um item cifrado do Cofre.',
        'Não há contas nem servidores de conteúdo: a carteira é a identidade e o link é o txid da transação. Quem abre um link não precisa de carteira.',
      ], bullets: [
        '<b>Criar</b> — 13 modelos de página prontos, álbum público de fotos, imagem e PDF/ficheiro, com pré-visualização ao vivo e publicação passo a passo.',
        '<b>As minhas células</b> — biblioteca associada ao endereço da carteira (catálogo + cópia local), com pesquisa, filtros, cópia do link, cópia offline e remoção da lista.',
        '<b>Cofre</b> — notas, despesas (com recibos, totais e CSV), marcadores e ficheiros com álbuns, cifrados no browser com uma palavra-passe; álbuns partilhados com palavra-passe.',
        '<b>Explorador</b> — links <code>/c/&lt;txid&gt;</code> e página <code>/abrir</code> para abrir e verificar qualquer célula pública.',
        'Design escuro/claro, PT/EN, desktop e mobile; código aberto no GitHub (licença MIT).',
        '<b>Testnet-10 apenas</b>: sem KAS real; a mainnet está desativada.',
      ]},
      {id: 'criar', heading: 'Criar: páginas, álbuns, imagens e ficheiros', paragraphs: [], bullets: [
        '<b>Página</b> — 13 modelos: Cartão de contacto (com QR opcional e foto de perfil), Página simples (título, mensagem, imagem opcional e QR), Menu / Loja (lista interativa com total), Ligações, Convite / Evento (data, contagem decrescente, mapa, RSVP), Código QR, Nota / Anúncio, Produto (preço, características e botão), Currículo, Perguntas frequentes, Lista de tarefas, Receita e Portfólio. O seletor mostra primeiro os 6 principais e “Ver todos os 13 modelos”.',
        '<b>Estilo sem código</b> — 6 cores, 4 estilos (Papel, Claro, Escuro, Papel antigo), 5 letras (modelo, sem serifa, clássica, redonda, mono), 4 fundos (liso, gradiente, pontos, linhas) aplicados à página, ao cartão ou a ambos, cantos redondos/retos e cor personalizada. Em “Mais opções” para não sobrecarregar o editor.',
        '<b>Foto de perfil</b> — opcional nos modelos Cartão de contacto, Currículo e Portfólio; substitui as iniciais e é reduzida (~10 KB) para caber numa célula.',
        '<b>Álbum público</b> — até 16 fotos com legenda, título, descrição, cor e estilo; as fotos são reduzidas no browser e podes escolher a qualidade (Alta 1600 px / 82%, Média 1200 px / 72%, Pequena 900 px / 62%). O visualizador mostra galeria, lightbox e descarregar foto.',
        '<b>Imagem</b> — JPG, PNG, SVG, WebP; podes manter o Original ou escolher Alta/Média/Pequena. Cada célula é uma transação e uma assinatura na carteira: reduzir a imagem diminui bastante as assinaturas (ex.: 628 KB: Original 15 células/16 assinaturas → Alta 2 células/3 assinaturas).',
        '<b>PDF / Ficheiro</b> — até 5,76 MB (128 células de 45 KB + manifesto). Imagens e PDFs são divididos automaticamente em células; o manifesto liga tudo com SHA-256.',
        '<b>Limite da página</b> — 48 KB por página (uma transação). A pré-visualização usa o mesmo isolamento do link final.',
        '<b>Publicação</b> — assinar → enviar → aceite. O resultado mostra o link, QR do link, copiar link, abrir no explorador e descarregar uma cópia <code>.kcell.json</code> com as transações assinadas.',
      ]},
      {id: 'cofre', heading: 'Cofre: privado e cifrado no browser', paragraphs: [
        'O Cofre é uma área privada ligada à tua carteira. A carteira é a identidade e a palavra-passe é a fechadura: a chave é derivada no browser com <b>PBKDF2-SHA256 (310 000 iterações)</b> e salt derivado do endereço, e os itens são cifrados com <b>AES-256-GCM</b> e IV aleatório de 12 bytes. A palavra-passe e a chave nunca saem do dispositivo. Não há recuperação de palavra-passe.',
      ], bullets: [
        '<b>Notas</b> — título e texto livre.',
        '<b>Despesas</b> — valor, moeda, data, local, categoria e nota; totais por moeda e exportação CSV; recibo opcional (foto reduzida, cifrada e ligada à despesa).',
        '<b>Marcadores</b> — link, título e nota.',
        '<b>Ficheiros</b> — qualquer ficheiro até 5,76 MB, com etiqueta de álbum opcional; filtros por álbum.',
        '<b>Partilhar álbum com palavra-passe</b> — as fotos de um álbum do Cofre são cifradas outra vez com uma chave derivada de uma palavra-passe de partilha independente (PBKDF2-SHA256 com salt aleatório) e publicadas como células cifradas. O link <code>/c/&lt;txid&gt;</code> só abre com essa palavra-passe. Não há autodestruição: para retirar acesso, deixa de partilhar a palavra-passe ou cria uma nova partilha; quem já viu as fotos pode ter guardado cópias.',
        'O catálogo guarda apenas endereço, txid, tamanho e data (título vazio e tipo fixo para o Cofre). Noutro dispositivo, com a mesma carteira e palavra-passe, o Cofre hidrata os metadados localmente depois de desbloquear.',
        '<b>Preços iguais ao resto da app</b>: sem plano mensal ativo, cada item do Cofre ou álbum partilhado paga 0,30 KAS na 1.ª transação; com o plano mensal ativo não paga fee da KaspaCell.',
      ]},
      {id: 'explorador', heading: 'Explorador e “As minhas células”', paragraphs: [
        'Todos os links publicados usam <code>/c/&lt;txid&gt;</code> e abrem no <b>Explorador</b>, uma página própria sem a barra lateral da app, com o logótipo a voltar à página inicial. A página <code>/abrir</code> é o mesmo Explorador para colar um link ou txid, com exemplos e aberturas recentes.',
      ], bullets: [
        'O visualizador lê primeiro o arquivo da KaspaCell (cópia assinada das transações) e confirma-a contra o txid com o WASM oficial da Kaspa; se não houver cópia de arquivo, lê a transação da API pública.',
        'Páginas correm num <code>iframe sandbox</code> isolado; imagens, PDFs e ficheiros são reconstruídos e verificados com SHA-256; álbuns verificam cada foto; células do Cofre aparecem como “Célula privada do Cofre”; álbuns partilhados pedem a palavra-passe.',
        'Metadados mostrados: tipo, tamanho, txid, estado (aceite/confirmações), origem (arquivo ou cadeia) e link “Ver no explorador TN10”.',
        'Em “As minhas células” vês tudo o que foi publicado com o teu endereço: pesquisa, filtros (páginas, imagens, álbuns, ficheiros), abrir, copiar link, descarregar cópia (reconstrói a partir do arquivo, incluindo álbuns) e remover da lista.',
        '“Remover” ou esconder só tira da lista: o conteúdo na blockchain e o link continuam a existir.',
      ]},
      {id: 'precos', heading: 'Preços e pagamentos', paragraphs: [
        'As mesmas regras aplicam-se a <b>toda a app</b> — Criar e Cofre (notas, despesas, marcadores, ficheiros e álbuns partilhados). Os valores são em <b>tKAS de teste</b> (Testnet-10, sem valor real). A taxa de rede Kaspa é sempre à parte e vai para os mineradores.',
      ], bullets: [
        '<b>Por publicação: 0,30 KAS</b> — fee da KaspaCell cobrada uma única vez, na 1.ª transação da publicação, como um output extra na mesma transação para o endereço público da tesouraria. As transações seguintes (álbuns, ficheiros, cofre) pagam apenas a taxa de rede. Numa publicação com 4 transações, a fee é 0,30 KAS e não 4 × 0,30.',
        '<b>Plano mensal: 14,90 KAS / 30 dias</b> (promoção de lançamento) — pré-pago, ligado à carteira que pagou, sem renovação automática. Cobre todas as publicações feitas com essa carteira, no Criar e no Cofre.',
        'O plano mensal compensa a partir de cerca de <b>50 publicações por mês</b> (14,90 ÷ 0,30 ≈ 49,7); quem publica menos paga por publicação.',
        '<b>Plano ativo</b> — o cartão mostra só “Plano mensal ativo · Ativo por 30 dias · sem fee da KaspaCell até dd/mm”. Não aparecem opções “Por publicação/Mensal” nem botão de renovação; não há renovação antecipada na interface.',
        '<b>Plano expirado</b> — as opções voltam a aparecer com o aviso da data de expiração e o botão “Ativar mensal · 14.90 KAS”; a partir daí aplica-se novamente 0,30 KAS por publicação.',
        '<b>Na carteira</b> — antes de assinares vês sempre a fee da KaspaCell (0,30 ou 14,90 KAS), a taxa de rede e o troco. O resumo antes de publicar mostra “Rede Kaspa + Fee KaspaCell = Total estimado”.',
        '<b>Retomar publicação</b> — se uma publicação com várias transações falhar depois de a 1.ª ter sido aceite (ex.: assinatura rejeitada a meio), o botão passa a “Retomar publicação”: as transações já aceites são reaproveitadas e a fee não é cobrada outra vez.',
        'O pagamento do mensal é uma transação com 14,90 KAS para a tesouraria e um payload que liga o plano ao teu endereço; o servidor confirma-o na API pública antes de ativar os 30 dias.',
        '<b>Taxa de rede</b> — calculada pela massa da transação (massa × feeRate): cerca de 0,046 KAS por uma célula de 45 KB na taxa mínima e 0,01–0,05 KAS por uma página típica. Cada célula = 1 transação = 1 assinatura na carteira.',
        'As fees da app não são reembolsáveis; não há custódia de fundos nem de chaves e a KaspaCell não é intermediária de pagamentos. A tesouraria é um endereço público de Testnet-10.',
      ]},
      {id: 'funciona', heading: 'Como funciona por dentro', paragraphs: [
        'Cada célula é uma transação Kaspa com um payload no formato <b>KCL1</b> (<code>4b 43 4c 31</code> + tipo + corpo). O link é o txid da página ou do manifesto. A carteira só assina; a app valida que o payload não foi alterado e submete a transação assinada por um nó público wRPC.',
      ], bullets: [
        'Tipo 1 — <b>chunk</b>: índice + dados (até 48 000 B; o criador usa 45 000 B). Tipo 2 — <b>manifesto de ficheiro</b>: JSON com nome, MIME, tamanho, SHA-256 e lista de chunks (txid, SHA-256, tamanho).',
        'Tipo 3 — <b>página</b>: HTML UTF-8 até 48 KB. Tipo 4 — <b>item do Cofre</b>: IV 12 B + ciphertext AES-GCM. Tipo 5 — <b>manifesto do Cofre</b>: JSON com IV, tamanho, SHA-256 e chunks cifrados.',
        'Tipo 6 — <b>álbum público</b>: JSON com título, descrição, paleta, estilo e fotos (cada foto é um manifesto tipo 2). Tipo 7 — <b>álbum partilhado</b>: JSON com KDF PBKDF2-SHA256, iterações, salt e metadados cifrados; as fotos são células tipo 4/5 cifradas com a chave da partilha.',
        '<b>Arquivo e catálogo</b> — os nós normais da Kaspa só guardam histórico recente (~30 h). Para os links continuarem a abrir, o Worker da Cloudflare guarda uma cópia assinada das transações (confirmada contra o txid) e um catálogo por endereço em D1 (<code>cells</code>, <code>txs</code>, <code>subscriptions</code>, <code>payments</code>).',
        '<b>API</b> — <code>/api/health</code>, <code>GET/POST /api/cells</code>, <code>GET /api/archive/&lt;txid&gt;</code>, <code>GET/POST /api/subscription</code>. O registo no catálogo exige a fee na 1.ª transação ou plano mensal ativo (senão responde <code>402 FEE_REQUIRED</code>); a blockchain em si não pede permissão a ninguém.',
        '<b>Sem nós obrigatórios</b> — não precisas de correr um nó Kaspa: a app usa nós públicos wRPC e a API pública <code>api-tn10.kaspa.org</code>. Podes também correr localmente (<code>node server.mjs</code>) ou auto-hospedar o Worker + D1.',
        '<b>Carteiras</b> — KasWare, Kastle e Kaspire em Testnet-10. O pedido de assinatura tem um limite de 90 segundos; se o popup da carteira não responder, a app avisa e pede para fechar, recarregar e tentar de novo.',
      ]},
      {id: 'privacidade', heading: 'Privacidade e dados', paragraphs: [
        'Não há contas, e-mails, cookies de rastreio, analytics nem publicidade. O tema, idioma, células locais, lista local do Cofre, células escondidas e aberturas recentes ficam no <code>localStorage</code> do teu browser. O servidor guarda catálogo (endereço, txid, título, tipo, tamanho, taxa, data), arquivo das transações, dados de subscrição/pagamento (endereço, txid, valor, dias, validade) e, para o Cofre, apenas ciphertext e metadados mínimos. Tudo o que publicas fica público e permanente na blockchain; itens do Cofre e álbuns partilhados ficam cifrados. Terceiros: Cloudflare (site/Worker/D1), nós/API públicos da Kaspa, CoinGecko (cotação KAS/USD e KAS/EUR obtida pelo Worker, sem dados do utilizador), explorador tn10.kaspa.stream (só quando clicas) e GitHub. A política completa está em <a class="link" href="/privacidade" data-link>Privacidade</a>.',
      ]},
      {id: 'seguranca', heading: 'Segurança', paragraphs: [
        'A app nunca pede a seed nem a chave privada; a carteira só assina. Páginas correm em <code>iframe sandbox</code>; o arquivo é confirmado contra o txid e cada ficheiro/álbum tem SHA-256; o Cofre usa AES-256-GCM com chave PBKDF2-SHA256. Riscos conhecidos: esta versão não foi auditada independentemente; se perderes a palavra-passe do Cofre perdes o acesso; uma palavra-passe fraca pode ser atacada offline; conteúdo público é permanente; o arquivo é melhor esforço. Usa uma palavra-passe longa e única e confirma sempre o domínio e os valores na carteira. Detalhes em <a class="link" href="/seguranca" data-link>Segurança</a>.',
      ]},
      {id: 'limites', heading: 'Limites e coisas importantes', paragraphs: [], bullets: [
        '<b>Rede</b> — Testnet-10 apenas; mainnet desativada; tKAS sem valor real.',
        '<b>Página</b> — 48 KB por célula (uma transação). <b>Ficheiro</b> — 5,76 MB (128 células de 45 KB + manifesto). <b>Álbum público</b> — até 16 fotos.',
        '<b>Imagens grandes</b> — uma foto de 2 MB em “Original” pode pedir ~45 assinaturas (uma por célula). Usa Alta/Média/Pequena para reduzir células e assinaturas; a qualidade é ajustável antes de publicar.',
        '<b>Fees</b> — 0,30 KAS por publicação (Criar e Cofre) ou 14,90 KAS por 30 dias; sem plano ativo, cada item do Cofre é uma publicação. Não há reembolsos nem débito automático.',
        '<b>Sem autodestruição</b> — “Remover” só esconde da tua lista; a blockchain não apaga. Para privacidade usa o Cofre; para partilha condicionada, um álbum com palavra-passe (que podes deixar de partilhar).',
        '<b>Cofre</b> — a palavra-passe não é recuperável; precisas da mesma carteira e palavra-passe noutro dispositivo; guarda cópias dos conteúdos importantes.',
        '<b>Arquivo</b> — cópia de conveniência da KaspaCell, sem garantia de retenção permanente; sem ela, células antigas deixam de ser legíveis pelos nós normais.',
        '<b>Carteiras</b> — apenas KasWare, Kastle ou Kaspire em Testnet-10; se um popup não responder em 90 s, fecha, recarrega e tenta novamente.',
        '<b>App web</b> — funciona no browser (desktop e mobile), em PT e EN, sem app nativa nem pagamentos em euros/cartão.',
      ]},
      {id: 'carteiras', heading: 'Carteiras e como ligar', paragraphs: [
        'Instala uma carteira compatível com Kaspa Testnet-10 (KasWare, Kastle ou Kaspire), muda a rede para Testnet-10 e liga-a na app. A carteira devolve o endereço <code>kaspatest:…</code> e assina cada transação; a app valida e envia. Se a carteira mudar de conta ou de rede, a sessão é invalidada e pede para ligar novamente. Podes desligar a qualquer momento no botão da carteira no topo.',
      ]},
    ],
    faq: [
      ['O que é uma célula?', 'É conteúdo guardado no payload de uma transação Kaspa (página, imagem, PDF, ficheiro, álbum ou item cifrado do Cofre). O link é o txid da transação.'],
      ['Preciso de carteira para ver um link?', 'Não. Qualquer pessoa abre <code>/c/&lt;txid&gt;</code> sem carteira e sem conta. A carteira só é necessária para publicar e para abrir o Cofre.'],
      ['Quanto custa publicar?', 'Sem plano mensal: 0,30 KAS de fee da KaspaCell (uma vez, na 1.ª transação) + a taxa de rede Kaspa. Uma página típica fica por volta de 0,01–0,05 KAS de rede + 0,30 KAS de fee.'],
      ['O Cofre paga a mesma coisa?', 'Sim. As regras são iguais no Criar e no Cofre: 0,30 KAS por publicação na 1.ª transação (cada nota, despesa, marcador, ficheiro ou álbum partilhado é uma publicação) ou plano mensal ativo, que cobre tudo.'],
      ['Como funciona o plano mensal?', 'Pagas 14,90 KAS numa transação e ficas 30 dias sem fee da KaspaCell em todas as publicações feitas com aquela carteira. É pré-pago, ligado à carteira e não renova automaticamente. Compensa a partir de ~50 publicações/mês.'],
      ['Posso renovar antes de expirar?', 'Não há renovação antecipada na interface. Enquanto o plano está ativo, o cartão mostra só o estado e a data de expiração; quando expira, as opções voltam com “Ativar mensal · 14.90 KAS”.'],
      ['O que acontece se uma publicação falhar a meio?', 'Se a 1.ª transação (com fee) já foi aceite e uma seguinte falhar, aparece “Retomar publicação”: as transações já aceites são reaproveitadas e a fee não é cobrada outra vez.'],
      ['Posso apagar conteúdo publicado?', 'Não. A blockchain é permanente. “Remover” só esconde da tua lista; o link continua a funcionar. Para conteúdo privado usa o Cofre; para partilha condicionada, um álbum com palavra-passe.'],
      ['Perdi a palavra-passe do Cofre. E agora?', 'Não há recuperação: sem a palavra-passe (e a mesma carteira) o conteúdo cifrado fica inacessível. Guarda a palavra-passe num sítio seguro.'],
      ['Como abro o Cofre noutro dispositivo?', 'Liga a mesma carteira, abre o Cofre e introduz a mesma palavra-passe. Os metadados são decifrados localmente e os itens são lidos da blockchain/arquivo.'],
      ['O que é um álbum partilhado com palavra-passe?', 'Um álbum do Cofre cujas fotos e metadados são cifrados outra vez com uma palavra-passe de partilha independente. O link pede essa palavra-passe; sem ela só há ciphertext. Não há autodestruição: para revogar, deixa de partilhar a palavra-passe ou cria nova partilha.'],
      ['Porque é que uma foto de 2 MB pede tantas assinaturas?', 'Cada célula é uma transação de ~45 KB e cada transação é uma assinatura na carteira; 2 MB em “Original” dá cerca de 45 células. Escolhe Alta (1600 px), Média (1200 px) ou Pequena (900 px) para reduzir para poucas assinaturas.'],
      ['O que é o arquivo da KaspaCell?', 'Uma cópia assinada das transações publicadas pela app, confirmada contra o txid no visualizador. Existe porque os nós normais da Kaspa só guardam histórico recente; sem arquivo, células antigas podem deixar de abrir.'],
      ['Isto é mainnet?', 'Não. A app funciona apenas em Testnet-10; os tKAS não têm valor real e a mainnet está desativada.'],
      ['Posso usar sem depender do site?', 'Sim. O código é aberto (MIT) no GitHub e podes correr localmente com <code>node server.mjs</code> ou auto-hospedar o Worker + D1.'],
    ],
  },
  en: {
    title: 'Everything you need to know.',
    intro: 'KaspaCell Cloud stores pages, albums and files in Kaspa transactions and gives you a private Vault encrypted in your browser. Here is everything: what it does, how it works, what it costs and where the limits are.',
    sections: [
      {id: 'oque', heading: 'What KaspaCell Cloud is', paragraphs: [
        '<b>KaspaCell Cloud</b> is an app by <a class="link" href="https://ramalhodigital.ramalholab.workers.dev/" target="_blank" rel="noopener noreferrer">RamalhoDigital</a> to create and share <b>cells</b> on the Kaspa blockchain. A cell is content stored in the payload of a Kaspa transaction: a page, an image, a PDF, a file, a photo album or an encrypted Vault item.',
        'There are no accounts or content servers: your wallet is your identity and the link is the transaction txid. Opening a link never needs a wallet.',
      ], bullets: [
        '<b>Create</b> — 13 ready page templates, public photo albums, images and PDFs/files, with live preview and step-by-step publishing.',
        '<b>My cells</b> — a library tied to your wallet address (catalog + local copy), with search, filters, copy link, offline copy and remove from list.',
        '<b>Vault</b> — notes, expenses (with receipts, totals and CSV), bookmarks and files with albums, encrypted in your browser with a password; password-protected shared albums.',
        '<b>Explorer</b> — <code>/c/&lt;txid&gt;</code> links and the <code>/abrir</code> page to open and verify any public cell.',
        'Dark/light design, PT/EN, desktop and mobile; open source on GitHub (MIT licence).',
        '<b>Testnet-10 only</b>: no real KAS; mainnet is disabled.',
      ]},
      {id: 'criar', heading: 'Create: pages, albums, images and files', paragraphs: [], bullets: [
        '<b>Page</b> — 13 templates: Contact card (with optional QR and profile photo), Simple page (title, message, optional image and QR), Menu / Shop (interactive list with total), Links, Invite / Event (date, countdown, map, RSVP), QR code, Note / Announcement, Product (price, features and button), Resume, FAQ, Checklist, Recipe and Portfolio. The picker shows the 6 main ones first and “Show all 13 templates”.',
        '<b>No-code styling</b> — 6 colours, 4 looks (Paper, Light, Dark, Vintage paper), 5 fonts (template, sans, classic, round, mono), 4 backgrounds (plain, gradient, dots, lines) applied to the page, the card or both, round/square corners and a custom accent colour. Kept under “More options” to keep the editor clean.',
        '<b>Profile photo</b> — optional on Contact card, Resume and Portfolio; replaces the initials and is resized (~10 KB) to fit in one cell.',
        '<b>Public album</b> — up to 16 photos with captions, title, description, colour and style; photos are resized in your browser and you can choose quality (High 1600 px / 82%, Medium 1200 px / 72%, Small 900 px / 62%). The viewer offers gallery, lightbox and photo download.',
        '<b>Image</b> — JPG, PNG, SVG, WebP; keep the Original or choose High/Medium/Small. Each cell is one transaction and one wallet signature: resizing cuts signatures a lot (e.g. 628 KB: Original 15 cells/16 signatures → High 2 cells/3 signatures).',
        '<b>PDF / File</b> — up to 5.76 MB (128 cells of 45 KB + manifest). Images and PDFs are split automatically; the manifest ties everything with SHA-256.',
        '<b>Page limit</b> — 48 KB per page (one transaction). The preview uses the same isolation as the final link.',
        '<b>Publishing</b> — sign → submit → accepted. The result shows the link, link QR, copy link, open in explorer and download a <code>.kcell.json</code> copy with the signed transactions.',
      ]},
      {id: 'cofre', heading: 'Vault: private and encrypted in your browser', paragraphs: [
        'The Vault is a private area tied to your wallet. Your wallet is the identity and your password is the lock: the key is derived in your browser with <b>PBKDF2-SHA256 (310,000 iterations)</b> and an address-derived salt, and items are encrypted with <b>AES-256-GCM</b> and a random 12-byte IV. The password and key never leave the device. There is no password recovery.',
      ], bullets: [
        '<b>Notes</b> — title and free text.',
        '<b>Expenses</b> — amount, currency, date, place, category and note; totals per currency and CSV export; optional receipt (resized photo, encrypted and linked to the expense).',
        '<b>Bookmarks</b> — link, title and note.',
        '<b>Files</b> — any file up to 5.76 MB, with an optional album label; filter by album.',
        '<b>Share album with a password</b> — photos of a Vault album are re-encrypted with a key derived from a separate sharing password (PBKDF2-SHA256 with a random salt) and published as encrypted cells. The <code>/c/&lt;txid&gt;</code> link only opens with that password. There is no self-destruct: to revoke access, stop sharing the password or create a new share; anyone who already saw the photos may have kept copies.',
        'The catalog stores only address, txid, size and date (empty title and fixed type for Vault items). On another device, with the same wallet and password, the Vault hydrates metadata locally after unlocking.',
        '<b>Same prices as the rest of the app</b>: without an active monthly plan, each Vault item or shared album pays 0.30 KAS on the 1st transaction; with an active monthly plan it pays no KaspaCell fee.',
      ]},
      {id: 'explorador', heading: 'Explorer and “My cells”', paragraphs: [
        'Every published link uses <code>/c/&lt;txid&gt;</code> and opens in the <b>public Explorer</b>, a standalone page without the app sidebar, whose logo goes back to the landing page. Inside the app, the <code>/abrir</code> page (Explorer in the sidebar) is for pasting a link or txid, with examples and recent opens, keeping the app sidebar and menu. When the Explorer is opened from inside the app (for example an example in <code>/abrir</code> or a cell from the library), a ?? Back? button appears to return to the previous page; on a shared link opened directly, the logo leads to the landing page.',
      ], bullets: [
        'The viewer first reads the KaspaCell archive (a signed copy of the transactions) and verifies it against the txid with the official Kaspa WASM; without an archive copy it reads the transaction from the public API.',
        'Pages run in an isolated <code>iframe sandbox</code>; images, PDFs and files are rebuilt and verified with SHA-256; albums verify every photo; Vault cells show “Private Vault cell”; shared albums ask for the password.',
        'Metadata shown: type, size, txid, state (accepted/confirmations), source (archive or chain) and “View on TN10 explorer”.',
        'In “My cells” you see everything published with your address: search, filters (pages, images, albums, files), open, copy link, download copy (rebuilt from the archive, including albums) and remove from list.',
        '“Remove” or hide only takes it off your list: the on-chain content and link keep existing.',
      ]},
      {id: 'precos', heading: 'Pricing and payments', paragraphs: [
        'The same rules apply to the <b>whole app</b> — Create and Vault (notes, expenses, bookmarks, files and shared albums). Amounts are in <b>test tKAS</b> (Testnet-10, no real value). The Kaspa network fee is always separate and goes to miners.',
      ], bullets: [
        '<b>Per publication: 0.30 KAS</b> — KaspaCell fee charged once, on the 1st transaction of the publication, as an extra output in that same transaction to the public treasury address. Later transactions (albums, files, Vault) pay only the network fee. In a 4-transaction publication the fee is 0.30 KAS, not 4 × 0.30.',
        '<b>Monthly plan: 14.90 KAS / 30 days</b> (launch promo) — prepaid, bound to the wallet that paid, with no automatic renewal. Covers every publication made with that wallet, in Create and Vault.',
        'The monthly plan pays off from about <b>50 publications per month</b> (14.90 ÷ 0.30 ≈ 49.7); lighter users pay per publication.',
        '<b>Active plan</b> — the card shows only “Monthly plan active · Active for 30 days · no KaspaCell fee until dd/mm”. No “Per publication/Monthly” options and no renewal button appear; there is no early renewal in the interface.',
        '<b>Expired plan</b> — choices return with the expiry-date note and the “Activate monthly · 14.90 KAS” button; from then on 0.30 KAS per publication applies again.',
        '<b>In your wallet</b> — before signing you always see the KaspaCell fee (0.30 or 14.90 KAS), the network fee and the change. The pre-publish summary shows “Kaspa network + KaspaCell fee = Estimated total”.',
        '<b>Resume publication</b> — if a multi-transaction publication fails after the 1st transaction was accepted (e.g. a signature rejected halfway), the button becomes “Resume publication”: accepted transactions are reused and the fee is not charged again.',
        'The monthly payment is one transaction with 14.90 KAS to the treasury and a payload binding the plan to your address; the server verifies it on the public API before activating the 30 days.',
        '<b>Network fee</b> — based on transaction mass (mass × feeRate): about 0.046 KAS for a 45 KB cell at the minimum rate and 0.01–0.05 KAS for a typical page. Each cell = 1 transaction = 1 wallet signature.',
        'App fees are non-refundable; there is no custody of funds or keys and KaspaCell is not a payment intermediary. The treasury is a public Testnet-10 address.',
      ]},
      {id: 'funciona', heading: 'How it works under the hood', paragraphs: [
        'Each cell is a Kaspa transaction with a payload in the <b>KCL1</b> format (<code>4b 43 4c 31</code> + type + body). The link is the page or manifest txid. The wallet only signs; the app verifies that the payload was not changed and submits the signed transaction through a public wRPC node.',
      ], bullets: [
        'Type 1 — <b>chunk</b>: index + data (up to 48,000 B; the creator uses 45,000 B). Type 2 — <b>file manifest</b>: JSON with name, MIME, size, SHA-256 and chunk list (txid, SHA-256, size).',
        'Type 3 — <b>page</b>: HTML UTF-8 up to 48 KB. Type 4 — <b>Vault item</b>: 12-byte IV + AES-GCM ciphertext. Type 5 — <b>Vault manifest</b>: JSON with IV, size, SHA-256 and encrypted chunks.',
        'Type 6 — <b>public album</b>: JSON with title, description, palette, look and photos (each photo is a type 2 manifest). Type 7 — <b>shared album</b>: JSON with PBKDF2-SHA256 KDF, iterations, salt and encrypted metadata; photos are type 4/5 cells encrypted with the share key.',
        '<b>Archive and catalog</b> — regular Kaspa nodes keep only recent history (~30 h). So links keep opening, the Cloudflare Worker keeps a signed copy of the transactions (verified against the txid) and a catalog by address in D1 (<code>cells</code>, <code>txs</code>, <code>subscriptions</code>, <code>payments</code>).',
        '<b>API</b> — <code>/api/health</code>, <code>GET/POST /api/cells</code>, <code>GET /api/archive/&lt;txid&gt;</code>, <code>GET/POST /api/subscription</code>. Catalog registration requires the fee in the 1st transaction or an active monthly plan (otherwise it replies <code>402 FEE_REQUIRED</code>); the blockchain itself needs nobody’s permission.',
        '<b>No mandatory nodes</b> — you do not need to run a Kaspa node: the app uses public wRPC nodes and the public API <code>api-tn10.kaspa.org</code>. You can also run it locally (<code>node server.mjs</code>) or self-host the Worker + D1.',
        '<b>Wallets</b> — KasWare, Kastle and Kaspire on Testnet-10. Signature requests have a 90-second limit; if the wallet popup does not answer, the app warns you to close it, reload the page and try again.',
      ]},
      {id: 'privacidade', heading: 'Privacy and data', paragraphs: [
        'There are no accounts, emails, tracking cookies, analytics or advertising. Theme, language, local cells, local Vault list, hidden cells and recent opens stay in your browser’s <code>localStorage</code>. The server stores the catalog (address, txid, title, type, size, fee, date), transaction archive, subscription/payment data (address, txid, amount, days, expiry) and, for the Vault, ciphertext and minimal metadata only. Everything you publish stays public and permanent on the blockchain; Vault items and shared albums stay encrypted. Third parties: Cloudflare (site/Worker/D1), public Kaspa nodes/API, CoinGecko (KAS/USD and KAS/EUR quote fetched by the Worker, no user data), tn10.kaspa.stream explorer (only when you click) and GitHub. The full policy is in <a class="link" href="/privacidade" data-link>Privacy</a>.',
      ]},
      {id: 'seguranca', heading: 'Security', paragraphs: [
        'The app never asks for your seed or private key; the wallet only signs. Pages run in a sandboxed <code>iframe</code>; the archive is verified against the txid and every file/album has SHA-256; the Vault uses AES-256-GCM with a PBKDF2-SHA256 key. Known risks: this version has not been independently audited; losing the Vault password means losing access; a weak password can be attacked offline; public content is permanent; the archive is best effort. Use a long, unique password and always check the domain and amounts in your wallet. Details in <a class="link" href="/seguranca" data-link>Security</a>.',
      ]},
      {id: 'limites', heading: 'Limits and important notes', paragraphs: [], bullets: [
        '<b>Network</b> — Testnet-10 only; mainnet disabled; tKAS has no real value.',
        '<b>Page</b> — 48 KB per cell (one transaction). <b>File</b> — 5.76 MB (128 cells of 45 KB + manifest). <b>Public album</b> — up to 16 photos.',
        '<b>Large images</b> — a 2 MB photo in “Original” may ask for ~45 signatures (one per cell). Use High/Medium/Small to cut cells and signatures; quality is adjustable before publishing.',
        '<b>Fees</b> — 0.30 KAS per publication (Create and Vault) or 14.90 KAS for 30 days; without an active plan, each Vault item is a publication. No refunds and no direct debit.',
        '<b>No self-destruct</b> — “Remove” only hides it from your list; the blockchain cannot erase. For privacy use the Vault; for conditional sharing use a password-protected album (which you can stop sharing).',
        '<b>Vault</b> — the password cannot be recovered; you need the same wallet and password on another device; keep copies of important content.',
        '<b>Archive</b> — a KaspaCell convenience copy, with no permanent retention guarantee; without it old cells stop being readable by regular nodes.',
        '<b>Wallets</b> — only KasWare, Kastle or Kaspire on Testnet-10; if a popup does not answer within 90 s, close it, reload and try again.',
        '<b>Web app</b> — runs in the browser (desktop and mobile), in PT and EN, with no native app and no euro/card payments.',
      ]},
      {id: 'carteiras', heading: 'Wallets and how to connect', paragraphs: [
        'Install a Kaspa Testnet-10 wallet (KasWare, Kastle or Kaspire), switch it to Testnet-10 and connect it in the app. The wallet returns a <code>kaspatest:…</code> address and signs each transaction; the app verifies and submits it. If the wallet changes account or network, the session is invalidated and asks you to connect again. You can disconnect at any time from the wallet button at the top.',
      ]},
    ],
    faq: [
      ['What is a cell?', 'It is content stored in the payload of a Kaspa transaction (page, image, PDF, file, album or encrypted Vault item). The link is the transaction txid.'],
      ['Do I need a wallet to open a link?', 'No. Anyone can open <code>/c/&lt;txid&gt;</code> without a wallet or account. A wallet is only needed to publish and to open the Vault.'],
      ['How much does publishing cost?', 'Without a monthly plan: a 0.30 KAS KaspaCell fee (once, on the 1st transaction) + the Kaspa network fee. A typical page costs around 0.01–0.05 KAS of network fee + 0.30 KAS of app fee.'],
      ['Does the Vault cost the same?', 'Yes. The rules are the same in Create and Vault: 0.30 KAS per publication on the 1st transaction (each note, expense, bookmark, file or shared album is a publication) or an active monthly plan, which covers everything.'],
      ['How does the monthly plan work?', 'You pay 14.90 KAS in one transaction and get 30 days without the KaspaCell fee on every publication made with that wallet. It is prepaid, bound to the wallet and does not renew automatically. It pays off from ~50 publications/month.'],
      ['Can I renew before it expires?', 'There is no early renewal in the interface. While the plan is active, the card only shows the status and expiry date; when it expires, the choices return with “Activate monthly · 14.90 KAS”.'],
      ['What happens if a publication fails halfway?', 'If the 1st transaction (with the fee) was already accepted and a later one fails, “Resume publication” appears: already accepted transactions are reused and the fee is not charged again.'],
      ['Can I delete published content?', 'No. The blockchain is permanent. “Remove” only hides it from your list; the link keeps working. For private content use the Vault; for conditional sharing use a password-protected album.'],
      ['I lost my Vault password. Now what?', 'There is no recovery: without the password (and the same wallet) the encrypted content stays inaccessible. Keep the password somewhere safe.'],
      ['How do I open the Vault on another device?', 'Connect the same wallet, open the Vault and enter the same password. Metadata is decrypted locally and items are read from the blockchain/archive.'],
      ['What is a password-protected shared album?', 'A Vault album whose photos and metadata are re-encrypted with a separate sharing password. The link asks for that password; without it there is only ciphertext. There is no self-destruct: to revoke, stop sharing the password or create a new share.'],
      ['Why does a 2 MB photo ask for so many signatures?', 'Each cell is a ~45 KB transaction and each transaction is one wallet signature; 2 MB in “Original” is about 45 cells. Choose High (1600 px), Medium (1200 px) or Small (900 px) to drop to a few signatures.'],
      ['What is the KaspaCell archive?', 'A signed copy of transactions published through the app, verified against the txid in the viewer. It exists because regular Kaspa nodes keep only recent history; without an archive, old cells may stop opening.'],
      ['Is this mainnet?', 'No. The app runs only on Testnet-10; tKAS has no real value and mainnet is disabled.'],
      ['Can I use it without depending on the site?', 'Yes. The code is open source (MIT) on GitHub and you can run it locally with <code>node server.mjs</code> or self-host the Worker + D1.'],
    ],
  },
};

function renderGuide(language) {
  const doc = GUIDE[language === 'en' ? 'en' : 'pt'];
  const updated = language === 'en' ? UPDATED_EN : UPDATED_PT;
  const labels = language === 'en'
    ? {faq: 'Frequently asked questions', cta: 'Create a cell', vault: 'Open the Vault', privacy: 'Privacy', security: 'Security', terms: 'Terms'}
    : {faq: 'Perguntas frequentes', cta: 'Criar uma célula', vault: 'Abrir o Cofre', privacy: 'Privacidade', security: 'Segurança', terms: 'Termos'};
  const toc = doc.sections.map((section) => `<button type="button" class="legal-chip" data-guide-jump="${section.id}">${section.heading}</button>`).join('');
  const sections = doc.sections.map((section) => `<section class="surface legal-section" id="guide-${section.id}"><h2>${section.heading}</h2>${(section.paragraphs || []).map((paragraph) => `<p>${paragraph}</p>`).join('')}${section.bullets ? `<ul class="guide-list">${section.bullets.map((item) => `<li><span>${item}</span></li>`).join('')}</ul>` : ''}</section>`).join('');
  const faq = doc.faq.map(([q, a], index) => `<details${index === 0 ? ' open' : ''}><summary>${q}</summary><p>${a}</p></details>`).join('');
  return `<div class="cells-page">
    <div class="page-intro compact"><div><span class="eyebrow">KASPA CELLCLOUD / ${language === 'en' ? 'HOW IT WORKS' : 'COMO FUNCIONA'}</span><h1>${doc.title}</h1><p>${doc.intro}</p></div></div>
    <div class="legal-toc" aria-label="${language === 'en' ? 'Sections' : 'Secções'}">${toc}</div>
    <div class="legal-body">${sections}</div>
    <section class="guide-faq" aria-labelledby="guide-faq-title">
      <h2 id="guide-faq-title">${labels.faq}</h2>
      <div class="faq-list">${faq}</div>
    </section>
    <div class="surface legal-foot">
      <p class="tiny">${updated} · KaspaCell Cloud · Testnet-10 · by RamalhoDigital</p>
      <div class="btn-row">
        <a class="primary small-btn" href="/criar" data-link>${icon('icon-plus')} ${labels.cta}</a>
        <a class="secondary small-btn" href="/cofre" data-link>${icon('vault-icon')} ${labels.vault}</a>
        <a class="secondary small-btn" href="/privacidade" data-link>${labels.privacy}</a>
        <a class="secondary small-btn" href="/seguranca" data-link>${labels.security}</a>
        <a class="secondary small-btn" href="/termos" data-link>${labels.terms}</a>
      </div>
    </div>
  </div>`;
}

export function mountGuide(root) {
  const language = getLanguage() === 'en' ? 'en' : 'pt';
  root.innerHTML = renderGuide(language);
  root.onclick = (event) => {
    const jump = event.target.closest('[data-guide-jump]');
    if (!jump) return;
    const target = root.querySelector('#guide-' + jump.dataset.guideJump);
    target?.scrollIntoView({behavior: 'smooth', block: 'start'});
  };
  root.oninput = null; root.onchange = null; root.onsubmit = null;
}
