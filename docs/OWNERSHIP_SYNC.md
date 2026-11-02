# Propagação automática do estado assinado

## Ativação local

`node scripts/verify-isolated-instances.mjs` configura e testa automaticamente
as duas instâncias. Não altera os dados nem os processos do laboratório 5191.

Para endpoints configurados manualmente, ativar
`CELLCLOUD_ENABLE_OWNERSHIP_SYNC=true` no coordenador e em cada nó. O coordenador
requer também autoria experimental, aliases assinados e `CELLCLOUD_NODES_FILE`.
Por defeito a funcionalidade está desligada. Bearer tokens e diretórios privados
continuam obrigatórios; não publicar a configuração privada no Git.

## Pacote e verificação

Um upload cria conteúdo imutável, mas só CREATE/UPDATE autorizado pelo autor
altera uma referência ativa. Após guardar essa autorização, o coordenador envia
o diário assinado completo aos seis endpoints `/ownership/<instanceId>`.
É um mecanismo push/pull entre peers configurados, sem descoberta pública.

Reutiliza as provas KIP-5 existentes: `manifestId`, `merkleRoot`,
`originalMerkleRoot`, `author_pubkey`, versão anterior, revisão, nonce, domínio,
instância e datas estão vinculados à mensagem assinada. Não cria uma assinatura
diferente nem um novo pagamento. O horário recebido não decide qual versão vence.

Cada UPDATE recusa um `issuedAt` assinado inferior ao da versão anterior da mesma
aplicação; datas iguais são permitidas. Este controlo complementa o predecessor
e a revisão, sem transformar o relógio em mecanismo de consenso.

Cada nó, independentemente, verifica toda a cadeia e as assinaturas com o SDK,
lê os manifestos locais, confere o seu hash e recalcula as Merkle roots.
Recusa outro autor, assinatura inválida, predecessor em falta, reescrita de uma
prova anterior e regressão no comprimento do diário. Um replay idêntico é
idempotente. Um rollback legítimo é um novo UPDATE assinado, com revisão maior.

Só depois de validar e guardar atomicamente o pacote atualiza o índice em
memória. O estado verificado fica no diretório `ownership` de cada nó. No arranque
é novamente verificado; se faltar um manifesto ou houver adulteração, esse índice
fica indisponível até recuperação verificada. O motor de células continua ativo
para permitir a reparação. O estado não verificado não é servido como válido.

## Entrega, réplicas e gateway

A resposta da autorização inclui número de peers que confirmaram a verificação
e `pending`. Uma entrega parcial não desfaz uma autorização já guardada. O
coordenador repete a propagação a cada cinco segundos, incluindo após reinício,
usando o seu diário persistente. Não repete assinatura nem transação financeira.
`GET /api/ownership/state` mostra o acompanhamento de replicação.

Gateway B verifica uma âncora inicial provisionada pelo operador e consulta os
nós em segundo plano, a cada segundo, e antes de resolver pedidos. Aceita apenas
extensões assinadas compatíveis com essa âncora e com o seu estado persistente.
Guarda o índice ativo antes de o apresentar. O router faz a mesma verificação,
consultando os nós em cada pedido; já não recebe manualmente os novos heads de A.
Pode reconstruir o estado a partir de B usando apenas a âncora inicial, mesmo
sem histórico anterior do router ou acesso ao disco de A.

### Reconciliação após partição

Na reconexão, as consultas periódicas trocam cabeçalhos por
`GET /ownership/<instanceId>/head`. Incluem hash do diário, número de provas e a
última autorização com a sua assinatura. Hash e contagem são pistas de
transferência: não são uma nova assinatura sobre o diário inteiro. Quando o hash
difere, a réplica descarrega e verifica a cadeia completa. Um cabeçalho forjado
não autoriza adoção nem salta a validação dos manifestos.

A réplica escolhe apenas uma extensão compatível mais longa, validando revisão,
predecessor, autor e timestamps assinados. Antes de a tornar ativa, verifica os
bytes dos novos recursos, reconstrói células em falta com Reed–Solomon, repara
os nós alcançáveis e as cópias de manifesto, e propaga novamente as provas.
Depois guarda o índice e atualiza a memória. Falhar a recuperação ou a escrita
mantém a versão anterior ativa e permite nova tentativa na consulta seguinte.

Uma assinatura forjada é ignorada pelo consumidor e recusada pelo nó. Duas
cadeias válidas incompatíveis originam `OWNERSHIP_STATE_FORK`: a réplica guarda
um ficheiro `.conflict.json`, bloqueia a resolução e mantém o bloqueio após
reinício. Exige investigação do operador; não escolhe pela data nem limpa o
alarme automaticamente. Se nenhuma fonte verificável responder, a atualização
falha e o gateway/router responde como indisponível.

## Ensaio e limites

O ensaio mantém B ligado desde CREATE, autoriza UPDATE em A e observa o índice
de B mudar em segundo plano **antes do failover**, sem copiar novamente o diário.
Confere seis confirmações de entrega e recusa de assinatura adulterada em todos
os nós. Repete com rollback, desliga A e reconstrói o estado num router novo
usando os três nós de B. Gateway, bytes e manifesto atual são verificados.

O cenário de partição mantém ambos os processos ligados e bloqueia as ligações
HTTP entre grupos em relays locais (6261–6266). O conteúdo imutável v1.2 é
preparado enquanto ligados. Apagam-se apenas células novas e manifestos de B,
preservando a sua versão anterior. Durante o isolamento, A assina a ativação de
v1.2 e regista entrega pendente (3/6); B continua na revisão anterior. Ao
reconectar, B recupera automaticamente o novo estado, 11 células e três réplicas
de manifesto. Não se chama reparação manual nem se volta a copiar o diário.
Esse ensaio de reconciliação não habilita uploads novos durante o isolamento.
O ensaio adicional de [escrita degradada](DEGRADED_WRITES.md) cobre uploads novos
com B desligado, através de um modo opt-in com limiar verificado e reparação diferida.

Limites atuais: um coordenador escritor por namespace, 1000 provas por diário,
32 namespaces por nó e pacotes até 8 MiB, sujeitos à quota do nó. A transmissão
do diário completo e a verificação integral ainda precisam de medição em escala.
Não existe eleição de escritores, consenso de quórum ou prova de atualidade
global durante partições. Um peer pode ocultar uma atualização; só é possível
comparar estados que sejam recebidos e verificáveis. A âncora inicial e o seu
aprovisionamento continuam essenciais. Testes no mesmo computador não validam
disponibilidade de hardware independente ou prontidão mainnet.
