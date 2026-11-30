# Ensaio privado: frontend Vercel e peers locais Testnet-10

## Resultados manuais e verificações — 6 novembro 2026

Preview `4e02031`: build e 206 testes aprovados. O percurso orientado a KasWare
foi executado pelo utilizador em Chrome, no mesmo computador dos peers:

- CREATE público: pagamento de 50 tKAS confirmado no RPC, ZIP reconstruído nos
  dois peers e autoria CREATE/revisão 1 verificada independentemente em ambos.
- UPDATE: pagamento de 10 tKAS confirmado; após F5 o utilizador recuperou o recibo
  em Apps por **Verify receipt**. A transação permaneceu a mesma.
- Autorização UPDATE/revisão 2 verificada nos dois peers, com prova idêntica e
  compromisso correspondente ao manifesto pago. O utilizador confirmou a versão
  2 aberta no mesmo endereço estável.
- Os dados persistidos contêm os dois recibos relacionados (CREATE e UPDATE),
  ambos confirmados. A verificação não iniciou assinaturas ou envios. Isto não é
  uma auditoria de todas as transações da carteira.
- Restauro concluído: revisão 3 ROLLBACK para o conteúdo da versão 1 e revisão 4
  ROLLBACK para o conteúdo da versão 2. As duas revisões foram verificadas
  criptograficamente nos dois peers; o utilizador confirmou o funcionamento.
  O endereço permaneceu igual e os registos relacionados continuam a conter
  apenas os mesmos dois recibos pagos, sem novo upload ou pagamento no restauro.

O utilizador repetiu CREATE e UPDATE com Kastle nesta origem de preview:

- CREATE de 50 tKAS confirmado independentemente no RPC e ficheiro original
  reconstruído pelos dois peers. Autoria CREATE/revisão 1 verificada em ambos.
- UPDATE de 10 tKAS: recibo confirmado persistido, versão 2 reconstruída nos
  dois peers antes da ativação e autoria UPDATE/revisão 2 com prova idêntica.
- O utilizador confirmou explicitamente F5, reabertura do recibo antes da
  autorização e abertura da versão 2 pelo link estável. A transação continuou
  igual à guardada antes do F5. Há apenas os mesmos dois recibos relacionados
  nesta aplicação.
- Ciclo de restauro Kastle concluído: revisão 3 para a versão 1 original e
  revisão 4 para a versão 2 já paga. A cadeia completa de assinaturas e a mesma
  prova ativa foram verificadas nos dois peers, incluindo o destino intermédio
  da revisão 3. O utilizador confirmou que ambos os restauros funcionaram.
  O link manteve-se e os mesmos dois recibos foram reutilizados.

Este ciclo funcional público de CREATE, UPDATE, retoma após F5 e restauro está
concluído para KasWare e Kastle no preview com peers locais. Não cobre a migração
de Cofres para o transporte P2P nem comprova acesso WAN ou disponibilidade com
este computador desligado. Mainnet permanece desativada.

As provas detalhadas permanecem em `.local/review/`, fora do Git. A indicação de cópias na UI exige a sua própria
verificação recente; não deve ser interpretada como uma garantia de retenção.

### Dependência externa ainda por resolver

O utilizador confirmou que ainda não tem operador externo. Não há um peer
CellCloud WSS em máquina/rede independente provisionado por este ensaio. Para
funcionar com este PC desligado, o conteúdo e os índices assinados têm de estar
num nó externo ativo e ser recuperáveis através dele. Também é necessário um
visualizador HTTPS isolado por publicação; o endereço `.viewer.localhost:5192`
atual depende deste computador. Ver [preparação do visualizador](P2P_VIEWER.md#vercel-preparation).

O [software público do nó](https://github.com/bananaishere/Kaspa-CellCloud-Storage-Node)
e as [instruções de operador](OPERATOR_NODE.md) estão disponíveis. A existência
do repositório não significa que exista uma rede de operadores ativa. Não foram
contratados serviços, criados túneis, ativados pagamentos Mainnet ou alterada a
produção. O teste externo só poderá começar quando houver uma máquina/operador
e endpoints fornecidos e verificados; os ensaios locais não o substituem.

## Preview para Deploy público P2P neste computador

O utilizador confirmou em Chrome que o diagnóstico HTTPS conseguiu ler e verificar
o ficheiro do nó local. A confirmação é manual; o browser integrado tinha terminado
em timeout. Esse diagnóstico era apenas de leitura; os testes de pagamento
posteriores estão registados nos resultados acima.

O opt-in `VITE_PRIVATE_LOCAL_TESTNET=true` é exclusivo da branch de preview
`feature/browser-peer-protocol`. O build recusa este valor em produção ou fora
de um ambiente Vercel preview. Não contém tokens nem ativa Mainnet.

- A ligação WS a partir de HTTPS exige consentimento por sessão, Testnet-10 e
  identidade esperada do nó. Só aceita loopback literal ou localhost; não aceita
  LAN, WS público, credenciais ou tokens em URL. O transporte HTTPS normal mantém WSS.
- Os peers originais usam 6091/6092, dados e chaves próprios; as cópias restauradas
  são paradas antes do arranque para não duplicar identidades. Marcadores de
  recuperação dos backups permanecem intactos.
- O operador autoriza apenas a origem HTTPS exata do alias desta branch. Upload
  continua a exigir o token privado, introduzido no campo protegido e apenas em
  memória. Não colocar tokens no Git, Vercel, query string ou mensagens públicas.
- O link abre por navegação o visualizador local isolado
  `http://{site}.viewer.localhost:5192`. Cada publicação tem origem própria;
  conteúdo enviado não é executado na origem que liga a carteira.
- Cofres e endereços do percurso REST anterior não foram migrados. Os botões
  correspondentes ficam indisponíveis neste preview, com explicação em Cofres;
  continuam no ambiente local anterior.

Alias do ensaio: https://kaspacellcloud-git-feature-browser-peer-protocol-bananalab360.vercel.app

### Teste manual seguinte

1. Neste computador, com os dois nós e o visualizador ligados, abrir o alias em
   Chrome, entrar em Nós e conferir URL e identidade fornecidas pelo operador.
2. Autorizar a sessão, carregar em Ligar nó e aceitar o pedido loopback do Chrome
   se aparecer. Conferir a identidade assinada e introduzir o token local privado.
3. Ligar KasWare ou Kastle em Testnet-10, usando uma conta distinta dos destinos.
4. Em Deploy, selecionar um ficheiro público pequeno e dar um nome novo. Rever
   preço, 95%/5%, taxa e manifesto; assinar e confirmar explicitamente o envio.
5. Aguardar confirmação, autorizar autoria e abrir o link local. Verificar nome,
   conteúdo e navegação. Testar depois UPDATE, retoma após F5 e recibo sem nova cobrança.

O clique do utilizador inicia o socket; a permissão do browser não é contornada.
Se o Chrome recusar ou não suportar a ligação, o teste para antes do pagamento.
O PC e os nós devem permanecer ligados. Este modo não serve outros dispositivos
nem é um ensaio WAN, serviço público persistente ou autorização para Mainnet.

## Ensaio de leitura preparado: `/peer-check.html`

O preview inclui uma página de diagnóstico separada. Só inicia uma ligação por
clique explícito, aceita apenas WS loopback com porta e identidade fixada, exige
Testnet-10 e usa apenas hello/resolve/manifest/get. Verifica assinatura do nó,
autoria/versão, células e SHA-256 final, usando o worker do browser. Não pede token,
carteira, UTXOs, upload, assinatura ou envio. O limite de 32 MiB desta página é
apenas para o ficheiro do ensaio de leitura; não altera os planos da aplicação.

O nó deve autorizar a origem HTTPS exata do preview. O browser poderá pedir
permissão de acesso loopback após o clique; essa decisão pertence ao utilizador.
Uma recusa ou browser incompatível termina o teste sem pagamento. Não contornar
políticas do browser ou expor o serviço com wildcard. A configuração normal da
dApp continua a exigir WSS em HTTPS; esta página não ativa deploys ou cofres.

O primeiro alvo é o peer B restaurado na porta 6192, com o marcador de recuperação
intacto, e o ficheiro público Kastle já validado. A prova usa confirmação guardada,
não uma nova consulta L1. Depois de validar a ligação no browser, definir o
percurso final do visualizador e retomar os peers originais antes dos pagamentos.

## Estado anterior à preparação do novo preview (6 novembro 2026)

- Ensaio local de backup/restauro concluído. O utilizador confirmou o site
  Kastle versão 1, navegação interna, F5 e Ctrl+F5 com apenas o peer B restaurado.
- Código local: `d68015e`, 199 testes e build aprovados. Mainnet desativada.
- Projeto Vercel: `kaspacellcloud`, equipa `bananalab360`, GitHub
  `bananaishere/kaspacellcloud`. Inspeção autenticada, sem alterações remotas.
- A versão de produção encontrada está READY e usa o commit `46891ad8` da
  branch `main`. Não contém estas alterações recentes. Não houve push, alteração
  de variáveis ou novo deploy nesta inspeção.

## Limites da configuração atual

O transporte direto usa WebSocket e o visualizador tem uma origem própria por
publicação. `VITE_API_URL` e `VITE_GATEWAY_URL` configuram o percurso REST
anterior; não transformam esse percurso no novo transporte P2P.

O modo público normal exige WSS no contexto HTTPS e recusa um visualizador
HTTP/localhost num build Vercel. Um deploy do frontend, por si só, não resolve
essa ligação. O modo normal precisa de peers WSS e de um domínio HTTPS isolado
por publicação. Não reutilizar a origem da carteira para executar sites enviados.

Para o primeiro ensaio privado neste computador, vale validar antes a alternativa
de acesso loopback no Chrome: a documentação atual do browser admite WebSockets
locais a partir de HTTPS mediante permissão do utilizador. O opt-in privado
descrito acima foi preparado após essa leitura confirmada. A opção é explícita, restrita
a Testnet-10, loopback literal/localhost, origem exata e identidade fixada, mantendo
o token de escrita privado. Requer ensaio real no navegador e um tratamento claro
da recusa da permissão. Não constitui compatibilidade garantida com todos os browsers.

Referência primária: [Chrome Local Network Access](https://developer.chrome.com/docs/modern-web-guidance/guides/security/local-network-access).

## Ordem do próximo ensaio

1. Preparar um preview separado, com commit exato e Mainnet desativada,
   preservando a produção existente.
2. Validar no navegador a ligação à identidade do peer, em leitura e sem carteira.
   Escolher e validar o percurso de transporte/visualizador antes de pagar.
3. Parar as cópias restauradas 6191/6192, retomar os dados originais 6091/6092
   e autorizar apenas a origem exata do preview. Nunca remover o marcador dos
   backups para os converter em nós de pagamentos.
4. Só depois da ligação e abertura verificadas, fazer CREATE em Testnet-10 com
   assinatura/envio pelo utilizador; confirmar recibo, nome, link e conteúdo.
5. Validar UPDATE no mesmo link, retoma após F5 e ausência de cobrança duplicada.
   Manter as regras de preços existentes, incluindo UPDATE por tamanho.

Os nós restaurados e o visualizador local não são um serviço público persistente.
O teste apenas neste computador não prova acesso a partir de outros dispositivos,
independência de máquinas/redes ou prontidão para Mainnet. Cofres no transporte
anterior não devem ser anunciados como migrados para o novo percurso P2P.
