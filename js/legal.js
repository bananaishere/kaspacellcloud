// Complete in-app privacy, security and terms documents (PT/EN), updated 28 December 2026.
import {getLanguage} from './i18n.js';
import {esc} from './ui.js';

const UPDATED_PT = 'Última atualização: 28 de dezembro de 2026';
const UPDATED_EN = 'Last updated: 28 December 2026';

export const LEGAL = {
  privacy: {
    pt: {
      eyebrow: 'PRIVACIDADE', title: 'Política de privacidade', updated: UPDATED_PT,
      intro: 'O KaspaCell Cloud é uma app de células na Kaspa (piloto em Testnet-10) criada pela RamalhoDigital. Não há contas, e-mails, palavras-passe de conta, cookies de rastreio, analytics nem publicidade. Esta página explica tudo o que é guardado, onde, porquê e durante quanto tempo.',
      sections: [
        {heading: 'O que nunca pedimos', paragraphs: [], bullets: [
          'A <b>seed</b> ou <b>chave privada</b> da tua carteira. A carteira só assina as transações; a app nunca vê nem guarda essas chaves.',
          'A <b>palavra-passe do Cofre</b> nem as <b>palavras-passe de partilha</b>. São usadas apenas no teu browser para derivar chaves e nunca são enviadas nem guardadas.',
          'Nome, e-mail, telefone ou qualquer dado de pagamento (cartão, IBAN). Não há registo nem login.',
        ]},
        {heading: 'Dados no teu browser', paragraphs: [
          'Guardamos no <code>localStorage</code> do teu dispositivo: tema (<code>kaspacell-theme</code>), idioma (<code>kaspacell-language</code>), células publicadas neste browser (<code>kaspacell-local-cells-v1</code>), lista local de itens do Cofre (<code>kaspacell-vault-local-v1</code>), células que escondeste da lista (<code>kaspacell-hidden-cells-v1</code>) e aberturas recentes (<code>kaspacell-recent-open-v1</code>). Os metadados do Cofre (títulos, notas, despesas, marcadores, nomes de ficheiros) são decifrados apenas em memória durante a sessão desbloqueada.',
          'Estes dados não saem do dispositivo e podes apagá-los nas definições do browser ou com o botão de bloquear/limpar. O Cofre volta a ser pedido sempre que a página é recarregada.',
        ]},
        {heading: 'Dados no servidor (Cloudflare Worker + D1)', paragraphs: [
          'Para “As minhas células” e o Cofre funcionarem noutro dispositivo e para os links antigos continuarem a abrir, a app usa um Worker da Cloudflare e uma base de dados D1 com quatro tabelas (<code>cells</code>, <code>txs</code>, <code>subscriptions</code>, <code>payments</code>). Guardamos:',
        ], bullets: [
          'Catálogo: <b>endereço Kaspa público</b>, txid, tipo (página, ficheiro, álbum, álbum partilhado ou cofre), título (vazio para itens do Cofre), tipo de ficheiro (fixo para o Cofre), tamanho, número de células, taxa total paga e data.',
          'Arquivo: cópia assinada das transações publicadas pela app, tal como estão na blockchain, para o visualizador confirmar contra o txid.',
          'Subscrições e pagamentos: endereço público, txid do pagamento, valor, tipo (por publicação ou plano mensal), dias, data e validade do plano. Servem apenas para validar a fee da KaspaCell e ativar o plano mensal; não guardamos dados de cartão nem chaves.',
          'Itens do Cofre: apenas ciphertext e metadados mínimos (txid, tamanho, data). Títulos, notas, despesas, recibos, marcadores, nomes e fotos ficam cifrados no teu browser antes de serem enviados; não conseguimos lê-los.',
          'A app não cria perfis, não guarda endereços IP nem user-agents na sua base de dados e não cruza dados com redes de publicidade.',
        ]},
        {heading: 'Blockchain Kaspa', paragraphs: [
          'Tudo o que publicas fica registado publicamente e de forma permanente na Testnet-10. Páginas, álbuns públicos, imagens, PDFs, ficheiros e transações são legíveis por qualquer pessoa. Itens do Cofre e álbuns partilhados também ficam na blockchain, mas cifrados; a existência, o txid, o tamanho, as datas e os valores das taxas/outputs são visíveis. Os pagamentos da fee da KaspaCell e do plano mensal são transações públicas para o endereço de tesouraria da KaspaCell. <b>Não é possível apagar dados da blockchain.</b> Não publiques dados pessoais de terceiros nem segredos.',
        ]},
        {heading: 'Terceiros', paragraphs: [
          'Usamos apenas os serviços mínimos:',
        ], bullets: [
          '<b>Cloudflare</b> — alojamento do site, Worker e base de dados D1. A Cloudflare processa dados técnicos (IP, user-agent, URL, hora) nos termos dela e nas políticas de segurança da plataforma.',
          '<b>Rede Kaspa</b> — nós públicos wRPC (<code>vector-10.kaspa.green</code>, <code>photon-10.kaspa.red</code>, <code>electron-10.kaspa.blue</code>) recebem transações assinadas e pedidos de saldo/UTXOs; a API pública <code>api-tn10.kaspa.org</code> recebe pedidos de leitura, confirmação e verificação de pagamentos.',
          '<b>CoinGecko</b> — o Worker da KaspaCell obtém a cotação pública do KAS em USD e EUR em <code>api.coingecko.com</code> (com cache de 5 minutos) e entrega-a à app; o teu browser não contacta a CoinGecko e nenhum dado teu é enviado, apenas a cotação pública.',
          '<b>Explorador tn10.kaspa.stream</b> — só é contactado quando clicas em “Ver no explorador TN10”; não é carregado automaticamente.',
          '<b>GitHub</b> — aloja o código-fonte e as issues; só é contactado quando abres um link ou um pedido.',
          '<b>RamalhoDigital</b> — autor do projeto (<a href="https://ramalhodigital.ramalholab.workers.dev/" target="_blank" rel="noopener noreferrer">ramalhodigital.ramalholab.workers.dev</a>); o link no rodapé é apenas uma ligação externa.',
        ]},
        {heading: 'Os teus direitos e opções', paragraphs: [
          'Podes abrir qualquer link sem ligar carteira e sem criar conta. Podes usar a app sem ligar carteira (apenas não consegues publicar nem abrir o teu Cofre). Podes esconder células da tua lista (não as apaga da blockchain), descarregar cópias e usar a app em modo local/self-hosted.',
          'Como não há contas, não conseguimos identificar-te além do teu endereço público. Para pedir correção de metadados do catálogo ou fazer uma pergunta sobre privacidade, abre um pedido no GitHub. A blockchain não pode ser alterada nem apagada.',
        ]},
        {heading: 'Conservação, alterações e contacto', paragraphs: [
          'O catálogo, o arquivo e os registos de subscrição são conservados enquanto o serviço estiver disponível, para que os links e o plano mensal continuem a funcionar. Se esta política mudar, atualizamos esta página e a data. O KaspaCell Cloud está em Testnet-10; não guardes dados sensíveis nem segredos críticos no Cofre nesta fase. Para conteúdo privado usa o Cofre com uma palavra-passe longa e única.',
        ]},
      ],
    },
    en: {
      eyebrow: 'PRIVACY', title: 'Privacy policy', updated: UPDATED_EN,
      intro: 'KaspaCell Cloud is a cells-on-Kaspa app (Testnet-10 pilot) built by RamalhoDigital. There are no accounts, emails, account passwords, tracking cookies, analytics or advertising. This page explains everything that is stored, where, why and for how long.',
      sections: [
        {heading: 'What we never ask for', paragraphs: [], bullets: [
          'Your wallet <b>seed</b> or <b>private key</b>. The wallet only signs transactions; the app never sees or stores those keys.',
          'Your <b>Vault password</b> or <b>sharing passwords</b>. They are used only in your browser to derive keys and are never sent or stored.',
          'Name, email, phone number or any payment details (card, IBAN). There is no sign-up or login.',
        ]},
        {heading: 'Data in your browser', paragraphs: [
          'We keep in your device’s <code>localStorage</code>: theme (<code>kaspacell-theme</code>), language (<code>kaspacell-language</code>), cells published from this browser (<code>kaspacell-local-cells-v1</code>), the local Vault list (<code>kaspacell-vault-local-v1</code>), cells you hid from your list (<code>kaspacell-hidden-cells-v1</code>) and recent opens (<code>kaspacell-recent-open-v1</code>). Vault metadata (titles, notes, expenses, bookmarks, file names) is decrypted only in memory during the unlocked session.',
          'This data does not leave the device and you can clear it in your browser settings or by locking/clearing the app. The Vault password is asked again whenever the page is reloaded.',
        ]},
        {heading: 'Data on the server (Cloudflare Worker + D1)', paragraphs: [
          'So that “My cells” and the Vault work on another device, and old links keep opening, the app uses a Cloudflare Worker and a D1 database with four tables (<code>cells</code>, <code>txs</code>, <code>subscriptions</code>, <code>payments</code>). We store:',
        ], bullets: [
          'Catalog: <b>public Kaspa address</b>, txid, type (page, file, album, shared album or vault), title (empty for Vault items), file type (fixed for the Vault), size, number of cells, total fee paid and date.',
          'Archive: a signed copy of the transactions published through the app, exactly as they are on-chain, so the viewer can verify them against the txid.',
          'Subscriptions and payments: public address, payment txid, amount, type (per publication or monthly plan), days, date and plan expiry. Used only to validate the KaspaCell fee and activate the monthly plan; we store no card details or keys.',
          'Vault items: ciphertext only plus minimal metadata (txid, size, date). Titles, notes, expenses, receipts, bookmarks, names and photos are encrypted in your browser before being sent; we cannot read them.',
          'The app creates no profiles, stores no IP addresses or user-agents in its own database and does not combine data with advertising networks.',
        ]},
        {heading: 'Kaspa blockchain', paragraphs: [
          'Anything you publish is recorded publicly and permanently on Testnet-10. Pages, public albums, images, PDFs, files and transactions can be read by anyone. Vault items and shared albums are on-chain too, but encrypted; their existence, txid, size, dates and fee/output values are visible. KaspaCell fee payments and monthly plan payments are public transactions to the KaspaCell treasury address. <b>On-chain data cannot be deleted.</b> Do not publish third parties’ personal data or secrets.',
        ]},
        {heading: 'Third parties', paragraphs: ['We use only the minimum services:'], bullets: [
          '<b>Cloudflare</b> — hosts the site, Worker and D1 database. Cloudflare processes technical data (IP, user-agent, URL, time) under its own terms and platform security policies.',
          '<b>Kaspa network</b> — public wRPC nodes (<code>vector-10.kaspa.green</code>, <code>photon-10.kaspa.red</code>, <code>electron-10.kaspa.blue</code>) receive signed transactions and balance/UTXO requests; the public API <code>api-tn10.kaspa.org</code> receives read, confirmation and payment verification requests.',
          '<b>CoinGecko</b> — the KaspaCell Worker fetches the public KAS/USD and KAS/EUR quote from <code>api.coingecko.com</code> (cached for 5 minutes) and serves it to the app; your browser never contacts CoinGecko and none of your data is sent, only the public quote.',
          '<b>tn10.kaspa.stream explorer</b> — only contacted when you click “View on TN10 explorer”; it is never loaded automatically.',
          '<b>GitHub</b> — hosts the source code and issues; only contacted when you open a link or an issue.',
          '<b>RamalhoDigital</b> — project author (<a href="https://ramalhodigital.ramalholab.workers.dev/" target="_blank" rel="noopener noreferrer">ramalhodigital.ramalholab.workers.dev</a>); the footer link is just an external link.',
        ]},
        {heading: 'Your choices and rights', paragraphs: [
          'You can open any link without connecting a wallet or creating an account. You can use the app without a wallet (you just cannot publish or open your Vault). You can hide cells from your list (this does not delete them from the blockchain), download copies and run the app locally/self-hosted.',
          'Because there are no accounts, we cannot identify you beyond your public address. To request a catalog metadata correction or ask a privacy question, open an issue on GitHub. The blockchain cannot be changed or erased.',
        ]},
        {heading: 'Retention, changes and contact', paragraphs: [
          'The catalog, archive and subscription records are kept while the service is available, so links and the monthly plan keep working. If this policy changes we update this page and its date. KaspaCell Cloud is on Testnet-10; do not store sensitive data or critical secrets in the Vault at this stage. For private content use the Vault with a long, unique password.',
        ]},
      ],
    },
  },

  security: {
    pt: {
      eyebrow: 'SEGURANÇA', title: 'Segurança', updated: UPDATED_PT,
      intro: 'Como protegemos o teu conteúdo e os teus dados, o que é verificado, como funcionam as carteiras e os pagamentos e o que ainda não está garantido. Uma app em Testnet-10, sem auditoria independente.',
      sections: [
        {heading: 'Cifragem do Cofre', paragraphs: [
          'Os itens do Cofre são cifrados <b>no teu browser</b> antes de sair do dispositivo: <b>AES-256-GCM</b>, IV aleatório de 12 bytes por item, chave derivada da tua palavra-passe com <b>PBKDF2-SHA256 (310 000 iterações)</b> e salt derivado do endereço da carteira. O nome, o tipo, o texto, a despesa, o recibo e as fotos vão todos dentro do ciphertext.',
          'O catálogo guarda apenas endereço, txid, tipo fixo, tamanho e data. A chave e a palavra-passe nunca saem do dispositivo. Nem nós nem quem opere um arquivo/mirror consegue ler itens do Cofre. Não há recuperação de palavra-passe: se a perderes, o conteúdo fica inacessível.',
        ]},
        {heading: 'Álbuns partilhados com palavra-passe', paragraphs: [
          'Ao partilhar um álbum do Cofre, as fotos são decifradas localmente e cifradas outra vez com uma chave derivada de uma <b>palavra-passe de partilha</b> independente (PBKDF2-SHA256, 310 000 iterações, salt aleatório de 16 bytes) e publicadas como células cifradas. O título, a descrição e as fotos ficam dentro do ciphertext; o link <code>/c/&lt;txid&gt;</code> só abre com essa palavra-passe.',
          'Não há autodestruição: para retirar acesso, deixa de partilhar a palavra-passe (ou cria uma nova partilha). Quem já viu as fotos pode ter guardado cópias, e o ciphertext fica na blockchain.',
        ]},
        {heading: 'Verificação de integridade', paragraphs: [
          'O explorador verifica tudo antes de mostrar: cada payload lido do arquivo é confirmado contra o txid original com o WASM oficial da Kaspa; ficheiros, álbuns e partilhas têm SHA-256 por célula e do conteúdo completo. Uma cópia de arquivo alterada deixa de bater certo com o txid e é rejeitada. Células sem cópia de arquivo dependem da API pública (dados recentes) ou de um nó de arquivo da Kaspa.',
        ]},
        {heading: 'Carteira e transações', paragraphs: [
          'A app nunca pede a seed nem a chave privada. A carteira (KasWare, Kastle ou Kaspire, em Testnet-10) só assina; a app confirma que o payload não foi alterado, que as entradas assinadas correspondem ao plano e submete a transação assinada por um nó público wRPC. A KaspaCell não guarda fundos nem chaves e não é intermediária de pagamentos.',
          'Se uma carteira abrir o popup e não responder, o pedido termina ao fim de <b>90 segundos</b> com uma mensagem clara; enquanto um pedido estiver pendente, não é iniciado outro na mesma carteira. A carteira mostra sempre a fee da KaspaCell e a taxa de rede antes de assinares.',
        ]},
        {heading: 'Preços e pagamentos', paragraphs: [
          'As regras são iguais em toda a app (Criar e Cofre): <b>0,30 KAS por publicação</b>, cobrada uma única vez na 1.ª transação como output extra para o endereço público da tesouraria (as transações seguintes pagam apenas a rede); ou <b>plano mensal de 14,90 KAS por 30 dias</b>, pré-pago, ligado à carteira que pagou, sem renovação automática. O mensal cobre todas as publicações feitas com essa carteira, incluindo itens do Cofre e álbuns partilhados. Enquanto está ativo, o cartão mostra só o estado e a data de expiração; depois de expirar, as opções voltam a aparecer. Se uma publicação com várias transações falhar depois de a 1.ª ter sido aceite, “Retomar publicação” reaproveita as transações já aceites sem cobrar a fee outra vez.',
        ]},
        {heading: 'Isolamento de conteúdo', paragraphs: [
          'Páginas criadas por utilizadores correm dentro de um <code>iframe sandbox</code> sem acesso à origem da app, à carteira ou aos dados do Cofre. A pré-visualização no editor usa o mesmo isolamento. O código das páginas nunca corre no contexto da aplicação; a app em si é estática (HTML/CSS/JS) com um Worker leve para catálogo/arquivo/subscrições.',
        ]},
        {heading: 'Limitações e riscos conhecidos', paragraphs: [], bullets: [
          'Esta versão <b>não foi auditada</b> independentemente. Não guardes segredos críticos nem dados muito sensíveis.',
          '<b>Cofre:</b> se perderes a palavra-passe, perdes o acesso — não há recuperação. Uma palavra-passe fraca pode ser atacada offline a partir do ciphertext; usa uma frase longa e única.',
          '<b>Testnet-10 apenas:</b> sem valor real. A mainnet continua desativada.',
          '<b>Arquivo:</b> os links antigos dependem de uma cópia de arquivo (a nossa ou outra). Não há garantia de retenção permanente.',
          '<b>Conteúdo público é permanente:</b> tudo o que publicares como página, álbum público ou ficheiro fica legível na blockchain e não pode ser apagado.',
          '<b>Fees:</b> as fees da app e do plano mensal não são reembolsáveis; os pagamentos e os planos são registados por endereço público, sem contas.',
          'Dependências mínimas: WASM oficial da Kaspa (vendorizado), <code>qrcode-generator</code> (MIT, vendorizado), Cloudflare Workers + D1, e a API/nós públicos da Kaspa.',
        ]},
        {heading: 'Boas práticas', paragraphs: [], bullets: [
          'Confirma sempre o domínio <code>kaspacell.cloud</code> antes de ligar a carteira.',
          'Na carteira, confirma o valor da fee da KaspaCell, a taxa de rede e o destinatário antes de assinar.',
          'Guarda cópias dos conteúdos importantes (botão “Descarregar cópia” e exportação CSV das despesas) e usa uma palavra-passe longa e única no Cofre.',
        ]},
        {heading: 'Reportar vulnerabilidades', paragraphs: [
          'Se encontrares uma falha, abre um security advisory privado no repositório GitHub (github.com/bananaishere/kaspacellcloud) em vez de a publicares. Não há programa de recompensas nesta fase.',
        ]},
      ],
    },
    en: {
      eyebrow: 'SECURITY', title: 'Security', updated: UPDATED_EN,
      intro: 'How we protect your content and data, what is verified, how wallets and payments work, and what is not guaranteed yet. A Testnet-10 app without an independent audit.',
      sections: [
        {heading: 'Vault encryption', paragraphs: [
          'Vault items are encrypted <b>in your browser</b> before leaving the device: <b>AES-256-GCM</b>, a random 12-byte IV per item, a key derived from your password with <b>PBKDF2-SHA256 (310,000 iterations)</b> and an address-derived salt. Name, type, text, expense, receipt and photos are all inside the ciphertext.',
          'The catalog stores only address, txid, fixed type, size and date. The key and password never leave the device. Neither we nor anyone running an archive/mirror can read Vault items. There is no password recovery: if you lose it, the content stays inaccessible.',
        ]},
        {heading: 'Password-protected shared albums', paragraphs: [
          'When you share a Vault album, the photos are decrypted locally and re-encrypted with a key derived from a separate <b>sharing password</b> (PBKDF2-SHA256, 310,000 iterations, random 16-byte salt) and published as encrypted cells. Title, description and photos stay inside the ciphertext; the <code>/c/&lt;txid&gt;</code> link only opens with that password.',
          'There is no self-destruct: to revoke access, stop sharing the password (or create a new share). Anyone who already saw the photos may have kept copies, and the ciphertext stays on the blockchain.',
        ]},
        {heading: 'Integrity checks', paragraphs: [
          'The explorer checks everything before rendering: every payload read from the archive is verified against the original txid with the official Kaspa WASM; files, albums and shares carry per-cell and whole-content SHA-256. A tampered archive copy no longer matches the txid and is rejected. Cells without an archive copy depend on the public API (recent data) or a Kaspa archive node.',
        ]},
        {heading: 'Wallet and transactions', paragraphs: [
          'The app never asks for your seed or private key. Your wallet (KasWare, Kastle or Kaspire on Testnet-10) only signs; the app verifies that the payload was not changed and that the signed inputs match the plan, then submits the signed transaction through a public wRPC node. KaspaCell holds no funds or keys and is not a payment intermediary.',
          'If a wallet opens its popup and never answers, the request ends after <b>90 seconds</b> with a clear message; while a request is pending, no other request is started on the same wallet. The wallet always shows the KaspaCell fee and the network fee before you sign.',
        ]},
        {heading: 'Pricing and payments', paragraphs: [
          'The rules are the same across the app (Create and Vault): <b>0.30 KAS per publication</b>, charged once on the 1st transaction as an extra output to the public treasury address (later transactions pay only the network); or a <b>monthly plan of 14.90 KAS for 30 days</b>, prepaid, bound to the wallet that paid, with no automatic renewal. The monthly plan covers every publication made with that wallet, including Vault items and shared albums. While active, the card shows only the status and expiry date; after it expires the choices return. If a multi-transaction publication fails after the 1st transaction was accepted, “Resume publication” reuses the accepted transactions without charging the fee again.',
        ]},
        {heading: 'Content isolation', paragraphs: [
          'User-created pages run inside a sandboxed <code>iframe</code> without access to the app origin, the wallet or Vault data. The editor preview uses the same isolation. Page code never runs in the application context; the app itself is static (HTML/CSS/JS) with a light Worker for catalog/archive/subscriptions.',
        ]},
        {heading: 'Known limitations and risks', paragraphs: [], bullets: [
          'This version has <b>not been independently audited</b>. Do not store critical secrets or highly sensitive data.',
          '<b>Vault:</b> if you lose the password, access is lost — there is no recovery. A weak password can be attacked offline from the ciphertext; use a long, unique passphrase.',
          '<b>Testnet-10 only:</b> no real value. Mainnet remains disabled.',
          '<b>Archive:</b> old links depend on an archive copy (ours or someone else’s). There is no permanent retention guarantee.',
          '<b>Public content is permanent:</b> anything published as a page, public album or file stays readable on the blockchain and cannot be erased.',
          '<b>Fees:</b> app fees and monthly plan payments are non-refundable; payments and plans are recorded by public address, with no accounts.',
          'Minimal dependencies: official Kaspa WASM (vendored), <code>qrcode-generator</code> (MIT, vendored), Cloudflare Workers + D1, and the public Kaspa API/nodes.',
        ]},
        {heading: 'Good practices', paragraphs: [], bullets: [
          'Always check the domain <code>kaspacell.cloud</code> before connecting your wallet.',
          'In your wallet, check the KaspaCell fee, the network fee and the recipient before signing.',
          'Keep copies of important content (“Download copy” and Vault CSV export) and use a long, unique Vault password.',
        ]},
        {heading: 'Reporting vulnerabilities', paragraphs: [
          'If you find a flaw, open a private security advisory on the GitHub repository (github.com/bananaishere/kaspacellcloud) instead of publishing it. There is no bug bounty at this stage.',
        ]},
      ],
    },
  },

  terms: {
    pt: {
      eyebrow: 'TERMOS', title: 'Termos de utilização e responsabilidade', updated: UPDATED_PT,
      intro: 'Ao usar o KaspaCell Cloud concordas com estes termos. É um projeto da RamalhoDigital em Testnet-10, fornecido tal como está e sem garantias de disponibilidade ou permanência.',
      sections: [
        {heading: 'O serviço', paragraphs: [
          'O KaspaCell Cloud permite criar e publicar células na Kaspa Testnet-10: páginas com 13 modelos prontos (cartão, página simples, menu, ligações, convite, QR, nota, produto, currículo, FAQ, lista, receita e portfólio), álbuns públicos de fotos, imagens e PDFs/ficheiros; manter uma biblioteca associada ao teu endereço (“As minhas células”); usar um Cofre privado cifrado no browser (notas, despesas com recibos, marcadores, ficheiros com álbuns) e partilhar álbuns com palavra-passe; e abrir links no Explorador com verificação de integridade. O serviço pode mudar, ser suspenso ou descontinuado sem aviso prévio; não há garantia de disponibilidade.',
        ]},
        {heading: 'Carteira e responsabilidades tuas', paragraphs: [
          'Não há contas: a tua carteira (KasWare, Kastle ou Kaspire em Testnet-10) é a tua identidade. És o único responsável pela tua carteira, pelas chaves, pela palavra-passe do Cofre e pelas palavras-passe de partilha. Guarda cópias dos conteúdos importantes (botão “Descarregar cópia” e exportação CSV das despesas). A perda de uma palavra-passe do Cofre não é recuperável por ninguém. A app nunca pede a seed nem a chave privada.',
        ]},
        {heading: 'Conteúdo e conduta', paragraphs: [
          'És o único responsável pelo conteúdo que publicas ou guardas. É proibido publicar conteúdo ilegal, ameaçador, fraudulento, malicioso, que viole direitos de terceiros (incluindo propriedade intelectual) ou dados pessoais de terceiros sem base legal. Não uses o Cofre para guardar segredos críticos nesta fase. Podes denunciar conteúdo abusivo através do GitHub.',
        ]},
        {heading: 'Preços, pagamentos e planos', paragraphs: [
          'A app funciona apenas na Testnet-10; os tKAS não têm valor real. Há dois custos: a <b>taxa de rede</b> Kaspa, paga diretamente aos mineradores pela tua carteira, e a <b>fee da KaspaCell</b>: <b>0,30 KAS por publicação</b>, cobrada uma única vez na 1.ª transação, ou um <b>plano mensal pré-pago de 14,90 KAS por 30 dias</b> ligado à carteira que o pagou. As mesmas regras aplicam-se ao Criar e ao Cofre (notas, despesas, marcadores, ficheiros e álbuns partilhados): sem plano mensal ativo, cada item do Cofre ou publicação paga 0,30 KAS na 1.ª transação; as transações seguintes pagam apenas a rede. O plano mensal não tem renovação automática, cobre todas as publicações feitas com essa carteira e, enquanto está ativo, não mostra opção por publicação nem botão de renovação; depois de expirar, voltam a aparecer as opções para reativar. Se uma publicação com várias transações falhar depois de a 1.ª ter sido aceite, “Retomar publicação” reaproveita as transações já aceites sem cobrar a fee outra vez. As fees são pagas pela carteira para um endereço público da tesouraria, não são reembolsáveis e não há custódia de fundos, chaves ou dados de cartão; a KaspaCell não é intermediária de pagamentos. O valor da fee aparece sempre no resumo e na carteira antes de assinares. As transações são irreversíveis. As ferramentas de despesas e recibos são um registo pessoal: não constituem contabilidade oficial nem aconselhamento financeiro, fiscal ou jurídico.',
        ]},
        {heading: 'Publicação, permanência e remoção', paragraphs: [
          'O conteúdo publicado fica na blockchain Kaspa e não pode ser apagado. “Remover” ou esconder só retira o item da tua lista; o link continua a funcionar. Não há autodestruição; para conteúdo privado usa o Cofre e, para partilha condicionada, um álbum protegido por palavra-passe (deixar de partilhar a palavra-passe ou criar nova partilha). Os nós normais apenas guardam histórico recente; para os links continuarem a abrir, a KaspaCell mantém uma cópia de arquivo das células publicadas pela app, disponibilizada como melhor esforço e sem garantia de permanência. Qualquer pessoa pode guardar cópias, usar um nó de arquivo ou auto-hospedar a app.',
        ]},
        {heading: 'Disponibilidade, alterações e código aberto', paragraphs: [
          'O serviço é fornecido em Testnet-10 e pode ser alterado, suspenso ou descontinuado a qualquer momento. O código-fonte está disponível no GitHub sob licença MIT (© 2026 bananaishere); podes inspecioná-lo, guardar cópias e auto-hospedar a app. O arquivo/catálogo gerido pela KaspaCell não é obrigatório para ler a blockchain nem para usar uma cópia local.',
        ]},
        {heading: 'Propriedade intelectual e marcas', paragraphs: [
          'O conteúdo que publicas continua a ser teu; és responsável por ter os direitos necessários para o publicar. O nome KaspaCell Cloud, o design e o código da app pertencem aos seus autores (RamalhoDigital / bananaishere), com o código sob licença MIT. Kaspa é uma marca dos seus titulares; a KaspaCell Cloud não é afiliada nem patrocinada pela Fundação Kaspa.',
        ]},
        {heading: 'Limitação de responsabilidade', paragraphs: [
          'Na máxima medida permitida pela lei aplicável, o KaspaCell Cloud é fornecido “tal como está” e “conforme disponível”, sem garantias de qualquer tipo. Não somos responsáveis por perdas ou danos decorrentes do uso ou incapacidade de usar o serviço, do conteúdo publicado por ti ou por terceiros, da perda de palavras-passe, de erros de carteiras ou extensões, de falhas de terceiros (Cloudflare, rede Kaspa, carteiras), da indisponibilidade ou perda de cópias de arquivo, de fees pagas em publicações falhadas (sem prejuízo da funcionalidade “Retomar publicação”), nem por danos indiretos, incidentais ou consequenciais.',
        ]},
        {heading: 'Alterações aos termos e contacto', paragraphs: [
          'Estes termos podem ser atualizados nesta página; continuar a usar a app depois da alteração significa aceitação. Se alguma cláusula for considerada inválida, as restantes mantêm-se. Para questões sobre estes termos ou sobre a app, abre um pedido no GitHub (github.com/bananaishere/kaspacellcloud). Projeto e créditos: RamalhoDigital — https://ramalhodigital.ramalholab.workers.dev/.',
        ]},
      ],
    },
    en: {
      eyebrow: 'TERMS', title: 'Terms of use and liability', updated: UPDATED_EN,
      intro: 'By using KaspaCell Cloud you agree to these terms. It is a RamalhoDigital project on Testnet-10, provided as is and without availability or permanence guarantees.',
      sections: [
        {heading: 'The service', paragraphs: [
          'KaspaCell Cloud lets you create and publish cells on Kaspa Testnet-10: pages with 13 ready templates (contact card, simple page, menu, links, invite, QR, note, product, resume, FAQ, checklist, recipe and portfolio), public photo albums, images and PDFs/files; keep a library tied to your address (“My cells”); use a private Vault encrypted in your browser (notes, expenses with receipts, bookmarks, files with albums) and share albums with a password; and open links in the Explorer with integrity verification. The service may change, be suspended or discontinued without notice; there is no availability guarantee.',
        ]},
        {heading: 'Wallet and your responsibilities', paragraphs: [
          'There are no accounts: your wallet (KasWare, Kastle or Kaspire on Testnet-10) is your identity. You are solely responsible for your wallet, keys, Vault password and sharing passwords. Keep copies of important content (“Download copy” and Vault CSV export). A lost Vault password cannot be recovered by anyone. The app never asks for your seed or private key.',
        ]},
        {heading: 'Content and conduct', paragraphs: [
          'You are solely responsible for what you publish or store. You may not publish illegal, threatening, fraudulent or malicious content, content infringing third-party rights (including intellectual property), or third parties’ personal data without a legal basis. Do not use the Vault for critical secrets at this stage. Abusive content can be reported through GitHub.',
        ]},
        {heading: 'Pricing, payments and plans', paragraphs: [
          'The app works only on Testnet-10; tKAS has no real value. There are two costs: the Kaspa <b>network fee</b>, paid directly to miners by your wallet, and the <b>KaspaCell fee</b>: <b>0.30 KAS per publication</b>, charged once on the 1st transaction, or a <b>prepaid monthly plan of 14.90 KAS for 30 days</b> bound to the wallet that paid it. The same rules apply to Create and Vault (notes, expenses, bookmarks, files and shared albums): without an active monthly plan, each Vault item or publication pays 0.30 KAS on the 1st transaction; later transactions pay only the network. The monthly plan has no automatic renewal, covers every publication made with that wallet and, while active, shows no per-publication option or renewal button; after it expires, the choices return. If a multi-transaction publication fails after the 1st transaction was accepted, “Resume publication” reuses the accepted transactions without charging the fee again. Fees are paid by your wallet to a public treasury address, are non-refundable, and there is no custody of funds, keys or card details; KaspaCell is not a payment intermediary. The fee always appears in the summary and in your wallet before you sign. Transactions are irreversible. Expense and receipt tools are a personal record: they are not official accounting or financial, tax or legal advice.',
        ]},
        {heading: 'Publication, permanence and removal', paragraphs: [
          'Published content lives on the Kaspa blockchain and cannot be erased. “Remove” or hide only takes the item off your list; the link keeps working. There is no self-destruct; for private content use the Vault and, for conditional sharing, a password-protected album (stop sharing the password or create a new share). Regular nodes keep only recent history; for links to keep opening, KaspaCell keeps an archive copy of cells published through the app, provided on a best-effort basis with no permanence guarantee. Anyone can keep copies, use an archive node or self-host the app.',
        ]},
        {heading: 'Availability, changes and open source', paragraphs: [
          'The service is provided on Testnet-10 and may be changed, suspended or discontinued at any time. The source code is available on GitHub under the MIT licence (© 2026 bananaishere); you can inspect it, keep copies and self-host the app. The KaspaCell archive/catalog is not required to read the blockchain or to use a local copy.',
        ]},
        {heading: 'Intellectual property and marks', paragraphs: [
          'Content you publish remains yours; you are responsible for having the rights needed to publish it. The KaspaCell Cloud name, design and app code belong to their authors (RamalhoDigital / bananaishere), with the code under the MIT licence. Kaspa is a trademark of its owners; KaspaCell Cloud is not affiliated with or endorsed by the Kaspa Foundation.',
        ]},
        {heading: 'Limitation of liability', paragraphs: [
          'To the maximum extent permitted by applicable law, KaspaCell Cloud is provided “as is” and “as available”, without warranties of any kind. We are not liable for losses or damages arising from use or inability to use the service, content published by you or others, lost passwords, wallet or extension errors, third-party failures (Cloudflare, the Kaspa network, wallets), unavailability or loss of archive copies, fees paid on failed publications (without prejudice to the “Resume publication” feature), or indirect, incidental or consequential damages.',
        ]},
        {heading: 'Changes to the terms and contact', paragraphs: [
          'These terms may be updated on this page; continuing to use the app after a change means acceptance. If any clause is held invalid, the remaining clauses remain in force. For questions about these terms or the app, open an issue on GitHub (github.com/bananaishere/kaspacellcloud). Project and credits: RamalhoDigital — https://ramalhodigital.ramalholab.workers.dev/.',
        ]},
      ],
    },
  },
};

export function mountLegal(root, ctx, kind) {
  const language = getLanguage() === 'en' ? 'en' : 'pt';
  const doc = LEGAL[kind]?.[language] || LEGAL.privacy.pt;
  const updated = language === 'en' ? UPDATED_EN : UPDATED_PT;
  const updatedLabel = esc(doc.updated || updated);
  root.innerHTML = `<div class="cells-page legal-page">
    <div class="page-intro compact"><div><span class="eyebrow">KASPA CELLCLOUD / ${esc(doc.eyebrow)}</span><h1>${esc(doc.title)}</h1><p>${esc(doc.intro)}</p></div></div>
    <div class="legal-toc">${doc.sections.map((section, index) => `<button type="button" class="legal-chip" data-legal-jump="${index}">${esc(section.heading)}</button>`).join('')}</div>
    <div class="legal-body">
      ${doc.sections.map((section, index) => `<section class="surface legal-section" id="legal-${index}"><h2>${esc(section.heading)}</h2>${(section.paragraphs || []).map((paragraph) => `<p>${paragraph}</p>`).join('')}${section.bullets ? `<ul class="guide-list">${section.bullets.map((item) => `<li><span>${item}</span></li>`).join('')}</ul>` : ''}</section>`).join('')}
    </div>
    <div class="surface legal-foot">
      <p class="tiny">${updatedLabel} · KaspaCell Cloud · Testnet-10 · by RamalhoDigital</p>
      <div class="btn-row"><a class="secondary small-btn" href="/como-funciona" data-link>${esc(language === 'en' ? 'How it works' : 'Como funciona')}</a><a class="secondary small-btn" href="/privacidade" data-link>${esc(language === 'en' ? 'Privacy' : 'Privacidade')}</a><a class="secondary small-btn" href="/seguranca" data-link>${esc(language === 'en' ? 'Security' : 'Segurança')}</a><a class="secondary small-btn" href="/termos" data-link>${esc(language === 'en' ? 'Terms' : 'Termos')}</a></div>
    </div>
  </div>`;
  root.onclick = (event) => {
    const jump = event.target.closest('[data-legal-jump]');
    if (!jump) return;
    const target = root.querySelector('#legal-' + jump.dataset.legalJump);
    target?.scrollIntoView({behavior: 'smooth', block: 'start'});
  };
  root.oninput = null; root.onchange = null; root.onsubmit = null;
}
