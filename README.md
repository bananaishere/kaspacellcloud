# Kaspa CellCloud

**Deploy sem desvio para Nós:** ao preparar uma publicação, o browser liga um nó com identidade verificada e uploads públicos ativos, pede uma mensagem da carteira apenas se a sessão precisar de autorização e continua para a revisão do pagamento. A sessão fica só em memória, ligada à carteira e ao socket, com validade máxima de uma hora. Pendentes retomam no nó original; expiração não repete pagamentos. A autorização de armazenamento, assinatura do pagamento, envio e autoria continuam distintos. Não altera permissões dos operadores nem ativa replicação entre nós não configurados.

**Explorador compacto com pré-visualização:** ficheiros e ZIPs genéricos têm pesquisa e filtros na lista lateral, pré-visualização à direita, ampliação e download do original. No telemóvel, selecionar um ficheiro abre a pré-visualização com regresso à lista. Temas claro/escuro; imagens, vídeo/áudio compatíveis, texto UTF-8 e PDF no painel da direita. O leitor PDF.js é servido pela própria app, desenha páginas em canvas e não inclui scripting, formulários, anexos ou ligações interativas. Pré-visualização até 32 MiB e 1.000 páginas, uma página de cada vez, com zoom e limite de memória do canvas; documentos protegidos por palavra-passe, inválidos ou incompatíveis mantêm o download. HTML, JavaScript e SVG continuam apenas disponíveis para download neste explorador.

**Explorador público de ficheiros:** imagens, vídeos, notas e ZIPs genéricos podem abrir em `/files.html` no mesmo domínio HTTPS da app, mesmo sem `VITE_VIEWER_URL`. Os links de publicações já concluídas são regenerados na Biblioteca, sem repetir upload ou pagamento. O explorador reconstrói e verifica os bytes em modo de leitura; não executa HTML/JavaScript carregado. Apps executáveis continuam a exigir o visualizador isolado por publicação.

**Links compactos de ficheiros:** os novos links usam `#Nome~c1.…`, com codificação binária/base64url e deteção de erros de cópia. O exemplo KasRegister passa de 394 para 228 caracteres. As raízes, chave pública do autor, identidades dos nós e endpoints são preservados integralmente, sem serviço de encurtamento nem consulta obrigatória a um diretório. O leitor continua a aceitar os links anteriores. A compactação não cifra os dados públicos nem substitui a verificação de assinaturas e hashes. As apps com visualizador isolado mantêm os seus links existentes.

**Testnet pública:** [Abrir a app](https://kaspacell.cloud/) · [Registar um nó](https://kaspacell.cloud/#nodes) · [Guia de operadores](docs/PUBLIC_TESTNET.md). O build público usa nós da comunidade, sem API ou gateway do computador de desenvolvimento. A página Nós recolhe registos públicos e verifica automaticamente a disponibilidade. Sem nós disponíveis, mostra zero. Mainnet desativada.

O domínio oficial aponta para o Worker do Cloudflare. A rota pública `/api/mail-operators` serve o diretório de correio validado pelo serviço existente no Vercel. Os perfis e links de publicação já partilhados continuam a usar os endereços com que foram criados.


**Nó autónomo:** preparado o pacote para um repositório separado
`kaspa-cellcloud-node`, com CLI de operador, configuração, diagnóstico, backup,
SDK e testes. Instalação independente e 30 testes aprovados, sem dados privados.
Repositório: [kaspa-cellcloud-node](https://github.com/bananaishere/kaspa-cellcloud-node),
versão experimental `v0.2.0-testnet.4`, licença MIT e Mainnet desativada.
Uploads públicos por carteira são opcionais e exigem ativação do operador. Ver
[ativação única e acesso sem tokens](docs/PUBLIC_TESTNET.md#public-wallet-uploads-no-shared-token).
[Preparação e publicação](docs/NODE_REPOSITORY.md).

**Visualizador — 6 novembro 2026:** recuperação automática no recarregamento
forçado (Ctrl+F5), incluindo worker já ativo sem controlador e uma navegação
normal limitada se necessário. Preserva origem, rota, autor e peers guardados,
com nova verificação do estado assinado. O utilizador confirmou Ctrl+F5.
**199 testes aprovados**, build concluída.
[Comportamento e limites](docs/P2P_VIEWER.md).

**Recuperação P2P — 6 novembro 2026:** backup/restauro isolado dos dois peers,
com identidades, pagamentos e históricos assinados preservados. Reconstrução
verificada com paridade e proteção contra novos envios a partir de backups.
**193 testes aprovados**; build concluída. [Procedimento e limites](docs/BACKUP_RESTORE.md).

**Operadores — 5 novembro 2026:** configuração JSON validada, diagnóstico sem
pagamentos e instruções na página Nós. O laboratório mantém as identidades e
dados atuais. **190 testes aprovados**.
[Arranque e preparação externa em espera](docs/OPERATOR_NODE.md).

**Gestão P2P — 5 novembro 2026:** cópias por publicação com confirmação assinada
do peer e histórico com ROLLBACK autorizado pelo autor, sem repetir pagamento.
**185 testes aprovados**. Restauro real verificado nos dois peers e abertura
corrigida durante a atualização do Service Worker. [Guião e limites](docs/P2P_RESTORE.md).

**Migração browser/P2P — 4 novembro 2026:** percurso público direto em **Deploy**,
com Apps/Biblioteca, worker de células/RS, SDK Kaspa no browser e daemon WebSocket.
Inclui agora link estável assinado e UPDATE pago neste transporte, preservando
os preços por tamanho e a divisão 95/5. O laboratório anterior foi mantido.
Os ensaios manuais de CREATE/UPDATE com extensão real foram concluídos com
KasWare e Kastle. Falta configurar e validar o percurso HTTPS/WSS com isolamento
do visualizador para a Vercel; não constitui uma rede pública pronta nem ativa Mainnet.
Ver [como executar, testar e o que falta](docs/BROWSER_P2P.md).

**Replicação P2P local:** dois peers WebSocket com identidades e discos separados
sincronizam publicações confirmadas e históricos assinados. Os sites reais dos
testes continuaram legíveis ao desligar A ou B. Foram copiadas 127 células e seis
publicações, sem novos pagamentos; **178 testes aprovados**.
Ver [configuração, logs, resultado e limites](docs/PEER_REPLICATION.md).

**Guião de validação local:** reutilizar um deploy P2P já pago, assinar o link estável
sem novo pagamento e fazer um UPDATE mantendo esse link. KasWare e Kastle já
completaram os ciclos reais documentados. Ver o
[guião e limites dos endereços P2P assinados](docs/P2P_SIGNED_VERSIONS.md).

**Visualizador P2P:** sites ZIP/HTML já podem abrir numa origem própria por
publicação, com assets verificados, navegação SPA e modo Drive. A interface
compilada da KasRegister foi aberta num peer de integração sem novo pagamento.
Ver [configuração local, isolamento, limites e ensaio real pendente](docs/P2P_VIEWER.md).

**Cofres experimental (testnet-10):** cifragem no browser com carteira e
palavra-passe, sem nomes em claro no armazenamento. Usar apenas ficheiros de teste
e conservar ambos os fatores. KasWare foi validada manualmente; Kastle ainda não é compatível com Cofres, com aviso antes de pedir password/assinaturas. Deploy público e UPDATE Kastle funcionam. Ver [como testar e limites](docs/PRIVATE_VAULTS.md).

**Uploads públicos grandes:** transporte retomável até 5 GiB, com preços por tamanho e gateway em streaming. Cofres continuam até 500 MiB. Ver [limites, preços e ensaio real](docs/LARGE_UPLOADS.md).

**Prioridade atual:** validação local do utilizador com KasWare/Kastle em
testnet-10. Preparação de VPS/Oracle cancelada pelo utilizador; nenhuma VM ou
certificado foi criado. Seguir [ensaio local com carteira](docs/LOCAL_TESTNET_FLOW.md).

**Estado em 3 novembro 2026:** Deploy público, UPDATE pago e cancelamento/retoma
com KasWare e Kastle confirmados em testnet-10. Rollback pago Kastle verificado
no mesmo endereço; Cofres KasWare testado com reabertura e password errada.
Os recibos, provas e resultados estão no [registo do piloto](docs/PUBLICATION_WORKFLOW.md).
Propagação assinada, reconciliação pós-partição,
Dual Gateway e escrita degradada opt-in foram ensaiados no mesmo computador.
O ensaio de [nó numa máquina/rede independente](docs/EXTERNAL_NODE_TEST.md) fica
como referência histórica, sem execução ou preparação externa ativa.

Os modelos externos anteriores permanecem arquivados e privados. O plano que
estava em standby foi marcado como cancelado; os serviços habituais em 5191
continuam locais, com RPC e envio testnet controlado configurados.

**PILOTO TESTNET — mainnet desativada.** Esta versão serve para demonstração e testes. Os ciclos reais KasWare/Standard e Kastle/Micro passaram. Os nós atuais correm no mesmo computador; não existe garantia de armazenamento permanente, covenant de armazenamento, PoR ou remuneração automática dos operadores. UPDATE pago é opt-in (`--payments --updates`) e foi ensaiado com as duas carteiras. Upload público até 5 GiB; Cofres experimental até 500 MiB, validado com KasWare e bloqueado na integração Kastle atual.

O [fluxo atual](docs/PUBLICATION_WORKFLOW.md) concentra upload, pagamento e autoria
num resumo em Deploy; Pendentes são retomados na Biblioteca e Histórico consulta
recibos por nome. UPDATE/rollback custa 10 tKAS até 100 MiB ou 50 acima de 100 até
500 MiB; os novos tamanhos usam 100 até 1 GiB, 150 até 2 GiB e +50 por GiB adicional, mais taxa de rede, mantendo o endereço. O transporte público local aceita até 5 GiB por blocos; Cofres mantém 500 MiB. Ver [uploads grandes](docs/LARGE_UPLOADS.md). Links assinados incluem nome
normalizado e identificador da raiz; links antigos continuam aceites.

O frontend pode ser publicado na Vercel para revisão visual. O percurso antigo
exige a sua API/gateway HTTPS persistentes; o novo percurso direto exige peer
WSS e visualizador HTTPS isolado acessíveis. Não configurar localhost como um
serviço público. A interface não simula publicações nem confirmações na ausência
destes serviços.

Para testar pela Vercel mantendo o motor neste computador, seguir os comandos de
[túnel HTTPS local](docs/VERCEL_LOCAL_TUNNEL.md). A API exige código temporário;
`--payments` autoriza apenas o percurso testnet explícito. Configurar as URLs
públicas `VITE_API_URL` e `VITE_GATEWAY_URL` no build. Os testes de rede usam fixtures;
a ponte está encerrada por preferência do utilizador e não é necessária para os testes locais. Autoria de endereços mantém
o domínio local 5191; pagamentos e leitura imutável são o foco do ensaio Vercel.

Um dos primeiros ensaios locais confirmou o pagamento testnet
`58e9be58e97ffb6678871bd5bf6c8eec8b0fb1b68fe966b12aca97e58aa5b5bd`
para o manifesto `f887f1f210825d6081f60097711ce29216fe5eade56677f08a4b00caa3281c56`.
O gateway respondeu HTTP 200 e o ZIP original reconstruído (723 bytes) correspondeu
ao SHA-256 do manifesto. A KasWare voltou a apresentar a aprovação após a recuperação
da sessão; a causa interna da indisponibilidade anterior não ficou comprovada.
Pedidos de assinatura agora têm limite de espera, não são repetidos automaticamente,
e os erros distinguem carteira de laboratório.

Publicar este frontend não autoriza ativar mainnet. Continuam pendentes a aplicação
da política de pagamento a uma oferta pública de armazenamento, a distribuição verificável
das recompensas aos operadores e validação em máquinas/redes independentes.
O envio de 95% para um endereço de pool é uma transferência, não prova de remuneração
dos nós nem de armazenamento duradouro. Os bytes permanecem nos nós CellCloud;
a transação inclui o compromisso do manifesto.

Piloto funcional de publicação e recuperação verificável de aplicações web. Interface React dark/light com logótipo CellCloud; backend Node.js e seis processos com armazenamento em disco. Este diretório é autónomo e não depende de outros projetos da máquina.

## Interface integrada

A entrada `/` é uma landing independente. “Entrar na app” abre a visão geral. A barra lateral reúne Visão geral (conta/saldo), Deploy, Biblioteca (conteúdos e versões), Cofres (experimental), Histórico, Nós e Como funciona. O botão no topo concentra ligar/trocar/desligar carteira. O logo regressa à landing. PT/EN e dark/light são guardados neste navegador; a cotação EUR/USD indica a hora e pode ficar indisponível ou desatualizada. Ver [fluxo guiado](docs/PUBLICATION_WORKFLOW.md).

O visual aprovado está integrado nos controlos reais de upload, versões, KasWare/Kastle e revisão/envio testnet. O upload guarda e verifica os dados sem cobrar KAS; preparar, assinar e enviar o pagamento continuam a ser passos separados. O plano é calculado pelo tamanho considerado, incluindo ZIP expandido. Uma redução manual incompatível bloqueia a publicação.

**A interface pessoal é filtrada pela carteira ligada.** Biblioteca e contadores mostram conteúdo da chave pública; Histórico mostra recibos da conta pagadora. A autoria é verificada por assinatura. Esta filtragem de interface não autentica a leitura da API nem torna privados os ficheiros públicos; o serviço continua a ser um laboratório de operador único.

`public/design-preview.html` mantém a proposta visual sem operações. A compilação reutiliza esse layout, monta os painéis React reais e produz a app funcional em `dist/index.html`. Ver [interface](docs/DESIGN_PREVIEW.md).

## Propriedade e backups

A API experimental verifica provas KIP-5 de CREATE/UPDATE, chave do autor, raiz original, versão atual, validade e repetição. Fica **desativada por defeito**. O laboratório `node scripts/dev-ownership.mjs` abre em http://127.0.0.1:5191 com dados separados, revisão e consentimento nas carteiras reais. CREATE com KasWare e Kastle foi confirmado criptograficamente. Neste modo, apenas provas válidas alteram novos endereços assinados; endereços antigos ficam em leitura. UPDATE pago exige ativação explícita com `--payments --updates` e confirmação RPC fresca antes de aplicar autoria. Ver [fluxo atual](docs/PUBLICATION_WORKFLOW.md) e [limites da autorização](docs/OWNED_ALIASES.md).

O backup persistente pode ser verificado e restaurado para um diretório novo, sem substituir os dados ativos. O ensaio mais recente recuperou 2 aplicações assinadas, 6 provas reais de autoria (CREATE, UPDATE e rollback com KasWare e Kastle), 8 publicações e 4 ZIPs originais, com leitura mesmo após desligar 4 dos 6 nós restaurados. O backup inclui identidade privada e deve ficar fora do Git, protegido e guardado também fora deste computador. Ver [backup e restauro](docs/BACKUP_RESTORE.md).

ZIPs sem `index.html` na raiz e ficheiros genéricos abrem em modo Drive, com lista de ficheiros e download exato do ZIP original. Ver [modo Drive e limites](docs/DRIVE_MODE.md).

Os recibos retomam a verificação após reinício e falhas de rede sem novos pagamentos.
O histórico guardado fica separado da confirmação atual; ver [recuperação de
recibos](docs/RECEIPT_RECOVERY.md). O ensaio `node scripts/verify-isolated-instances.mjs`
valida seis nós lógicos em dois processos locais, com pastas e credenciais
separadas, falhas, reparação e autoria; ver [instâncias isoladas](docs/ISOLATED_INSTANCES.md).
O mesmo ensaio inclui gateways A/B em 8001/8002, entrada com failover em 8000 e
recusa de uma versão diferente do estado assinado verificado. CREATE/UPDATE são
propagados automaticamente aos seis nós, com validação independente e atualização
do gateway B antes do failover. A âncora inicial é provisionada pelo operador;
não há consenso distribuído. Ver [propagação de autoria](docs/OWNERSHIP_SYNC.md).

O ensaio `node scripts/verify-degraded-writes.mjs` permite uploads novos com uma
instância desligada, verificando o limiar 10/30 por stripe, manifestos e reparação
persistente após o regresso dos nós. É opt-in; o modo estrito mantém-se por
defeito. Ver [escrita degradada](docs/DEGRADED_WRITES.md).

## Arranque local

### Fluxo atual com autoria — 5191

Depois de instalar as dependências, `node scripts/dev-ownership.mjs` inicia o fluxo
Deploy/Biblioteca com assinatura de autoria, sem RPC nem pagamentos. Os dados ficam
em `.local/ownership-lab`. Criar um nome, carregar um ficheiro e autorizar na mesma
página; depois expandir o cartão na Biblioteca para atualizar ou restaurar versões.

Para os testes financeiros já configurados nesta máquina:

    node --env-file=.env.testnet.local scripts/dev-ownership.mjs --payments --updates

O ficheiro privado não é distribuído. A opção exige RPC e destinos testnet válidos;
cada envio requer revisão, assinatura e consentimento explícito. KasWare e Kastle
completaram CREATE/UPDATE/rollback e pagamentos MICRO confirmados. Mainnet continua desativada; UPDATE pago só fica ativo com `--updates`. Os ficheiros ficam nos nós; a transação inclui o manifesto.

### Modo clássico — 5188

Node.js 24 e pnpm 11.25.0:

    pnpm install --frozen-lockfile
    pnpm test
    pnpm dev

Abrir http://127.0.0.1:5188. O comando compila e inicia backend (:5220), gateway (:5221) e seis nós (:5231–5236). Para carregar variáveis próprias: node --env-file=.env.local scripts/dev.mjs.

## Experimentar

1. Em Deploy App, selecionar lab/fixtures/banana_arcade_pwa.html e publicar. Os testes não cobram KAS.
2. O sucesso aparece depois de guardar as células e reconstruir/verificar todos os recursos.
3. Abrir o endereço imutável da publicação.
4. Criar a aplicação Banana Arcade e atribuir-lhe a publicação para obter um endereço estável.
5. Publicar outro HTML e selecionar a nova publicação para essa aplicação. Escolher a anterior permite rollback.
6. No painel técnico http://127.0.0.1:5220, desligar quatro nós: a app publicada deve continuar disponível. Com cinco desligados, deve falhar. Religar os seis no fim.

## Estado real

| Componente | Estado |
| --- | --- |
| Temas e logótipo transparente | Integrados |
| HTML/ZIP com recursos | Funcional |
| Reed–Solomon 10+20, células 128 KiB | Implementado/testado; codec experimental sem auditoria |
| SHA-256, Merkle e reconstrução verificada | Funcionais |
| Armazenamento e tolerância a quatro nós desligados | Testados em seis processos na mesma máquina |
| Endereços imutáveis, atualização e rollback | Novos aliases exigem assinatura do autor no modo de autoria; legado em leitura |
| Histórico de endereços estáveis | Diário de autoria local e em backup; registo legado do operador assinado/replicado |
| Token de acesso e CORS para piloto privado | Implementados/testados |
| Frontend Vercel e GitHub CI | Build estático e verificações automáticas incluídos; testes completos continuam no laboratório 5191 sem ponte ativa |
| Conectores nativos KasWare e Kastle | Ligação de ambas reportada; assinatura/envio/confirmação reais KasWare aprovados. Ciclo completo Kastle/Micro confirmado no RPC |
| Revisão testnet, snapshot RPC e assinatura sem envio | Implementados e testados com RPC real; configuração vazia por defeito |
| Transação testnet confirmada | Testes reais KasWare e Kastle aprovados no fluxo atual; mainnet desativada |
| Contratos de armazenamento | Ainda não implementados |
| Cobrança por tamanho e proteção de repetição | Manifesto e recibos vinculados; UPDATE pago testado com KasWare e Kastle, sem duplicação na retoma |
| Nós independentes por HTTP autenticado, réplicas de manifestos e reparação periódica | Implementados e testados localmente; instalação física entre máquinas pendente |
| Kaspa: construção de transações testnet | SDK e fixtures; fluxo testnet real aprovado com KasWare |
| Descoberta P2P, PoR e incentivos | Ainda não implementados |

Limite público local: 5 GiB por blocos; Cofres: 500 MiB. Micro 5 MiB, Standard 50 MiB, Heavy 500 MiB, Super Heavy 1 GiB, Enterprise 2 GiB e Enterprise Plus 5 GiB. O backend também verifica o tamanho expandido do ZIP contra o plano. Heavy custa 250 tKAS em testnet. Banana Arcade continua a depender de Tailwind e Font Awesome por CDN.

## GitHub e Vercel

O piloto atual inclui Drive, criação/atualização/restauro assinados e o fluxo guiado
Deploy/Biblioteca. O seletor de carteiras acompanha os dois temas. Para testar estas
operações no domínio Vercel sem contratar serviços, usar o laboratório isolado e a
[ponte HTTPS temporária](docs/LOCAL_TEST_BRIDGE.md). Este computador deve permanecer
ligado; a ponte expira em duas horas e exige código privado. O diário de autoria local
não é migrado para outro domínio. A integração pública não ativa mainnet nem broadcast.

Repositório de destino: [bananaishere/kaspacellcloud](https://github.com/bananaishere/kaspacellcloud). A tag histórica `pilot-testnet-v0.2.0` identifica uma revisão anterior. As funcionalidades e os limites atuais estão documentados nesta branch `main`; publicar o frontend não inicia os nós nem ativa Mainnet.

Publicar o conteúdo deste diretório como raiz do repositório. Lockfile, configuração Vercel e workflow de testes estão incluídos. O .gitignore exclui node_modules, dist, dados .local e ficheiros .env privados.

Vercel: preset Other, Node 24.x, build pnpm build, output dist. Configurar CELLCLOUD_PUBLIC_API_URL com a origem HTTPS de um backend persistente acessível na Internet. O código de acesso é introduzido pelo operador na app e fica só em memória; nunca vai no bundle.

Uma publicação apenas do frontend não cria os nós. Sem backend acessível, a app mostra o serviço indisponível e não simula sucesso. Ver [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

## Comandos adicionais

    pnpm build
    pnpm preview
    pnpm lab
    pnpm test:http
    node scripts/export-source.mjs
    node scripts/backup-version-identity.mjs

preview exige backend ativo; test:http publica fixtures HTML/ZIP no backend ativo. O export cria um ZIP limpo em .local/releases para envio ao GitHub.

Dados e versões ficam em lab/.local, excluídos do Git. O gateway reconstrói das células e não lê o fixture original. O componente inicial está preservado em docs/reference/App.original.jsx. O HTML do utilizador e o documento de visão não foram alterados. Os logótipos estão em public/brand.

Guardar a identidade privada do registo também fora deste computador. O comando de backup cria uma cópia local, que deve ser transferida para armazenamento privado separado. Não é uma chave de carteira Kaspa. Ver [recuperação do registo](docs/REGISTRY_RECOVERY.md).

## Evolução do armazenamento

Para testar o modo de nós independentes no mesmo computador: pnpm dev:network, depois http://127.0.0.1:5190. Existem agora endpoints autenticados, quotas por nó, réplica de manifestos e reparação periódica quando um nó regressa. Ver docs/DISTRIBUTED.md. A configuração real dos nós e os seus tokens devem ficar num ficheiro *.private.json, excluído de Git e exportação.

A preparação Kaspa offline constrói transações testnet com saídas exatas 95%/5% e compromisso do manifesto. Existe também um fluxo opcional de revisão com RPC de leitura e conectores nativos KasWare/Kastle. Sem configuração RPC/des­tinos, não há ligações à blockchain. Existe envio controlado opcional de testnet, com recibos e acompanhamento; pagamentos mainnet continuam inativos. Ver docs/TESTNET_SEND.md. Ver docs/KASPA_TESTNET.md e docs/WALLETS.md.

Preparação Git local e exclusões privadas: [docs/GITHUB_RELEASE.md](docs/GITHUB_RELEASE.md).

Critérios e trabalho ainda pendente para mainnet: [docs/MAINNET_READINESS.md](docs/MAINNET_READINESS.md).
