# Verificação local — 1 novembro 2026

> Nota: as entradas históricas abaixo registam a divisão 95/5 então ativa. A
> divisão atual é **90% pool / 10% plataforma**; ver [ECONOMICS.md](ECONOMICS.md).

## Reorientação para UX local e carteira — 2 novembro 2026

- Preparação de VPS cancelada; plano privado `plan-juOUwL` marcado como cancelado.
  O instalador Ubuntu iniciado mas não publicado foi retirado. Nenhuma execução
  --apply, instalação, certificado, firewall externa ou VM foi criada.
- Deploy guarda/verifica e encaminha o mesmo manifesto para a revisão testnet,
  sem nova escolha manual da publicação. Preparação não assina nem envia.
  Assinatura na extensão e transmissão explícita continuam separadas e humanas.
- Link associado ao recibo exige confirmação RPC atual, manifesto correspondente
  e origem imutável válida. Pré-visualização anterior ao pagamento é identificada;
  não se implementou um paywall nem hospedagem dos bytes na blockchain.
- Encontrado 409 de manutenção na inspeção real do ZIP. Espera limitada aplicada
  apenas a 409 pre-operation de inspeção/upload. Timeouts, falhas de rede, pedidos
  de assinatura e transmissão de pagamentos não são repetidos automaticamente.
- Bateria final: 83/83 aprovados; build concluído. PT/EN e light/dark revistos no
  navegador. ZIP de 723 bytes selecionou MICRO, 50 KAS de teste, 47,5/2,5.
- Preflight em leitura: seis nós online, RPC testnet-10, destinos e envio explícito
  configurados. Fixture e logs: `.local/local-testnet/1793644505835/`.
- Recibo anterior Kastle observado confirmado no RPC; novo link abriu Drive.
  ZIP original reconstruído: 520040 bytes, SHA-256 igual ao esperado. Isto não é
  um novo pagamento: zero assinaturas, drafts de pagamento ou envios reais nesta
  preparação. A nova assinatura/envio aguarda o utilizador no Chrome com extensão.

## Configurações externas em standby — 2 novembro 2026

- `scripts/prepare-external-lab.mjs` criou `.local/external-standby/plan-juOUwL`
  com planos distintos: Etapa 1 (cinco nós locais/um remoto) e Etapa 2 (três locais/
  três remotos, 15+15 posições). Env/config de 5191 e o seu supervisor não alterados.
- Tokens exclusivos por nó/coordenador, dados isolados, RPC/pagamentos desligados
  e escrita estrita inicial. Credenciais apenas em ficheiros privados excluídos;
  metadados do plano não as contêm. Nenhum serviço desse plano foi iniciado.
- Modelos HTTPS preservam Authorization/Origin, sem bypass de TLS ou CORS.
  Hostnames de espera e certificados ainda por aprovisionar; não foi executado
  nginx -t nem handshake externo. Referências oficiais no guia de teste externo.
- 78/78 testes aprovados e build concluído. O teste novo valida IDs, tokens,
  TLS configurado, separação de dados e mapeamento, não conectividade WAN.
- Estado: preparação de código/configurações concluída e em standby. Aguardam-se
  máquina externa, IP/hostname, DNS/certificado e execução da matriz de falhas.
  Não se regista garantia de prontidão total nem ensaio externo aprovado.

## Preparação da campanha externa — 2 novembro 2026

- Estado consolidado na documentação a partir do código `de209d0`: 77 testes
  locais e build aprovados. Esta atualização altera apenas documentação.
- Guia EXTERNAL_NODE_TEST.md define versão/cópia limpa, nó 5 HTTPS, autenticação,
  laboratório separado em 5192/6420/6421, dados descartáveis, matriz de falhas e
  critérios de evidência. A segunda etapa distribui os papéis em dois grupos de três.
- Limites documentados: cinco posições num nó não bastam para reconstruir;
  Dual Gateway/router atuais são loopback; imagem Docker básica não inclui a
  sincronização de autoria; fonte remota GitHub pode não refletir commits locais.
- Nenhuma máquina externa foi ligada, nenhum token foi criado, nenhuma porta foi
  exposta e nenhum ensaio externo foi marcado como aprovado nesta preparação.
  O laboratório 5191 mantém a sua configuração.

## Escrita degradada e reparação persistente — 2 novembro 2026

- Modo opt-in; modo estrito e IDs dos manifestos preservados. Quórum de escrita
  exige 10 posições relidas por stripe e duas cópias verificadas do manifesto.
- B desligado antes de dois ZIPs novos. CREATE e UPDATE assinados no fixture,
  com 15 posições por stripe e três manifestos; site e ZIP original exato legíveis.
- Reinício de A preservou duas reservas. Ao regressar B, a manutenção automática
  reparou 58 células físicas nesta execução. Todas as posições e manifestos dos
  dois conteúdos foram verificados e a fila ficou vazia. Sem repair manual.
- Com A desligado após reparação, B serviu o site atualizado e ZIP original.
- Testes negativos: cinco posições, ACKs inválidos, um só manifesto, nove
  posições na segunda stripe e falha de escrita da reserva. Limiar exato de dez
  posições passou. Falhas parciais mantêm reparação pendente.
- Bateria final: 77/77 aprovados; build aprovado. Na primeira execução, um teste
  existente de carteira recusou uma validade temporal; passou isoladamente e a
  bateria completa voltou a passar, sem alterações na lógica de carteiras.
- Evidência privada: `.local/degraded-writes/run-anJihG/result.json` e logs A/B.
  Zero RPCs blockchain e zero transações. Processos do ensaio terminados; 5191
  não foi reconfigurado. Ver [política e limites](DEGRADED_WRITES.md).

## Reconciliação pós-partição — 2 novembro 2026

- Troca de cabeçalhos por HTTP autenticado e descarga/verificação da cadeia
  completa quando o hash difere. Cabeçalhos são pistas, não autorização de adoção.
- Ambos os processos mantidos ligados, com ligações cruzadas bloqueadas por
  relays locais. A ativou v1.2 com UPDATE revisão 3 enquanto B manteve revisão 2;
  a entrega a B ficou pendente (3/6). Conteúdo preparado antes do isolamento.
- Após reconectar, sem copiar diário ou chamar repair manual, B verificou a
  extensão e recuperou 11 células e três manifestos. Só depois guardou o índice
  ativo. Hashes e leitura da v1.2 pelo gateway B confirmados.
- Reinício, failover e rollback posteriores passaram. Quatro provas persistentes
  verificadas; um router novo recuperou a revisão 4 através dos nós de B.
- Timestamps assinados regressivos recusados. Forks continuam bloqueados, mesmo
  com data mais recente. Falha de recuperação impede ativar o novo índice.
- 72/72 testes aprovados; build aprovado. Evidência privada em
  `lab/.local/two-instances-98ziOQ/result.json` e logs A/B adjacentes. Zero RPCs
  blockchain e zero transações; processos de teste terminados.
- Mantêm-se os limites de escritor único, âncora inicial, ausência de quórum e
  falta de prova de atualidade global durante partições. Não se habilitou upload
  degradado nem operação mainnet.

## Propagação de autoria entre instâncias — 2 novembro 2026

- Após CREATE/UPDATE persistido, propagação automática aos seis nós autenticados.
  Cada destinatário verifica assinaturas, cadeia de revisões, manifesto e Merkle
  root antes de guardar e atualizar o índice. Retentativa de entrega usa o mesmo
  diário persistente, não uma assinatura ou transação financeira nova.
- Gateway B iniciado com a criação; o seu índice mudou em segundo plano para
  revisão 2 após UPDATE em A, antes de qualquer failover ou nova cópia do diário.
  Seis confirmações de entrega. Assinatura adulterada recusada pelos seis nós.
- Replay idêntico aceite sem nova versão; regressão recusada. Reinício de B
  preservou a autoria e recuperou os dados após reparação de manifesto/célula.
- Rollback como UPDATE revisão 3 propagado automaticamente. Com A desligado,
  um router novo, com apenas a âncora inicial e sem histórico, recuperou a revisão
  3 dos nós de B e serviu os bytes corretos pelo gateway B.
- Testes negativos: provas forjadas, predecessor em falta, falha de persistência,
  peer indisponível e duas cadeias válidas incompatíveis. O último caso produz
  alarme persistente e bloqueia a réplica mesmo após reinício.
- Bateria completa: 69/69 aprovados; build aprovado. Evidência privada em
  `lab/.local/two-instances-K5gJRy/result.json` e logs A/B adjacentes.
  Zero ligações blockchain e transações; processos do ensaio terminados.
- Esta propagação push/pull usa peers configurados e um escritor por namespace.
  Não é consenso de quórum nem prova de atualidade global durante partições.
  Os limites antigos de cópia manual nas secções seguintes são históricos;
  ver [propagação de autoria](OWNERSHIP_SYNC.md) para o comportamento atual.

## Dual Gateway com failover — 2 novembro 2026

- Gateway A 8001, B 8002, router no supervisor 8000. Seis nós mantidos.
- B usa cache própria e snapshot de autoria com hash provisionado, verificado
  criptograficamente. Não oferece APIs de gestão, assinatura ou pagamentos.
- Com A terminado e cache B apagada, B reconstruiu o ficheiro exato usando os
  seus três nós. O mesmo pedido pela entrada mudou automaticamente de A para B,
  com `X-CellCloud-Gateway: B` e manifesto esperado. Após reiniciar A voltou a A.
- Depois de rollback assinado, o router verificou o novo estado. Com A parado,
  rejeitou a versão anterior de B: HTTP 503, `VERSION_CONSISTENCY_ERROR`, log
  `STALE_GATEWAY_VERSION`. Prova adulterada com hash recalculado também recusada.
- Healthcheck passivo por pedido, timeout e falhas HTTP, HEAD/Range e bloqueio
  de escrita testados. Bateria completa: 65/65 aprovados; build aprovado.
- Evidência: `lab/.local/two-instances-71OaFL/result.json` e logs A/B adjacentes.
  Zero ligações blockchain e zero transações. Processos de teste terminados.
- Limites: estado assinado transferido explicitamente, sem sincronização contínua;
  router e hardware ainda são pontos de falha. As conclusões de ausência de
  failover nas secções históricas abaixo referem-se à implementação anterior.
  Ver [procedimento e limites atuais](ISOLATED_INSTANCES.md).

## Precisão do ensaio de duas instâncias — 2 novembro 2026

- Mapeamento explícito `data_node_a` → Nós 01–03, portas 6251–6253;
  `data_node_b` → Nós 04–06, portas 6254–6256. Cada execução usa um diretório
  privado novo, sem tocar no laboratório 5191.
- Processo B terminado com uma reconstrução já em curso, usando uma barreira
  determinística exclusiva do runner antes do transporte das células de B.
  Leituras HTTP reais falharam e A recuperou o SHA-256 exato do conteúdo.
- Após reiniciar B, a chave `author_pubkey` foi conferida na aplicação e no
  manifesto persistido num nó de B. Reparação e rollback continuaram aprovados.
- Logs separados em `data_node_a/process.log` e `data_node_b/process.log`, com
  datas, PIDs, saídas dos nós, falha, reconstrução e reinício. Credenciais não
  aparecem nos logs; essa ausência é também verificada pelo teste.
- Recuperação de recibos com terminação forçada repetida com sucesso. Mantidos
  os hashes e a reserva, sem novas chamadas ao pagamento.
- Bateria completa: 63/63 aprovados; build aprovado. Evidência desta execução:
  `lab/.local/two-instances-3uEVxK/result.json` e logs adjacentes, privados.
- Os processos descartáveis terminam no fim. O gateway continua dependente de A;
  replicação entre endpoints HTTP não equivale a descoberta P2P ou independência
  de hardware. Ver [limites e procedimento](ISOLATED_INSTANCES.md).

## Recuperação de recibos e duas instâncias — 2 novembro 2026

- `pnpm test`: 63 testes aprovados. A execução restrita encontrou EACCES nas
  ligações locais; a bateria completa passou com permissão para os sockets de teste.
- Build aprovado. Interface de recibos revista em PT/EN e dark/light.
- Recibos: migração da janela antiga, sete dias simulados de indisponibilidade,
  processo terminado à força, backoff persistente, confirmação separada do
  histórico, reorganizações, concorrência e falha de escrita depois de submit.
  Nenhum teste de recuperação chama preparar, assinar ou transmitir pagamentos.
- Duas instâncias OS com três nós lógicos cada, mantendo os seis papéis e células
  de 128 KiB. Gateway recuperou bytes e manifesto com B desligado. No regresso,
  célula e manifesto apagados no fixture foram reparados e verificados por hash.
  A reiniciou preservando UPDATE e provas; rollback assinado resultou em revisão 3.
  Credenciais anónimas/cruzadas e assinatura de outro autor foram rejeitadas.
- O gateway está alojado em A: parar A tornou-o indisponível, enquanto B continuou
  acessível. Não se demonstrou failover de gateway nem independência de hardware.
- Laboratório 5191 reiniciado após backup verificado de 638 ficheiros. Restauro
  numa pasta isolada recuperou 2 aplicações, 6 provas, 8 publicações, 21 ficheiros,
  4 ZIPs originais e 2 recibos, inclusive com quatro nós desligados; zero RPCs.
- Os dois recibos reais foram conservados e o motor retomou a consulta RPC.
  O recibo Kastle foi observado confirmado com 1441 blocos após o aceitante.
  Oito verificações de repetição passaram: zero novos recibos, pedidos de carteira
  ou transmissões. Evidências privadas em `.local/review`, `.local/restore-tests`
  e `lab/.local/two-instances-*/result.json`, excluídas do Git.

Limites: RPC podado/limite de 20 000 blocos pode impedir reverificação antiga;
histórico de transições limitado a 64 entradas, última confirmação preservada à
parte. Um escritor por diretório. Mainnet continua bloqueada. Ver
[recibos](RECEIPT_RECOVERY.md), [instâncias](ISOLATED_INSTANCES.md) e
[critérios mainnet](MAINNET_READINESS.md).

## Fecho do código local — 2 novembro 2026

- adm-zip fixado em 0.6.1 e lockfile atualizado. A auditoria de dependências de
  produção deixou de reportar os oito avisos da versão anterior. O mesmo limiar
  passa a ser verificado na CI; isto não equivale a uma auditoria completa do código.
- Regressão adicionada: cabeçalhos que declaram cerca de 4 GiB e tamanho zero com
  conteúdo descomprimido real são recusados. O arquivo válido de referência continua legível.
- Snapshot extraído de staging para diretório novo, sem node_modules, dados privados
  ou ficheiros .env locais. Instalação offline com lockfile, 55 testes e build aprovados
  nessa cópia limpa. Auditor de staging: 137 ficheiros, sem caminhos privados/gerados
  nem padrões reconhecidos de credenciais; fixture original e SDK com hashes preservados.
- App 5191 reiniciada com a dependência corrigida e a configuração testnet existente.
  Duas aplicações, seis provas e dois recibos preservados; reconstrução verificada
  das oito publicações e dos quatro ZIPs originais. Verificação de repetição passou
  novamente com oito recusas e zero pedidos de assinatura/broadcast.
- Apenas um computador disponível, confirmado pelo utilizador. Testes entre máquinas,
  backup externo e revisão independente continuam pendentes; ver MAINNET_READINESS.md.
- Não houve push ou novo deploy; a consulta remota de Git foi recusada nesta execução.

## Proteção contra repetição — verificação real local

`node scripts/verify-duplicate-payments.mjs` testou as duas publicações pagas,
usando para cada uma a carteira registada no respetivo recibo:

- O escalão correto devolveu `PAYMENT_ALREADY_TRACKED` e identificou a transação original.
- STANDARD e HEAVY foram recusados por não corresponderem ao tamanho dos manifestos MICRO.
- UPDATE permaneceu bloqueado. Mudar o escalão não permitiu criar nova revisão.
- Oito verificações aprovadas, zero pedidos à carteira, zero chamadas de broadcast
  e os mesmos dois recibos antes/depois. Nenhum novo pagamento foi preparado ou enviado.

Esta proteção identifica o par carteira pagadora / manifesto; não é uma proibição
global de outra carteira pagar o mesmo conteúdo. A recuperação dos dois recibos
num backup isolado também preservou a consulta de intenção existente.

## Pagamentos reais no fluxo reorganizado — 2 novembro

- KasWare: pagamento MICRO de 50 KAS testnet, taxa 0,004218 KAS, manifesto
  `f771d5d779c1c57bf64170afd4b21899e127e86784063ee80fd9cdb090d35b4c`.
  Transação `966ed7bc918555d6e43a2cd73f1bc37ab41ae10093270999886c714c55648c42`,
  confirmada por consulta independente ao RPC (143 / 10 blocos na verificação).
- Kastle: pagamento MICRO de 50 KAS testnet, taxa 0,004213 KAS, manifesto
  `616309ef136c5d51198e594ba6527183791b7a6b846676353b6e49717ae567c8`.
  Transação `5fe4fbe96dc2479a92c029aebaf7b122059adafb0cdaf063d95f77d132f9183d`,
  confirmada por consulta independente ao RPC (267 / 10 blocos na verificação).
- Ambos passaram por revisão, assinatura sem envio e envio explícito feito pelo
  utilizador. Divisão 5% tesouraria / 95% pool. Nenhum envio foi repetido pelo agente.
- Novo backup verificado: 638 ficheiros / 76 231 472 bytes. Restauro isolado preservou
  2 aplicações, 6 provas, 8 publicações, 21 ficheiros, 4 ZIPs originais e os 2 recibos.
  Reconstrução repetida com quatro nós desligados; zero ligações blockchain no restauro.
- Esta evidência confirma o fluxo testnet local, não retenção permanente, remuneração
  automática dos nós, UPDATE pago ou prontidão mainnet.

## Estado atual — continuação local em 5191

- 54 testes aprovados e compilação aprovada, incluindo os estados do novo seletor
  e o transporte intacto do manifesto pela ponte opcional.
- A ponte e o laboratório separado da Cloudflare foram encerrados a pedido do utilizador.
  Não foi efetuado push nem novo deploy nesta fase de revisão visual.
- Reinício de 5191 com `--payments`: duas aplicações, oito publicações e seis provas
  preservadas. Novo backup verificado com 637 ficheiros / 76 228 923 bytes.
- RPC consultado sem transação: HTTP 200, testnet-10, sincronizado, destinos válidos.
  Envio controlado disponível; nenhuma transação foi preparada, assinada ou enviada
  pela ativação. UPDATE pago e mainnet permanecem bloqueados.
- Rótulos e avisos repetidos foram retirados da interface operacional; a indicação
  TESTNET-10 na barra lateral e as confirmações financeiras mantêm-se.

## Candidato de publicação — 2 novembro

- Seletor de carteira integrado com cartões KasWare/Kastle, estado da ligação,
  conta/rede e ação de desligar. Centrado na área útil do ecrã; foco regressa ao
  botão do topo ao fechar. Verificado em PT/EN, dark/light e 390 px sem overflow.
- As variantes de extensões disponíveis, não detetadas, conta ligada e operação
  pendente são verificadas nos testes de interface. Nenhum provider foi injetado no navegador.
- Menu Deploy nos dois idiomas; textos descrevem uma nuvem de células com conteúdo
  verificável. Ficheiros ficam nos nós; o compromisso do manifesto pode ser incluído
  numa transação Kaspa testnet. Não é anunciado armazenamento de ficheiros on-chain.
- Laboratório público preparado com dados e domínio de assinatura próprios, preservando
  5190 e 5191. Ponte autenticada com expiração de duas horas; broadcast e mainnet bloqueados.
- Falta confirmar assinatura real no novo domínio com a extensão do utilizador após
  a publicação. Os ciclos nativos locais anteriores permanecem a evidência de autoria.

## 2 novembro: fluxo guiado e navegação

- Suite completa: 53 testes aprovados; compilação aprovada. Os testes focados de
  interface/rascunhos passaram novamente após as últimas traduções.
- Nova publicação reúne nome, armazenamento, revisão e consentimento. Biblioteca
  reúne cartões com versões; conta e consulta de saldo/rede ficam na Visão geral.
  Pagamentos testnet e recibos têm página própria. O seletor do topo não muda de página.
- No navegador: nome preservado ao abrir/fechar seletor, rascunho guardado após reload,
  retoma sem upload e remoção só de metadados locais. Nenhuma assinatura foi simulada
  nem pedida automaticamente; as aplicações reais anteriores mantêm as seis provas.
- Biblioteca revista em PT/EN, light/dark e 390 px, sem overflow horizontal. A largura
  foi restaurada. Botões de gestão recusam conta errada/mainnet nos testes de interface.
- UPDATE mostra 10 KAS como preço previsto; pagamento UPDATE permanece bloqueado.
  Falta repetir o fluxo reorganizado com as extensões reais e revisão do utilizador.
- Alterações continuam locais, ainda sem publicação GitHub/Cloudflare.
  Ver [fluxo e limites dos rascunhos](PUBLICATION_WORKFLOW.md).

## Estado atual: autoria nativa, Drive e restauro

Correção de concorrência: `OPERATION_IN_PROGRESS` também era emitido pelo
armazenamento durante manutenção e estava a ser apresentado como erro da carteira.
O serviço passa a emitir `STORAGE_OPERATION_IN_PROGRESS`; o frontend distingue a
origem, incluindo respostas de backends antigos. Desafios e autorizações podem
decorrer durante reparação de células, mantendo exclusão entre operações de primeiro
plano e a fila de gravação do diário de autoria. Teste determinístico cobre o cenário.
Após reiniciar 5191, as quatro provas foram preservadas e um desafio UPDATE KasWare
de revisão 2 respondeu HTTP 200 com manutenção ativa, sem assinar nem aplicar a versão.

- `pnpm test`: 49 testes aprovados, zero falhas; `pnpm build` aprovado. Inclui
  espera limitada para consultas a carteira ocupada, sem repetir assinaturas.
- CREATE real KasWare e Kastle: duas provas KIP-5 novamente verificadas pelo SDK,
  dois endereços estáveis HTTP 200 com os manifestos esperados.
- KasWare e Kastle CREATE, UPDATE e rollback reais confirmados independentemente:
  ambas na revisão 3, seis provas totais verificadas pelo SDK, os dois endereços
  estáveis HTTP 200 novamente nos respetivos manifestos originais. Sem pagamentos.
- Backup isolado: 637 ficheiros, 76 228 923 bytes; restauro verificou 2 aplicações
  assinadas, 6 provas, 8 publicações, 21 ficheiros e 4 ZIPs originais. Reconstrução
  repetida com quatro nós desligados; zero ligações blockchain.
- Drive: ZIP sem index na raiz, ficheiros genéricos, download exato, PT/EN,
  MIME/anexos, intervalos de bytes, reinício e restauro cobertos por testes.
  Download real pelo navegador comparado por SHA-256; ver DRIVE_MODE.md.
- GitHub/Cloudflare já tiveram publicação do piloto anterior. Estas novas alterações
  estão locais na branch de desenvolvimento. A ponte temporária anterior expirou.
- Mainnet e UPDATE pago permanecem bloqueados. Faltam nós independentes persistentes,
  ensaio de restauro fora desta máquina e revisão de segurança antes de dinheiro real.

As secções seguintes são o histórico de verificações anteriores; os estados antigos
de publicação, pagamentos e integração de carteira não substituem o estado acima.

## Estado mais recente: interface integrada e preparação GitHub

- `pnpm test`: **43 testes aprovados**, zero falhas; `pnpm build` aprovado. As secções seguintes conservam o histórico de verificações anteriores e não substituem este estado.
- A app funcional usa o visual aprovado: landing isolada, entrada no Overview, navegação lateral, título maior, fonte monoespaçada uniforme, formas próprias dos dois temas e logo Kaspa junto à cotação.
- Teste real pelo navegador integrado: Banana Arcade carregado no seletor, MICRO recomendado, publicação local concluída e mesmo manifesto `87970df486a1ad24d05502c14e48f115dba461d573e7960ccf61288180e2fa69`. Sem assinatura/envio nesta verificação e sem alterar o endereço estável.
- ZIP de 6245 bytes com conteúdo expandido de 6 MiB: STANDARD automático. Redução manual para MICRO mostra excesso de 1 MiB, recomenda STANDARD e bloqueia publicação.
- PT/EN verificados nos controlos reais; os testes de tradução mantêm IDs, endereços e montantes intactos e distinguem assinatura de envio explícito. Erros técnicos desconhecidos do backend podem aparecer no idioma original.
- Seletor real de carteira aberto pelo botão fixo; ausência de extensões corretamente apresentada no browser integrado. As assinaturas reais anteriores KasWare e Kastle permanecem a evidência de pagamento, sem repetir transferências.
- Light a 390 px: Overview e formulário real sem overflow horizontal; menu abre, navega e fecha. O viewport foi reposto.
- Backup persistente real: 75 ficheiros / 6 336 468 bytes restaurados para ambiente isolado; 1 aplicação estável, 2 publicações, 2 ficheiros e 2 recibos preservados. Leitura com 4 de 6 nós restaurados offline; zero ligações blockchain durante o restauro.
- Propriedade experimental testada com SDK: assinatura KIP-5 de CREATE/UPDATE, replay, concorrência, expiração e alterações do histórico. Não autoriza automaticamente aliases nem ativa pagamento UPDATE. Flag desativada por defeito.
- O envio para GitHub é separado dos testes. O workflow verifica código; não faz deploy Cloudflare. Mainnet permanece bloqueada.

## Fluxo verificado

Interface CellCloud → upload real → API → Reed–Solomon → seis nós em disco → reconstrução e SHA-256 → resposta de sucesso → link da aplicação. O Banana Arcade foi carregado pelo seletor de ficheiros da interface, publicado e associado a um endereço estável.

## Evidência

- `pnpm test`: 36 grupos aprovados, 0 falhas. Incluem ciclos de desligar/religar para ambas as carteiras, recuperação do registo assinado com nós HTTP reais e limites de upload nos valores exatos e um byte acima.
- O teste de API encerra e reinicia o backend inteiro; confirma que ambas as publicações e o apontador após rollback continuam disponíveis.
- `node lab/test/verify-http.mjs`: HTML e recursos de ZIP reconstruídos com SHA-256 idêntico; origens não autorizadas rejeitadas.
- `node scripts/benchmark.mjs`: 50 MiB (52 428 800 bytes), publicação em 2468 ms; recuperação em 958 ms com quatro dos seis nós desligados. Tempos desta máquina, não uma garantia de serviço remoto. O teste usa a camada de armazenamento, não representa um upload de 50 MiB pelo navegador.
- Banana Arcade original/cópia: SHA-256 `7285b0dceafd56cbe78c40b6865694a243af586749940d5dfb0105378f2e69cc`.
- Logótipo carregado e visível nos dois temas. Verificação a 390 px de viewport sem overflow horizontal; imagem com largura de 144 px na vista móvel. Viewport restaurado no fim.
- Exportação de código sem node_modules, dados .local ou .env privados; instalação offline com lockfile e compilação numa cópia limpa aprovadas.

## Limites e trabalho pendente

Não houve publicação no GitHub ou Cloudflare. Docker e HTTPS remoto ainda não foram testados; Docker não está disponível neste ambiente. Os nós correm na mesma máquina. Há adapter para endpoints independentes, reparação automática e conectores de carteira, mas não há descoberta P2P, contratos, pagamentos Kaspa confirmados nem PoR. A ligação às extensões reais foi confirmada pelo utilizador; assinatura real e RPC real continuam sem validação. A gestão remota do piloto é de operador único por token; falta propriedade/autorização por utilizador. Codec experimental sem auditoria externa. Heavy de 500 MB ainda fora do limite experimental de upload.

O frontend está preparado para publicação Cloudflare; funcionamento público de upload e leitura exige backend persistente HTTPS, DNS/TLS wildcard para o gateway e CORS configurado. As instruções estão em DEPLOYMENT.md.

## Nova verificação de rede e reparação

- `pnpm dev:network` iniciou seis nós autenticados por tokens distintos e a app na porta 5190, sem servidores externos.
- No navegador, Banana Arcade foi publicado através dessa app e recuperado pelo gateway 5581.
- Os testes independentes removem a cache de manifesto do coordenador, desligam quatro nós e recuperam a app com SHA-256 idêntico; com cinco desligados falham corretamente.
- O teste automático de regresso remove uma célula e uma réplica de manifesto de um nó desligado. A manutenção periódica repõe ambos quando regressa.
- `node scripts/demo-repair.mjs` introduziu um erro de um byte numa célula da cópia local Banana Arcade; o ciclo periódico reparou-a e a reconstrução devolveu o SHA-256 original. A app mostrou 1 célula reparada.
- Quota de um nó e idempotência de PUT testadas: objeto repetido não duplica espaço e novo objeto acima da quota devolve 507.
- SDK Kaspa 2.1.0 construiu e assinou apenas fixtures offline dos quatro preços; validou 95%/5%, massa/taxas, compromisso do manifesto e rejeição de alteração de saídas. Sem RPC, fundos reais ou broadcast.

## Conectores nativos

- Deteção de window.kasware e window.kastle, ambas ao mesmo tempo e após injeção tardia; sem substituir provedores.
- Métodos específicos das duas APIs e assinatura sem envio testados com doubles. Fallback para funções de envio proibido.
- Eventos e leitura de conta/rede invalidam revisões obsoletas; rejeições e capacidades ausentes falham de forma explícita.
- Verificador independente rejeita alteração de preço, destinos, inputs, payload, rede, prazo ou modo de assinatura.
- RPC simulado rejeita mainnet, nó não sincronizado, prazo excedido, UTXOs gastos/alterados e taxa desatualizada.
- API sem endpoint de broadcast; plano sem configuração não liga à blockchain.
- Painel de carteira verificado no preview: ausência de extensões apresentada corretamente e consola sem erros. Isto não comprova conexão às extensões reais.

## Retorno do utilizador e correção de reconexão

O utilizador confirmou ligação KasWare testnet-10, ligação Kastle e desligação, além de deploy local e endereço estável. O botão do cabeçalho foi corrigido para abrir um seletor modal em cada clique, mesmo estando já no painel. O seletor também abre após desligar. Abertura, fecho, reabertura e Escape foram verificados numa aba separada, com retorno de foco e sem erros de consola; a aba do teste do utilizador não foi recarregada.

A mensagem de publicação e o painel de versões esclarecem agora que estas operações ainda não são transações/registos assinados na Kaspa. Não houve teste de assinatura real nem envio de fundos.

## Recuperação de endereços estáveis

- Migração de versões antigas conserva UUID, histórico e destino após rollback.
- Perda das caches de versões e manifestos é recuperada em diretórios descartáveis a partir dos nós; o HTML reconstruído mantém os bytes esperados.
- Assinaturas adulteradas, históricos antigos e bifurcações são rejeitados. Os nós recusam substituir um histórico válido por um anterior.
- Três nós indisponíveis deixam a atualização pendente; repetir após recuperação confirma a mesma aplicação sem duplicá-la.
- Recuperação sem cache exige quatro réplicas concordantes. A tolerância de conteúdo a quatro nós desligados é um limiar diferente.
- Recuperação com chave pública funciona em leitura; novas alterações exigem a identidade privada do operador.

O laboratório 5190 foi reiniciado com autorização do utilizador e configuração testnet local. A migração do histórico real foi concluída, com seis réplicas confirmadas. O endereço estável e o manifesto atual de Teste Banana 1 foram preservados; o gateway devolveu HTTP 200 com conteúdo. Foi criado backup privado local da identidade em .local/backups (ainda no mesmo computador). Os testes de perda de caches usaram dados descartáveis.

## Seleção automática de escalões

Seleção de ficheiro acima do escalão muda automaticamente para Standard ou Heavy. Uma redução manual posterior mostra o excesso em MiB e bytes, recomenda o escalão e bloqueia o deploy. Micro/Standard/Heavy mantêm 5/50/500 MiB; o transporte experimental continua limitado a 50 MiB, também mostrado no alerta. UPDATE mantém o limite operacional de 50 MiB e não é convertido automaticamente num preço de publicação nova. Os ZIP continuam sujeitos a validação do tamanho expandido no backend.

A pedido do utilizador, a repartição passou a 95% P2P e 5% tesouraria no frontend, builder de testnet e verificador independente. Preços e endereço mainnet foram preservados. Rever planos novos após reiniciar o backend; planos da antiga divisão são rejeitados pelo verificador atualizado.

`node scripts/check-testnet-rpc.mjs` confirmou acesso real em leitura a testnet-10 (RPC 2.1.0 sincronizado, índice UTXO ativo). Nenhuma carteira foi consultada pelo script nem houve preparação, assinatura ou envio de transações reais. A assinatura com extensão aguarda endereço de pool válido; o endereço com zeros fornecido falhou checksum em dois verificadores.

## Ativação do teste de carteira

O segundo endereço de pool fornecido passou SDK e verificador independente. Backend reiniciado com RPC e destinos testnet ativos, seis nós online e broadcastEnabled=false/paymentsEnabled=false. O RPC confirmou testnet-10 sincronizada com índice UTXO. Nenhuma assinatura real foi pedida ou pagamento enviado nesta ativação; aguarda operação manual do utilizador na extensão.

## Correção de FEE_CAP_EXCEEDED

O RPC real devolveu feerate 100 sompi por unidade de massa. O código tratava esse valor como multiplicador da taxa mínima do SDK, que nesta fixture já era massa × 100. A correção usa max(taxa mínima SDK, massa × feerate RPC), tanto ao construir como ao rever. Fixture de uma entrada: massa 2828, taxa correta 282800 sompi (0,002828 KAS), anteriormente calculada como 28280000 sompi. O limite de 10000000 sompi (0,1 KAS) permanece intacto. Regressão cobre piso SDK, taxa RPC 100, aumento para 200, aumento posterior que invalida revisão e exceder legitimamente o teto com múltiplas entradas. Os 24 testes e build passaram; laboratório reiniciado com a correção, sem assinatura ou broadcast.

Referência do protocolo upstream: https://github.com/kaspanet/rusty-kaspa/blob/master/docs/toccata-guide.md.

## Verificação criptográfica sem envio

O utilizador reportou sucesso na assinatura real com verificação de formato e UTXOs, antes desta alteração. Foi acrescentado validateSignedPaymentSignatures: compara primeiro o plano guardado, injeta apenas as assinaturas recebidas e chama a verificação Schnorr nativa do SDK sem chaves. Scripts aceites continuam limitados a Schnorr padrão da conta do plano. Assinaturas de zeros, bytes alterados, replay de outro manifesto, troca de assinaturas entre inputs e falsificação do segundo input são rejeitados. Os quatro escalões e uma transação de dois inputs válidos passam. Assinatura inválida falha antes de consultar novamente RPC. 25 testes passaram. O teste com extensão desta nova etapa exige uma revisão nova; a assinatura anterior não foi retida. Broadcast e pagamentos continuam desativados.

Referência upstream: https://github.com/kaspanet/rusty-kaspa/blob/master/consensus/core/src/sign.rs (verify e calc_schnorr_signature_hash). Não foi implementado um algoritmo criptográfico próprio nem adicionada dependência.

## Envio controlado testnet

O utilizador reportou sucesso real da verificação criptográfica. Foi implementado o fluxo opcional de transmissão com confirmação explícita, recibo durável, reserva de inputs e proteção contra repetição. Os testes cobrem 31 grupos, sem submissão real. getSink/getVirtualChainFromBlock e resposta de IDs aceites foram consultados com sucesso no RPC público real em leitura. A confirmação exige ID aceite e profundidade de 10 blocos, com tratamento de reorganização e indisponibilidade. Limites e procedimento em TESTNET_SEND.md. O teste real de envio aguarda o clique do utilizador.

## Primeiro envio real confirmado — 1 novembro 2026

O utilizador executou na extensão a assinatura e confirmou o envio pelo painel de testnet-10. A consulta posterior do backend confirmou aceitação com 288 blocos de profundidade, acima dos 10 exigidos. Standard: 100 KAS de teste, 5 KAS tesouraria, 95 KAS pool e 0,002828 KAS de taxa. O recibo associa a transação ao manifesto Banana Arcade já publicado. ID, bloco aceitante e timestamp da evidência ficam em .local/evidence/testnet-payment-confirmed.json, excluídos do pacote de código. Não foi repetida a transmissão nesta verificação.

Isto valida o fluxo real de carteira → assinatura criptográfica → envio explícito → recibo persistente → aceitação observada no RPC testnet. Não constitui teste de mainnet, covenant de armazenamento, incentivos PoR ou garantia de finalidade.

## Correção final da seleção automática de planos

A cada novo ficheiro, o plano passa a ser o menor compatível, incluindo descida de Standard/Heavy para Micro. UPDATE mantém-se uma operação explícita. A política de limites foi centralizada em lab/lib/upload-policy.mjs, usada pelo frontend e backend. ZIP é inspecionado por /api/inspect sem criar publicação; o tamanho considerado é o maior entre arquivo e conteúdo expandido. O backend volta a calcular os limites no publish e mantém o teto experimental de 50 MiB.

32 testes e build aprovados. Verificação no navegador em aba separada: Banana Arcade com 54127 bytes selecionou Micro/50 KAS; ZIP de 6245 bytes com 6 MiB expandidos selecionou Standard/100 KAS. Escolha manual de Micro ficou bloqueada, com excesso de 1 MiB e ação rápida de mudança para Standard, que voltou a habilitar deploy. Sem erros de consola, sem publicação do fixture e sem novo pagamento. Evidência visual local: .local/review/plan-zip-standard.jpg. Critérios de saída de testnet/mainnet documentados em MAINNET_READINESS.md.

## Cobrança vinculada ao manifesto e candidato Git

O utilizador identificou KasWare como o provedor do pagamento real confirmado. O backend passou a exigir o menor escalão compatível com o tamanho persistido no manifesto. Metadados de tamanho de arquivo, quando maiores que o conteúdo, são incluídos no hash; manifestos HTML existentes mantêm o ID anterior. O verificador do navegador também compara operação, tamanho e plano. UPDATE é rejeitado antes de consultar RPC até existir autorização por propriedade de aplicação. Recibos legados bloqueiam novas cobranças por conta/manifesto independentemente do escalão.

36 testes e compilação aprovados. No backend ativo, Standard para a Banana Arcade foi recusado por incompatibilidade, UPDATE por falta de autorização e Micro como pagamento já registado; nenhum novo envio foi feito. A aplicação estável anterior ficou preservada.

Preparada publicação autónoma lab/fixtures/kastle-testnet.html com 1149 bytes, plano Micro e reconstrução verificada. ID e URL ficam em .local/review/kastle-publication.json. No navegador, o painel calculou Micro a partir desta publicação mesmo com Standard selecionado no deploy; UPDATE mostrou aviso e manteve a preparação bloqueada.

Git inicializado localmente e remote privado identificado; auditoria do staging aprovada, incluindo checksums do SDK e bytes originais da Banana Arcade. .gitattributes preserva esses artefactos sem conversão de linhas. Não foi feito push. Ciclo real Kastle pendente de ação do utilizador.

A cópia limpa extraída do staging Git passou instalação offline com lockfile, 36 testes e build. O HTML de teste Kastle abriu pelo gateway e o contador respondeu ao clique, sem erros de consola. Evidência visual local em .local/review/kastle-fixture-ready.jpg. Nenhum pagamento adicional foi efetuado.

## Ciclo real Kastle/Micro confirmado

Após a assinatura e o envio pelo utilizador, o recibo Micro foi consultado no backend e confirmado no RPC com 170 blocos de profundidade. Preço: 50 KAS de teste; tesouraria: 2,5 KAS; pool: 47,5 KAS; taxa: 0,004212 KAS. O recibo contém billing PUBLISH, tamanho de 1149 bytes e manifesto da aplicação de teste Kastle. O teste real cobre assim a segunda extensão e a cobrança pelo manifesto. Não houve repetição do envio. Foi corrigida a mensagem residual de assinatura sem envio que permanecia depois da transmissão.
