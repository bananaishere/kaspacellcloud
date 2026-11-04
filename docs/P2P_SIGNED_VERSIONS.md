# Endereços estáveis e UPDATE pago no percurso P2P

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

Esta sequência de extensão real ainda precisa de ser executada pelo utilizador
no novo percurso. Os ensaios antigos KasWare/Kastle não são contabilizados como
validação manual desta implementação nova. O agente não assinou nem enviou tKAS.

## Preços preservados

Deploy mantém os escalões existentes. UPDATE usa o tamanho do novo ficheiro:

| Tamanho do UPDATE | Preço |
| --- | --- |
| Até 100 MiB | 10 tKAS |
| Acima de 100 até 500 MiB | 50 tKAS |
| Acima de 500 MiB até 1 GiB | 100 tKAS |
| Acima de 1 até 2 GiB | 150 tKAS |
| Acima de 2 até 5 GiB | +50 tKAS por GiB adicional iniciado |

Mantêm-se 95% para a pool e 5% para a tesouraria testnet configurada, com taxa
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

Limites explícitos:

- Um peer operador com token; não foi ativada admissão pública de armazenamento.
- Até 128 revisões por aplicação e 128 aplicações no índice desta implementação.
  O limite de revisões é recusado antes de preparar o próximo UPDATE.
- A reserva de uma revisão impede iniciar outro ficheiro para a mesma revisão:
  retoma o upload/recibo existente. Não existe ainda um cancelamento remoto de
  reservas STAGED; não apagues os dados do nó para contornar esta situação.
- Um manifesto já existente no peer não é cobrado de novo como outro UPDATE.
  Rollback para bytes históricos já guardados continua no percurso antigo;
  a reserva/pagamento separado para rollback no transporte direto fica pendente.
- Não há importação automática dos índices do laboratório, gossip ou reconciliação
  entre novos peers WebSocket nesta etapa. Esses mecanismos antigos não são
  apresentados como se já estivessem neste transporte.
- A maior revisão conhecida é a maior que os peers consultados conseguem provar.
  Um browser novo não consegue descobrir uma revisão ocultada por todos os peers;
  não existe ainda um consenso global ou serviço de disponibilidade verificável.
  A proteção local contra regressão pressupõe conservar o cache: o código do
  próprio site tem acesso ao armazenamento da sua origem e pode apagá-lo.
- Os recibos confirmados são estado observado pelo RPC do peer; indisponibilidade
  e pruning prolongado continuam a limitar novas verificações. Os bytes estão
  nos peers CellCloud, não guardados integralmente na Kaspa L1.
- A publicação pública Vercel ainda necessita de viewer HTTPS isolado e peer WSS
  acessíveis. Localhost continua restrito a este computador. Nenhuma publicação
  GitHub/Vercel ou ativação Mainnet foi feita por esta etapa.
