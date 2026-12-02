# Endereços estáveis e UPDATE pago no percurso P2P

Atualização de 5 novembro 2026: a cadeia também aceita ROLLBACK para um manifesto
já pago e presente no próprio histórico, acrescentando uma revisão sem novo
pagamento. Ver [cópias e restauro](P2P_RESTORE.md) para o guião e limites atuais.

Implementado localmente em 4 novembro 2026. Esta etapa acrescenta um índice de
versões assinado ao percurso browser → WebSocket → peer, sem usar a API REST do
laboratório. Mainnet continua desativada. Os UPDATEs, rollback e Cofres do percurso
anterior continuam disponíveis com os respetivos dados e regras.

## Como testar com a extensão real

1. Abre `http://127.0.0.1:5191/` no Chrome com KasWare ou Kastle em **testnet-10**.
   Usa a mesma conta que criou a publicação P2P que pretendes gerir.
2. Em Apps ou Biblioteca, escolhe **Verificar recibo** numa publicação P2P já
   paga. Autoriza a ligação ao respetivo nó se necessário. Isto reutiliza o
   recibo; **não repitas o upload nem o pagamento original**.
3. No resumo confirmado, escolhe **Criar link estável com autoria**. Confere a
   revisão CREATE, nome, manifesto, Merkle root, autor e transação. **Assinar
   autoria e ativar versão** abre a assinatura de uma mensagem na extensão,
   sem novo pagamento. O botão de copiar passa a fornecer o link estável.
4. No cartão da publicação, escolhe **UPDATE** e seleciona o novo ficheiro ou o
   ZIP compilado. O nome e o endereço estável mantêm-se. A inspeção pública e
   o cálculo do preço continuam a aplicar-se; os bytes originais não são alterados.
5. Revê e assina o pagamento, confirma explicitamente o envio e verifica o
   recibo até pelo menos dez blocos. A assinatura da transação por si só não
   confirma nem ativa a versão.
6. Escolhe **Rever autorização do UPDATE** e assina a autorização do autor.
   Só esta operação, com o pagamento já confirmado, muda a versão ativa.
7. Abre o mesmo link estável que copiaste no passo 3. Confirma o novo conteúdo
   e o recarregamento de uma página interna. Se interromperes antes da autoria,
   retoma em **Pendentes**; o recibo pago é reutilizado.

O utilizador concluiu esta sequência no novo percurso para **Teste site P2P**
e confirmou usar **KasWare** neste ciclo de UPDATE e reabertura do recibo.
O deploy público, CREATE, UPDATE e retoma antes da autoria com **Kastle neste
transporte direto** também passaram, conforme o registo abaixo. A execução do
F5 no navegador com a extensão é evidência manual do utilizador; o agente
verificou os recibos/provas persistidos e a leitura no seu navegador.
Os testes Kastle do
laboratório anterior não são contabilizados como cobertura deste transporte.
O agente não assinou nem enviou tKAS.

### Ensaio real confirmado — 4 novembro 2026

- CREATE assinado, revisão 1, reutilizando o pagamento original do manifesto
  `081f043b0c2e4545d765c8dc4e3c0d7be9be34e2700144937e11e4ef6575ce3d`.
- UPDATE pago de **10 tKAS**, taxa de rede **0.021054 tKAS**, com 0.5 tKAS para
  a tesouraria e 9.5 tKAS para a pool. Transação:
  `85d9fbc50c5a928cefde4ce89fe10658b67c4f8e98ac8108c63d59e918caa4f4`.
- Novo manifesto:
  `f52ff454ec020ca2abc6ce5ac011741f4ac84f2dc69218b8af8e43211ef9231c`;
  Merkle root:
  `662ec45cdc26013b4503a8e862991bd992ae159c77458e7113372a0564da3825`.
- O registo persistido do nó indicava pagamento CONFIRMED, aceitação observada
  e 77 blocos no momento da consulta. A cadeia CREATE → UPDATE foi verificada
  criptograficamente, preservando o autor e a raiz original, agora na revisão 2.
- Um navegador de verificação abriu o link completo com a mesma origem estável,
  reconstruiu o ZIP e mostrou **UPDATE P2P · Versão 2**, CSS, imagem, módulos
  relativos, import dinâmico e JSON. `/dashboard` funcionou e manteve a versão 2
  depois de recarregar. O agente efetuou apenas leitura/verificação.

Para guardar/abrir noutro navegador, usar **Copiar link** na app: o link completo
`/_viewer/#…` inclui raiz, autor e peers. O endereço limpo `/` ou `/dashboard`
no browser já inicializado depende do cache/bootstrap dessa origem. Continua a
ser um endereço localhost, acessível apenas neste computador.

### Revisão 3 real: UPDATE concluído, interrupção manual ainda não testada

O utilizador confirmou que **não recarregou a dApp entre pagamento e autoria**.
Assim, este ensaio valida outro UPDATE completo e a reutilização do seu recibo
na ativação; não conta como teste manual de retoma de autoria após F5.
A frase «Retoma concluída» é texto estático do ficheiro de teste, não um estado
do protocolo nem prova de que o passo de recarregamento foi executado.

- Manifesto da revisão 3:
  `59339bbe489a9f1da34182dda03536818f01034458a44d43d60295280a166336`.
- Merkle root:
  `98f4e984c79979ecc0e90a2ca21abee6bb8a395922ca3c05bd3b0df897a05147`.
- Transação: `67376a77faf40d06a04b56ce652a82bdd4b0efae9706ed99d5c8033a7e8a6b61`;
  preço de 10 tKAS, taxa de rede de 0.021055 tKAS, divisão 0.5 / 9.5 tKAS.
- Antes da autoria, o nó guardava um único registo para a revisão 3, pagamento
  confirmado e versão ativa ainda na revisão 2. Depois da autoria, a cadeia
  assinada passou à revisão 3, associada ao mesmo ID de transação.
- A leitura real do mesmo link mostrou a versão 3 e os seus recursos. A rota
  `/dashboard` manteve-se funcional após recarregar o visualizador. Este reload
  do site publicado é distinto do reload da dApp durante o processo de UPDATE.

Depois de instruído a recarregar a dApp, voltar a ligar a mesma conta e verificar
o recibo em Apps, o utilizador apresentou novamente o resumo confirmado com o
mesmo manifesto, transação `67376a77…` e link estável. Confirmou usar **KasWare**
no ciclo e na reabertura após F5. Regista-se recuperação do recibo concluído,
sem relato de novo pedido de pagamento ou autoria. O agente não observou o F5
no navegador do utilizador; a validação manual inclui este relato e os IDs
persistidos, já verificados independentemente.

A interrupção KasWare entre pagamento e autoria continua pendente. O mesmo
cenário foi depois exercitado com Kastle, conforme a secção seguinte. Cofres
Kastle permanecem indisponíveis pelas razões já documentadas.

### Kastle: deploy público e CREATE assinados confirmados

No ciclo orientado com **Kastle em testnet-10**, o utilizador publicou «Teste
Kastle P2P» e enviou o endereço estável. O registo do nó foi verificado:

- Raiz original e manifesto da revisão 1:
  `86ba2ff97cc1c6facf2a6bf5a0d133c659d887077d9e938b95c80ab600ef2610`.
- Merkle root:
  `84255897f37a105fba7e3eb1a87e37b96ae1a04f4ac526c3c07cb89271e99c01`.
- Autor: `c2721fc960c783ab6c5e083eaa6bd5698713cfc9bb8a477908fd96ac8ee3869f`.
- Transação: `04b5512ae019d7ac774eae58f797c463a79732898fd403dc33f67a7524608c78`.
- Preço MICRO de 50 tKAS, taxa 0.004231 tKAS, com 2.5 para a tesouraria e 47.5
  para a pool. Recibo CONFIRMED com 14 blocos na consulta inicial.
- Verificação independente da assinatura da transação e da cadeia de autoria
  CREATE. O visualizador reconstruiu o ZIP e mostrou «Teste Kastle P2P · Versão 1»,
  com CSS, imagem, módulos relativos, import dinâmico e JSON.

### Kastle: UPDATE pago, retoma após F5 e ativação no mesmo link

O utilizador concluiu o pagamento da revisão 2 e recebeu instrução para parar
antes da autoria, fazer F5 na dApp, voltar a ligar a mesma conta Kastle e abrir
o pendente. Apresentou novamente o mesmo recibo confirmado e, depois, concluiu
a autoria e enviou o link estável. O F5 na extensão não foi observado diretamente
pelo agente; a sequência manual e os seguintes registos são a evidência do ensaio:

- Manifesto: `d2c84445a77afd64444028d105253383357f4d4f52c8f9690a3a793f0867196c`.
- Merkle root: `3e41a860475f9b1371c4a1be4749309e62189a481c2a4033c36e10af04baf547`.
- Transação: `91d6dcb24cb5311d180390291ee654b3153d5a077f15a1c69d1a9abf3d0088ab`.
- Preço de 10 tKAS, taxa 0.021059 tKAS, com 0.5 para a tesouraria e 9.5 para a pool.
- Antes da interrupção: recibo CONFIRMED com 13 blocos; um único registo para a
  revisão 2; índice ativo ainda na revisão 1.
- Depois da retoma: mesmo manifesto e transação, um único registo, confirmação
  atualizada para 531 blocos; índice ainda na revisão 1. O recibo foi reutilizado.
- Depois da autoria: cadeia CREATE → UPDATE válida, revisão 2 e transação
  idêntica às duas observações anteriores. A assinatura da transação foi
  verificada independentemente com o SDK. Não se observou outro pagamento
  registado no nó para esta revisão.
- O mesmo link estável abriu «Teste Kastle P2P · Versão 2» no visualizador,
  com CSS, imagem, módulos relativos, import dinâmico e JSON verificados.

O agente preparou apenas os ficheiros de teste e efetuou verificações de
leitura. As assinaturas e o envio testnet foram feitos pelo utilizador.

### Cobertura manual deste transporte

| Cenário | KasWare | Kastle |
| --- | --- | --- |
| Deploy público pago e CREATE de link estável | Passou | Passou |
| UPDATE pago e ativação mantendo o link | Passou | Passou |
| Reabrir recibo já concluído após F5 | Passou | Ainda não registado separadamente |
| Interromper após pagamento, fazer F5 e retomar antes da autoria | Ainda não executado | Passou conforme sequência manual relatada |

Esta cobertura não valida distribuição entre novos peers, WAN, admissão pública,
rollback no transporte direto ou Mainnet. As limitações dessas etapas permanecem.

## Preços preservados

Deploy mantém os escalões existentes. UPDATE usa o tamanho do novo ficheiro:

| Tamanho do UPDATE | Preço |
| --- | --- |
| Até 100 MiB | 10 tKAS |
| Acima de 100 até 500 MiB | 50 tKAS |
| Acima de 500 MiB até 1 GiB | 100 tKAS |
| Acima de 1 até 2 GiB | 150 tKAS |
| Acima de 2 até 5 GiB | +50 tKAS por GiB adicional iniciado |

Mantêm-se 90% para a pool e 10% para a tesouraria testnet configurada, com taxa
de rede separada. O pagamento de UPDATE inclui o identificador da aplicação,
raiz original, versão anterior, autor e revisão seguinte no payload verificado.
O peer calcula o contexto e verifica o pagamento independentemente do browser.

## Prova de autoria e persistência

O formato `cellcloud-peer-head` é uma cadeia de mensagens KIP-5/Schnorr. Cada
registo assina rede, operação, nome, raiz original, Merkle original, manifesto
e Merkle novos, autor, revisão, transação, timestamp, validade, nonce e hash da
prova anterior. CREATE inicia na revisão 1; UPDATE exige o mesmo autor, nome,
origem e revisão anterior. O timestamp não decide conflitos: a cadeia válida
e a sequência têm de corresponder integralmente.

O peer só aceita a autorização depois de guardar todas as células e confirmar
o pagamento correspondente. O índice é escrito atomicamente, com fsync quando
suportado, em `<data>/<network>/heads/<rootManifestId>.json`. No arranque verifica
novamente as assinaturas, a sequência e a ligação aos manifestos/recibos guardados.
Uma repetição da mesma prova é idempotente. Uma prova alterada ou um ramo
concorrente não substitui silenciosamente a versão ativa.

O recibo e o índice continuam separados: confirmar um pagamento não muda o
índice; uma interrupção depois de pagar não pede outra transação. Se a resposta
de ativação se perder, a retoma recupera a cadeia já persistida. Os metadados
locais do browser não incluem assinaturas de transação, token de upload,
passwords ou fatores do Cofre.

## Leitura, isolamento e versão antiga

O link estável contém a raiz original, chave pública do autor e peers com
identidades fixadas. A origem isolada é `tn10-a-<128 bits da raiz>.viewer…`;
os links imutáveis anteriores mantêm `tn10-<128 bits do manifesto>.viewer…`.
A raiz completa de 256 bits é verificada. O nome no fragmento é informativo.

O visualizador verifica as assinaturas e toda a ancestralidade antes de escolher
o manifesto. Verifica depois o autor, Merkle root e transação associados à
publicação, reconstruindo os bytes como antes. Entre respostas válidas da mesma
cadeia escolhe a revisão mais elevada; ramos divergentes são sinalizados.
O cache guarda a prova da revisão mais elevada já observada e recusa regressões
com `VERSION_CONSISTENCY_ERROR`.

Cada nova navegação/recarregamento de um site estável passa pela resolução da
cadeia antes de servir os recursos. A rota interna e query string são preservadas.
Uma autorização de navegação única evita ciclos no Service Worker; só o bootstrap
isolado pode solicitá-la. Conteúdo antigo não é servido silenciosamente quando
a resolução atual falha. Os links imutáveis mantêm o comportamento anterior.

## Ensaios realizados e limites desta etapa

Ensaios automatizados usam chaves públicas de fixture sem fundos e RPC simulado:
CREATE, UPDATE com pagamento, preços/95–5, autoria diferente, assinatura alterada,
ancestralidade, concorrência, repetição, retoma após resposta perdida, expiração
histórica, reinício e falha de RPC. O visualizador é uma ligação de leitura;
mesmo com token não pode escrever a partir da sua origem.

No navegador, uma fixture isolada abriu a revisão 1, mudou para a revisão 2 no
mesmo endereço, navegou para `/dashboard`, recusou uma resposta antiga com
`VERSION_CONSISTENCY_ERROR` e recuperou a revisão 2 após restaurar o nó. A
interface foi verificada em PT/EN, incluindo UPDATE de HTML pequeno a 10 tKAS.
Estes resultados não são pagamentos reais nem uma auditoria de segurança.

Fecho local: **172 testes aprovados**, build de produção concluída e verificação
do snapshot Git de **284 ficheiros**, sem caminhos privados nem padrões de
credenciais reconhecidos. O nó local foi reiniciado com a mesma identidade e
o armazenamento existente; os processos de fixture foram encerrados.

Replicação WebSocket foi acrescentada na etapa seguinte: ver
[dois peers, verificação independente e failover](PEER_REPLICATION.md).

Limites explícitos:

- Ingestão por peer operador com token e replicação entre vizinhos explicitamente
  configurados; não foi ativada admissão pública de armazenamento.
- Até 128 revisões por aplicação e 128 aplicações no índice desta implementação.
  O limite de revisões é recusado antes de preparar o próximo UPDATE.
- A reserva de uma revisão impede iniciar outro ficheiro para a mesma revisão:
  retoma o upload/recibo existente. Não existe ainda um cancelamento remoto de
  reservas STAGED; não apagues os dados do nó para contornar esta situação.
- Um manifesto já existente no peer não é cobrado de novo como outro UPDATE.
  Rollback para bytes históricos já guardados continua no percurso antigo;
  a reserva/pagamento separado para rollback no transporte direto fica pendente.
- Não há importação automática dos índices do laboratório REST anterior.
  A reconciliação entre peers WebSocket foi implementada posteriormente e
  tem as suas próprias garantias e limitações documentadas acima.
- A maior revisão conhecida é a maior que os peers consultados conseguem provar.
  Um browser novo não consegue descobrir uma revisão ocultada por todos os peers;
  não existe ainda um consenso global ou serviço de disponibilidade verificável.
  A proteção local contra regressão pressupõe conservar o cache: o código do
  próprio site tem acesso ao armazenamento da sua origem e pode apagá-lo.
- Os recibos confirmados são estado observado pelo RPC do peer; indisponibilidade
  e pruning prolongado continuam a limitar novas verificações. Os bytes estão
  nos peers CellCloud, não guardados integralmente na Kaspa L1.
- A publicação pública Cloudflare ainda necessita de viewer HTTPS isolado e peer WSS
  acessíveis. Localhost continua restrito a este computador. Nenhuma publicação
  GitHub/Cloudflare ou ativação Mainnet foi feita por esta etapa.
