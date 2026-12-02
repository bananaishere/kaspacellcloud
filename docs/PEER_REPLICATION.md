# Replicação entre peers WebSocket

Etapa local de 4 novembro 2026, no transporte direto browser → peer. O par do
laboratório está em **6091 / 6092**, com diretórios, identidades e logs separados.
O frontend continua em **5191** e o visualizador estático em **5192**. As regras
de preço, divisão 90/10, assinaturas nativas e bloqueio de Mainnet foram preservadas.

## O que está implementado

- Dois peers podem manter cópias completas das publicações públicas confirmadas:
  células, manifesto, recibo de pagamento e cadeia CREATE/UPDATE assinada.
- São copiadas todas as 30 posições por stripe, mantendo **128 KiB e RS 10/30**.
  É redundância por réplica completa, não distribuição 15/15 ou quórum de escrita
  entre máquinas. A codificação pode ocupar 3× por peer, aproximadamente 6× no par.
- Descoberta de vizinhos por configuração explícita, com URL e identidade pública
  fixada. Até três vizinhos por peer nesta implementação.
- Reconciliação automática periódica, após reinício/reconexão e após confirmação
  ou ativação local de versão. Uma versão nova só entra no índice do recetor
  depois de todos os recibos e células necessários estarem verificados e guardados.
- Reparação periódica de células ausentes ou corrompidas a partir de um vizinho
  que ainda conserve os bytes corretos. A reparação reutiliza o conteúdo existente.
- Os links novos incluem o peer principal e os vizinhos configurados, até quatro
  destinos no visualizador. O browser consulta-os em paralelo e verifica a cadeia
  de autoria antes de escolher a maior revisão compatível.

## Configuração local

Com o nó A já a correr no diretório habitual e o B parado:

```text
node scripts/prepare-peer-pair.mjs
```

O script lê a identidade pública de A pelo seu `/health`, prepara a identidade
separada de B e escreve dois ficheiros ignorados pelo Git:

```text
.local/peer-pair/peers-a.json
.local/peer-pair/peers-b.json
```

O formato é:

```json
{
  "version": 1,
  "networkId": "testnet-10",
  "peers": [{"url": "wss://ENDPOINT/peer", "nodeId": "IDENTIDADE_HEX_DE_64_CARACTERES"}]
}
```

As identidades reais são derivadas automaticamente pelo script local; os
placeholders do exemplo não são uma configuração utilizável. Diretórios e
portas têm de ser distintos. O script recusa um B cujo diretório está bloqueado.

Depois de parar o A anterior com Ctrl+C, iniciar cada comando num terminal:

```text
node peer/cli.mjs --network testnet-10 --port 6091 --data .local/browser-peer-node --quota 1073741824 --peers-file .local/peer-pair/peers-a.json --log-file .local/peer-pair/node-a.log
```

```text
node peer/cli.mjs --network testnet-10 --port 6092 --data .local/browser-peer-node-b --quota 1073741824 --peers-file .local/peer-pair/peers-b.json --log-file .local/peer-pair/node-b.log
```

`--sync-interval-ms` tem predefinição de 5000 ms e `--repair-interval-ms` de
60000 ms. A segunda opção limita a frequência da verificação integral de células
que já estavam sincronizadas; uma publicação nova é procurada na próxima ronda.
O limite de disco é por peer e inclui as cópias completas. Não aumentar o limite
do ficheiro sem garantir espaço para os dados codificados em cada diretório.

Em Windows, Ctrl+C no terminal normal fecha o processo e remove o seu bloqueio.
Após terminação forçada, verificar que o PID guardado em `<data>/<network>/node.lock`
já terminou antes de remover apenas esse ficheiro. Não apagar o diretório de dados.
O CLI adquire o bloqueio antes de carregar/recuperar o armazenamento. Temporários
com o nome exato gerado pela escrita atómica e sem confirmação são limpos no
arranque; ficheiros de células, recibos e índices já comprometidos são preservados.

## Autenticação e verificação

O canal de replicação usa o mesmo endpoint WebSocket, com uma função separada de
leitura autenticada. Cada ligação tem um desafio aleatório criado pelo servidor;
o cliente assina rede, identidade de ambos os peers e desafio com a sua identidade
Ed25519 do nó. O recetor verifica a chave e a sua lista explícita de vizinhos.
Um token de upload não substitui esta autenticação, e um peer autenticado para
replicação não recebe autorização para assinar/enviar pagamentos ou fazer upload
em nome de uma carteira. A prova não pode ser reutilizada noutra sessão ou rede.

Só são exportados recibos em CONFIRMED. Não são exportados tokens, chaves de nó,
passwords, fatores de Cofre ou assinaturas de pagamentos ainda por enviar.
As transações já confirmadas e os históricos de autoria são dados públicos.

Para importar uma publicação nova, B:

1. Valida o hash do manifesto e a ligação entre autor e endereço da carteira.
2. Deriva localmente o escalão/preço e os destinos configurados, verificando o
   payload PUBLISH/UPDATE e todos os outputs, incluindo os 90%/10%.
3. Verifica as assinaturas da transação e o seu ID com o SDK. Consulta o **seu
   próprio RPC** para observar a aceitação e a profundidade mínima de dez blocos.
   Não volta a procurar UTXOs spendable: a transação aceite já os consumiu.
4. Verifica a cadeia assinada, pai, sequência, raiz original e recibos das versões
   anteriores. Verifica cada célula contra o hash e a Merkle proof esperados.
5. Guarda o recibo e só promove a referência assinada depois de os dados estarem
   completos. Uma transferência interrompida retoma as células que faltam.

A expiração de revisão limita uma nova aprovação/envio, não apaga um pagamento
histórico. A importação verifica-o apenas para leitura; não renova autoridade de
envio. Nenhuma operação do sincronizador constrói, assina ou submete outra transação.
O recetor mantém a intenção de envio como já existente, impedindo reenvio pela retoma.

Uma reparação de células de um recibo que o próprio nó já tinha confirmado conserva
a data de observação anterior. Pode reparar durante uma falha de RPC, mas não
apresenta essa reparação como nova confirmação da rede. Para uma importação nova,
RPC indisponível, pruning ou resposta insuficiente mantêm a operação pendente.

## Conflitos e consistência

Cabeçalhos de inventário são apenas pistas de descoberta. A decisão usa as provas
completas do autor. Uma cadeia mais antiga compatível nunca faz rollback da local.
Timestamps não escolhem entre ramos incompatíveis.

Dois ramos válidos do mesmo autor e raiz produzem prova de conflito persistida
em `<data>/<network>/head-conflicts/`. O endereço afetado fica em quarentena; o
visualizador recebe as duas provas, verifica-as e sinaliza `HEAD_SEQUENCE_CONFLICT`.
Provas alteradas, raízes sem relação ou autores diferentes não podem criar esse
alarme válido. O alarme sobrevive ao reinício e pode ser propagado a outros peers.
Não existe ainda uma operação de resolução consensual de conflitos.

## Acompanhamento e links

Na página **Nós**, ligar e conferir a identidade do nó. **Verificar sincronização
dos peers** mostra a última verificação, pendências e erros. Esta consulta é de
leitura e não exige ligar uma carteira nem introduzir o token de upload.
O estado compara também o índice e as publicações anunciadas pelo vizinho: uma
cópia ainda atrasada é apresentada como pendente. «Versões alinhadas na última
verificação» descreve os índices observados, não um ACK de quórum ou uma auditoria
instantânea de todos os discos remotos.
Os logs separados registam `replica-head-applied`, `replication-complete`,
`replica-unavailable` e pendências. Não registam transações serializadas ou segredos.

Para atualizar os links das publicações antigas no browser: fazer F5 na dApp,
ligar a mesma carteira e usar **Verificar recibo → Copiar link**. A origem estável
e a raiz mantêm-se; o fragmento passa a incluir os dois peers. Um link já copiado
com apenas A não ganha B automaticamente se A estiver inacessível. Guardar o
link completo `/_viewer/#…`, não apenas o endereço limpo da barra do navegador.

## Ensaios e resultado real

Regressão: **178 testes aprovados**, incluindo dois processos OS com diretórios
e identidades separados, desconexão, reinício, reconciliação automática, paridade,
quota, corrupção, assinaturas inválidas, replay, rede errada e conflitos persistentes.
Os testes automáticos usam uma ledger simulada e chaves sem fundos; não são
pagamentos reais. A build de produção passou e o painel foi verificado no navegador.

No laboratório real, A manteve a identidade e os dados anteriores. B criou uma
identidade independente e confirmou pelo seu RPC os pagamentos já existentes.
Foram copiadas **127 células, seis publicações confirmadas e dois históricos**:

- «Teste site P2P»: revisão 3, manifesto `59339bbe…`.
- «Teste Kastle P2P»: revisão 2, manifesto `d2c84445…`.

Com A parado, B resolveu ambas as cadeias e reconstruiu os ZIPs apenas com as dez
posições de paridade 20–29, preservando o SHA-256 final. O navegador reconstruiu
também o site Kastle na origem imutável ainda não usada neste ensaio e abriu o
link estável na revisão 2. Depois, com B parado, A devolveu as mesmas versões e
bytes. Ambos foram reiniciados com as mesmas identidades e ficaram ligados.
Nenhuma assinatura ou pagamento novo foi pedido durante esta etapa.
As provas, URLs, snapshots e logs reais permanecem apenas em `.local/`.

## Limites que permanecem

- Dois processos no mesmo computador não comprovam tolerância à perda física
  da máquina, WAN, NAT, firewalls remotas ou operadores independentes.
- Replicação é assíncrona. A confirmação do upload/pagamento não é um ACK de
  quórum entre peers. Se o único nó com uma versão nova falhar antes de a copiar,
  essa versão pode ficar indisponível até regressar.
- Não existe consenso global nem reserva distribuída de pagamentos. Pedidos
  concorrentes em nós isolados podem disputar a mesma revisão; o protocolo
  deteta conflitos de autoria, mas não oferece atomicidade global de escrita.
- A história tem de estar acessível no RPC para novas importações verificadas.
  Não há fallback que invente confirmações nem novo pagamento automático.
- Continuam os limites de 128 publicações por nó e 128 revisões por aplicação.
  A longo prazo faltam retenção/GC e cancelamento seguro de reservas STAGED.
- Uploads STAGED, assinaturas por enviar, Cofres e dados do laboratório REST
  anterior não são migrados por este mecanismo. O ROLLBACK P2P e confirmações
  assinadas de cópia foram acrescentados na [etapa seguinte](P2P_RESTORE.md).
- Para a Cloudflare, os peers precisam de WSS e o viewer de HTTPS isolado acessíveis.
  Este par localhost não é público. Admissão pública, descoberta comunitária,
  remuneração verificável e Mainnet continuam por validar; Mainnet está desativada.
