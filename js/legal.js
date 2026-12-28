// In-app legal and security documents (PT/EN). Draft texts for the Testnet-10 pilot; review with counsel before mainnet.
import {getLanguage, t} from './i18n.js';
import {esc} from './ui.js';

const UPDATED_PT = 'Última atualização: 27 de dezembro de 2026';
const UPDATED_EN = 'Last updated: 27 December 2026';

export const LEGAL = {
  privacy: {
    pt: {
      eyebrow: 'PRIVACIDADE', title: 'Política de privacidade', updated: UPDATED_PT,
      intro: 'O KaspaCell Cloud é um piloto em Testnet-10. Não há contas, e-mails, palavras-passe de conta, cookies de rastreio, analytics nem publicidade. Esta política explica o que é guardado, onde e porquê.',
      sections: [
        {heading: 'O que nunca pedimos', paragraphs: [], bullets: [
          'A <b>seed</b> ou <b>chave privada</b> da tua carteira. A carteira só assina; a app nunca as vê.',
          'A <b>palavra-passe do Cofre</b> nem as palavras-passe de partilha. São usadas apenas no teu browser para derivar chaves e nunca são enviadas nem guardadas.',
          'Nome, e-mail ou telefone. Não há registo nem login.',
        ]},
        {heading: 'Dados no teu browser', paragraphs: [
          'Guardamos no <code>localStorage</code> do teu dispositivo: tema, idioma, células publicadas neste browser, itens do Cofre e respetivos metadados já decifrados durante a sessão, células que escondeste da lista e aberturas recentes. Estes dados não saem do dispositivo e podes limpá-los nas definições do browser.',
        ]},
        {heading: 'Dados no servidor (Cloudflare Worker + D1)', paragraphs: [
          'Para “As minhas células” e o Cofre funcionarem noutro dispositivo e para os links antigos continuarem a abrir, guardamos:',
        ], bullets: [
          'Catálogo: <b>endereço Kaspa público</b>, txid, tipo (página, ficheiro, álbum, álbum partilhado ou cofre), título (vazio para itens do Cofre), tipo de ficheiro (fixo para o Cofre), tamanho, número de células, taxa e data.',
          'Subscrições e pagamentos: endereço público, txid do pagamento, valor, tipo de pagamento (publicação ou plano mensal), data e validade do plano. Servem apenas para validar a fee da KaspaCell e ativar o plano mensal; não guardamos dados de cartão nem chaves.',
          'Arquivo: cópia assinada das transações publicadas pela app, tal como estão na blockchain.',
          'Itens do Cofre: apenas ciphertext e metadados mínimos. Títulos, notas, despesas, recibos, marcadores, nomes e fotos ficam cifrados no teu browser antes de serem enviados; não conseguimos lê-los.',
        ]},
        {heading: 'Blockchain Kaspa', paragraphs: [
          'Tudo o que publicas fica registado publicamente e de forma permanente na Testnet-10. Páginas, álbuns públicos, fotos e transações são legíveis por qualquer pessoa. Itens do Cofre e álbuns partilhados também ficam na blockchain, mas cifrados; a existência, o txid, o tamanho e as datas são visíveis. <b>Não é possível apagar dados da blockchain.</b> Não publiques dados pessoais de terceiros nem segredos.',
        ]},
        {heading: 'Terceiros', paragraphs: [
          'Usamos serviços mínimos, sem os quais a app não funciona:',
        ], bullets: [
          '<b>Cloudflare</b> — alojamento do site, Worker e base de dados D1. A Cloudflare processa dados técnicos (como endereço IP, user-agent, URL e hora) nos termos dela.',
          '<b>Rede Kaspa</b> — nós públicos wRPC e a API pública <code>api-tn10.kaspa.org</code> recebem transações assinadas e pedidos de leitura/confirmação.',
          '<b>Explorador tn10.kaspa.stream</b> — só é contactado quando clicas num link “Ver no explorador”.',
        ]},
        {heading: 'Os teus direitos e opções', paragraphs: [
          'Podes abrir qualquer link sem ligar carteira e sem criar conta. Podes usar a app sem ligar carteira (só não consegues publicar nem abrir o teu Cofre). Podes esconder células da tua lista (não as apaga da blockchain), descarregar cópias e usar a app em modo local/self-hosted.',
          'Como não há contas, não conseguimos identificar-te além do teu endereço público. Para pedir correção de metadados do catálogo ou fazer uma pergunta sobre privacidade, abre um pedido no GitHub. A blockchain não pode ser alterada.',
        ]},
        {heading: 'Alterações e contacto', paragraphs: [
          'Se esta política mudar, atualizamos esta página e a data. Este é um piloto: não guardes dados sensíveis nem segredos críticos. Para conteúdo privado usa o Cofre com uma palavra-passe longa e única.',
        ]},
      ],
    },
    en: {
      eyebrow: 'PRIVACY', title: 'Privacy policy', updated: UPDATED_EN,
      intro: 'KaspaCell Cloud is a Testnet-10 pilot. There are no accounts, emails, account passwords, tracking cookies, analytics or advertising. This policy explains what is stored, where and why.',
      sections: [
        {heading: 'What we never ask for', paragraphs: [], bullets: [
          'Your wallet <b>seed</b> or <b>private key</b>. The wallet only signs; the app never sees them.',
          'Your <b>Vault password</b> or sharing passwords. They are used only in your browser to derive keys and are never sent or stored.',
          'Name, email or phone number. There is no sign-up or login.',
        ]},
        {heading: 'Data in your browser', paragraphs: [
          'We keep in your device’s <code>localStorage</code>: theme, language, cells published from this browser, Vault items and the metadata decrypted during the session, cells you hid from your list, and recent opens. This data does not leave the device and you can clear it in your browser settings.',
        ]},
        {heading: 'Data on the server (Cloudflare Worker + D1)', paragraphs: [
          'So that “My cells” and the Vault work on another device, and old links keep opening, we store:',
        ], bullets: [
          'Catalog: <b>public Kaspa address</b>, txid, type (page, file, album, shared album or vault), title (empty for Vault items), file type (fixed for the Vault), size, number of cells, fee and date.',
          'Subscriptions and payments: public address, payment txid, amount, payment type (publication or monthly plan), date and plan expiry. Used only to validate the KaspaCell fee and activate the monthly plan; we store no card details or keys.',
          'Archive: a signed copy of the transactions published through the app, exactly as they are on-chain.',
          'Vault items: ciphertext only plus minimal metadata. Titles, notes, expenses, receipts, bookmarks, names and photos are encrypted in your browser before being sent; we cannot read them.',
        ]},
        {heading: 'Kaspa blockchain', paragraphs: [
          'Anything you publish is recorded publicly and permanently on Testnet-10. Pages, public albums, photos and transactions can be read by anyone. Vault items and shared albums are on-chain too, but encrypted; their existence, txid, size and dates are visible. <b>On-chain data cannot be deleted.</b> Do not publish third parties’ personal data or secrets.',
        ]},
        {heading: 'Third parties', paragraphs: ['We use a minimal set of services, without which the app does not work:'], bullets: [
          '<b>Cloudflare</b> — hosts the site, Worker and D1 database. Cloudflare processes technical data (such as IP address, user-agent, URL and time) under its own terms.',
          '<b>Kaspa network</b> — public wRPC nodes and the public API <code>api-tn10.kaspa.org</code> receive signed transactions and read/confirmation requests.',
          '<b>tn10.kaspa.stream explorer</b> — only contacted when you click a “View on explorer” link.',
        ]},
        {heading: 'Your choices and rights', paragraphs: [
          'You can open any link without connecting a wallet or creating an account. You can use the app without a wallet (you just cannot publish or open your Vault). You can hide cells from your list (this does not delete them from the blockchain), download copies and run the app locally/self-hosted.',
          'Because there are no accounts, we cannot identify you beyond your public address. To request a catalog metadata correction or ask a privacy question, open an issue on GitHub. The blockchain cannot be changed.',
        ]},
        {heading: 'Changes and contact', paragraphs: [
          'If this policy changes we update this page and its date. This is a pilot: do not store sensitive data or critical secrets. For private content use the Vault with a long, unique password.',
        ]},
      ],
    },
  },

  security: {
    pt: {
      eyebrow: 'SEGURANÇA', title: 'Segurança', updated: UPDATED_PT,
      intro: 'Como protegemos o teu conteúdo e os teus dados, o que é verificado e o que ainda não está garantido. Um piloto em Testnet-10, sem auditoria independente.',
      sections: [
        {heading: 'Cifragem do Cofre', paragraphs: [
          'Os itens do Cofre são cifrados <b>no teu browser</b> antes de sair do dispositivo: AES-256-GCM, IV aleatório de 12 bytes por item, chave derivada da tua palavra-passe com PBKDF2-SHA256 (310 000 iterações) e salt derivado do endereço. O nome, o tipo, o texto, a despesa, o recibo e as fotos vão dentro do ciphertext. O catálogo guarda apenas endereço, txid, tamanho e data.',
          'A chave e a palavra-passe nunca saem do dispositivo. Nem nós nem quem opere um arquivo/mirror consegue ler itens do Cofre.',
        ]},
        {heading: 'Álbuns partilhados com palavra-passe', paragraphs: [
          'Ao partilhar um álbum do Cofre, as fotos são decifradas localmente e cifradas outra vez com uma chave derivada de uma <b>palavra-passe de partilha</b> independente (PBKDF2-SHA256 com salt aleatório) e publicadas como células cifradas. O link só revela ciphertext; o título, a descrição e as fotos só abrem com a palavra-passe.',
          'Não há autodestruição: para retirar acesso, deixa de partilhar a palavra-passe (ou cria uma nova partilha). Quem já viu as fotos pode ter guardado cópias.',
        ]},
        {heading: 'Verificação de integridade', paragraphs: [
          'O visualizador verifica tudo antes de mostrar: cada payload lido do arquivo é confirmado contra o txid original (WASM da Kaspa); ficheiros e álbuns têm SHA-256 por célula e do ficheiro/álbum completo. Uma cópia de arquivo alterada deixa de bater certo com o txid. Células sem cópia de arquivo dependem da API pública (recente) ou de um nó de arquivo da Kaspa.',
        ]},
        {heading: 'Carteira e transações', paragraphs: [
          'A app nunca pede a seed nem a chave privada. A carteira (KasWare, Kastle ou Kaspire, em Testnet-10) só assina a transação; validamos que o payload não foi alterado e submetemos a transação assinada por um nó público wRPC. A KaspaCell não guarda fundos nem chaves: as fees da app são pagas diretamente pela carteira para um endereço público da tesouraria (0,70 KAS por publicação na 1.ª transação, ou 19,90 KAS por 30 dias de plano mensal), além da taxa de rede.',
        ]},
        {heading: 'Isolamento de conteúdo', paragraphs: [
          'Páginas criadas por utilizadores correm dentro de um <code>iframe sandbox</code> sem acesso à origem da app, à carteira ou aos dados do Cofre. A pré-visualização no editor usa o mesmo isolamento. O código das páginas nunca corre no contexto da aplicação.',
        ]},
        {heading: 'Limitações e riscos conhecidos', paragraphs: [], bullets: [
          'Esta versão <b>não foi auditada</b> independentemente. Não guardes segredos críticos nem dados muito sensíveis.',
          '<b>Cofre:</b> se perderes a palavra-passe, perdes o acesso — não há recuperação. Uma palavra-passe fraca pode ser atacada offline a partir do ciphertext; usa uma frase longa e única.',
          '<b>Testnet-10 apenas:</b> sem valor real. A mainnet continua desativada.',
          '<b>Arquivo:</b> os links antigos dependem de uma cópia de arquivo (a nossa ou outra). Não há garantia de retenção permanente.',
          '<b>Conteúdo público é permanente:</b> tudo o que publicares como página, álbum público ou ficheiro fica legível para sempre na blockchain.',
          'Dependências mínimas: WASM oficial da Kaspa (vendorizado), <code>qrcode-generator</code> (MIT, vendorizado), Cloudflare Workers + D1, e a API/nós públicos da Kaspa.',
        ]},
        {heading: 'Reportar vulnerabilidades', paragraphs: [
          'Se encontrares uma falha, abre um security advisory privado no repositório GitHub (github.com/bananaishere/kaspacellcloud) em vez de a publicares. Não há programa de recompensas nesta fase.',
        ]},
      ],
    },
    en: {
      eyebrow: 'SECURITY', title: 'Security', updated: UPDATED_EN,
      intro: 'How we protect your content and data, what is verified, and what is not guaranteed yet. A Testnet-10 pilot without an independent audit.',
      sections: [
        {heading: 'Vault encryption', paragraphs: [
          'Vault items are encrypted <b>in your browser</b> before leaving the device: AES-256-GCM, a random 12-byte IV per item, a key derived from your password with PBKDF2-SHA256 (310,000 iterations) and an address-derived salt. Name, type, text, expense, receipt and photos are all inside the ciphertext. The catalog stores only address, txid, size and date.',
          'The key and password never leave the device. Neither we nor anyone running an archive/mirror can read Vault items.',
        ]},
        {heading: 'Password-protected shared albums', paragraphs: [
          'When you share a Vault album, the photos are decrypted locally and re-encrypted with a key derived from a separate <b>sharing password</b> (PBKDF2-SHA256 with a random salt) and published as encrypted cells. The link only shows ciphertext; title, description and photos open only with the password.',
          'There is no self-destruct: to revoke access, stop sharing the password (or create a new share). Anyone who already saw the photos may have kept copies.',
        ]},
        {heading: 'Integrity checks', paragraphs: [
          'The viewer checks everything before rendering: every payload read from the archive is verified against the original txid (Kaspa WASM); files and albums carry per-cell and whole-file SHA-256. A tampered archive copy no longer matches the txid. Cells without an archive copy depend on the public API (recent data) or a Kaspa archive node.',
        ]},
        {heading: 'Wallet and transactions', paragraphs: [
          'The app never asks for your seed or private key. Your wallet (KasWare, Kastle or Kaspire on Testnet-10) only signs the transaction; we verify that the payload was not changed and submit the signed transaction through a public wRPC node. KaspaCell holds no funds or keys: app fees are paid directly by your wallet to a public treasury address (0.70 KAS per publication on the 1st transaction, or 19.90 KAS for 30 days of the monthly plan), in addition to the network fee.',
        ]},
        {heading: 'Content isolation', paragraphs: [
          'User-created pages run inside a sandboxed <code>iframe</code> without access to the app origin, the wallet or Vault data. The editor preview uses the same isolation. Page code never runs in the application context.',
        ]},
        {heading: 'Known limitations and risks', paragraphs: [], bullets: [
          'This version has <b>not been independently audited</b>. Do not store critical secrets or highly sensitive data.',
          '<b>Vault:</b> if you lose the password, access is lost — there is no recovery. A weak password can be attacked offline from the ciphertext; use a long, unique passphrase.',
          '<b>Testnet-10 only:</b> no real value. Mainnet remains disabled.',
          '<b>Archive:</b> old links depend on an archive copy (ours or someone else’s). There is no permanent retention guarantee.',
          '<b>Public content is permanent:</b> anything published as a page, public album or file stays readable on the blockchain forever.',
          'Minimal dependencies: official Kaspa WASM (vendored), <code>qrcode-generator</code> (MIT, vendored), Cloudflare Workers + D1, and the public Kaspa API/nodes.',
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
      intro: 'Ao usar o KaspaCell Cloud concordas com estes termos. É um piloto em Testnet-10, fornecido tal como está e sem garantias.',
      sections: [
        {heading: 'O serviço', paragraphs: [
          'O KaspaCell Cloud permite criar células (páginas, álbuns, imagens, PDFs e outros ficheiros) guardadas em transações na Testnet-10 da Kaspa, manter uma biblioteca associada ao teu endereço, um Cofre privado cifrado no browser e álbuns partilhados com palavra-passe. O serviço pode mudar, ser suspenso ou descontinuado sem aviso prévio; não há garantia de disponibilidade.',
        ]},
        {heading: 'Carteira e responsabilidades tuas', paragraphs: [
          'Não há contas: a tua carteira é a tua identidade. És o único responsável pela tua carteira, pelas chaves, pela palavra-passe do Cofre e pelas palavras-passe de partilha. Guarda cópias (por exemplo, o botão “Descarregar cópia” e exportações do Cofre). A perda de uma palavra-passe não é recuperável por ninguém.',
        ]},
        {heading: 'Conteúdo e conduta', paragraphs: [
          'És o único responsável pelo conteúdo que publicas ou guardas. É proibido publicar conteúdo ilegal, ameaçador, fraudulento, malicioso, que viole direitos de terceiros (incluindo propriedade intelectual) ou dados pessoais de terceiros sem base legal. Não uses o Cofre para guardar segredos críticos nesta fase. Podes denunciar conteúdo abusivo através do GitHub.',
        ]},
        {heading: 'Testnet, taxas e ausência de custódia', paragraphs: [
          'A app funciona apenas na Testnet-10; os tKAS não têm valor real. As taxas de rede são pagas diretamente à rede Kaspa pela tua carteira. A KaspaCell cobra uma fee de 0,70 tKAS por publicação (uma só vez, na 1.ª transação) ou um plano mensal pré-pago de 19,90 tKAS por 30 dias, ligado à carteira que o pagou e sem renovação automática. As fees são pagas pela carteira para um endereço público da tesouraria, não são reembolsáveis e não há custódia de fundos nem de chaves; a KaspaCell não é intermediária de pagamentos. As transações são irreversíveis. As ferramentas de despesas e recibos são um registo pessoal: não constituem contabilidade oficial nem aconselhamento financeiro, fiscal ou jurídico.',
        ]},
        {heading: 'Blockchain, arquivo e disponibilidade', paragraphs: [
          'O conteúdo publicado fica na blockchain Kaspa e não pode ser apagado. Os nós normais apenas guardam histórico recente; para os links continuarem a abrir, a KaspaCell mantém uma cópia de arquivo das células publicadas pela app, disponibilizada como melhor esforço e sem garantia de permanência. Qualquer pessoa pode guardar cópias, usar um nó de arquivo ou auto-hospedar a app.',
        ]},
        {heading: 'Limitação de responsabilidade', paragraphs: [
          'Na máxima medida permitida pela lei aplicável, o KaspaCell Cloud é fornecido “tal como está” e “conforme disponível”, sem garantias de qualquer tipo. Não somos responsáveis por perdas ou danos decorrentes do uso ou incapacidade de usar o serviço, do conteúdo publicado por ti ou por terceiros, da perda de palavras-passe, de falhas de terceiros (Cloudflare, rede Kaspa, carteiras), da indisponibilidade ou perda de cópias de arquivo, nem por danos indiretos, incidentais ou consequenciais.',
        ]},
        {heading: 'Alterações, lei aplicável e contacto', paragraphs: [
          'Estes termos podem ser atualizados nesta página; continuar a usar a app depois da alteração significa aceitação. A lei aplicável e o foro competente serão indicados nesta página antes de qualquer lançamento em mainnet; se alguma cláusula for considerada inválida, as restantes mantêm-se. Para questões sobre estes termos, abre um pedido no GitHub.',
        ]},
      ],
    },
    en: {
      eyebrow: 'TERMS', title: 'Terms of use and liability', updated: UPDATED_EN,
      intro: 'By using KaspaCell Cloud you agree to these terms. It is a Testnet-10 pilot, provided as is and without warranties.',
      sections: [
        {heading: 'The service', paragraphs: [
          'KaspaCell Cloud lets you create cells (pages, albums, images, PDFs and other files) stored in transactions on Kaspa Testnet-10, keep a library tied to your address, a private Vault encrypted in your browser, and password-protected shared albums. The service may change, be suspended or discontinued without notice; there is no availability guarantee.',
        ]},
        {heading: 'Wallet and your responsibilities', paragraphs: [
          'There are no accounts: your wallet is your identity. You are solely responsible for your wallet, keys, Vault password and sharing passwords. Keep copies (for example the “Download copy” button and Vault exports). A lost password cannot be recovered by anyone.',
        ]},
        {heading: 'Content and conduct', paragraphs: [
          'You are solely responsible for what you publish or store. You may not publish illegal, threatening, fraudulent or malicious content, content infringing third-party rights (including intellectual property), or third parties’ personal data without a legal basis. Do not use the Vault for critical secrets at this stage. Abusive content can be reported through GitHub.',
        ]},
        {heading: 'Testnet, fees and no custody', paragraphs: [
          'The app works only on Testnet-10; tKAS has no real value. Network fees are paid directly to the Kaspa network by your wallet. KaspaCell charges a 0.70 tKAS fee per publication ? including Vault items and shared albums ? (once, on the 1st transaction) or a prepaid monthly plan of 19.90 tKAS for 30 days, bound to the wallet that paid it and with no automatic renewal. Fees are paid by your wallet to a public treasury address, are non-refundable, and there is no custody of funds or keys; KaspaCell is not a payment intermediary. Transactions are irreversible. Expense and receipt tools are a personal record: they are not official accounting or financial, tax or legal advice.',
        ]},
        {heading: 'Blockchain, archive and availability', paragraphs: [
          'Published content lives on the Kaspa blockchain and cannot be erased. Regular nodes keep only recent history; for links to keep opening, KaspaCell keeps an archive copy of cells published through the app, provided on a best-effort basis with no permanence guarantee. Anyone can keep copies, use an archive node or self-host the app.',
        ]},
        {heading: 'Limitation of liability', paragraphs: [
          'To the maximum extent permitted by applicable law, KaspaCell Cloud is provided “as is” and “as available”, without warranties of any kind. We are not liable for losses or damages arising from use or inability to use the service, content published by you or others, lost passwords, third-party failures (Cloudflare, the Kaspa network, wallets), unavailability or loss of archive copies, or indirect, incidental or consequential damages.',
        ]},
        {heading: 'Changes, governing law and contact', paragraphs: [
          'These terms may be updated on this page; continuing to use the app after a change means acceptance. The governing law and jurisdiction will be stated on this page before any mainnet launch; if any clause is held invalid, the remaining clauses remain in force. For questions about these terms, open an issue on GitHub.',
        ]},
      ],
    },
  },
};

export function mountLegal(root, ctx, kind) {
  const language = getLanguage() === 'en' ? 'en' : 'pt';
  const doc = LEGAL[kind]?.[language] || LEGAL.privacy.pt;
  const updated = language === 'en' ? UPDATED_EN : UPDATED_PT;
  root.innerHTML = `<div class="cells-page legal-page">
    <div class="page-intro"><div><span class="eyebrow">KASPA CELLCLOUD / ${esc(doc.eyebrow)}</span><h1>${esc(doc.title)}</h1><p>${esc(doc.intro)}</p></div></div>
    <div class="legal-toc">${doc.sections.map((section, index) => `<button type="button" class="legal-chip" data-legal-jump="${index}">${esc(section.heading)}</button>`).join('')}</div>
    <div class="legal-body">
      ${doc.sections.map((section, index) => `<section class="surface legal-section" id="legal-${index}"><h2>${esc(section.heading)}</h2>${(section.paragraphs || []).map((paragraph) => `<p>${paragraph}</p>`).join('')}${section.bullets ? `<ul class="guide-list">${section.bullets.map((item) => `<li><span>${item}</span></li>`).join('')}</ul>` : ''}</section>`).join('')}
    </div>
    <div class="surface legal-foot">
      <p class="tiny">${esc(updated)} · ${esc(t('legalDraftNote'))}</p>
      <div class="btn-row"><a class="secondary small-btn" href="/como-funciona" data-link>${esc(t('navGuide'))}</a><a class="secondary small-btn" href="/privacidade" data-link>${esc(t('footerPrivacy'))}</a><a class="secondary small-btn" href="/seguranca" data-link>${esc(t('footerSecurity'))}</a><a class="secondary small-btn" href="/termos" data-link>${esc(t('footerTerms'))}</a></div>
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
