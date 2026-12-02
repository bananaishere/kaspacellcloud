# Economia

Esta página define a divisão e os preços do piloto. É uma política, não uma
promessa de rendimento.

## Divisão

Cada publicação pública confirmada, ou UPDATE pago, envia:

- **90% para a pool de armazenamento**;
- **10% para a plataforma** (tesouraria);
- a taxa de rede à parte;
- o troco de volta ao pagador.

O pagamento é uma transação Kaspa nativa com três saídas. Só conta depois de a app
observar a transação numa cadeia aceite com pelo menos **10 blocos**. A pool não é
um pagamento imediato a cada nó.

## Da pool para os operadores

A pool é distribuída em rondas:

1. Um monitor faz desafios PoR e grava um ledger.
2. Uma política publicada define janela, mínimo de provas, limite por nó e saldo
   mínimo opcional por endereço.
3. O planeador verifica todos os recibos e imprime um plano.
4. O operador assina o endereço de pagamento com a chave do nó.
5. Um distribuidor público envia os KAS e preenche cada `txId`.
6. Qualquer pessoa verifica a distribuição contra o plano e o indexer Testnet-10.

O distribuidor é custodial. Ainda não há escrow nem covenant, por isso uma ronda
pode atrasar ou ser recusada. Ver `docs/REWARDS.md`, `docs/REWARDS_POLICY.md`,
`docs/DISTRIBUTION.md` e `docs/ROUND.md` no repositório do nó.

## Preços

Preços atuais em KAS. A divisão aplica-se ao preço, não à taxa.

| Escalão | Limite | Preço | 90% pool | 10% plataforma |
| --- | --- | ---: | ---: | ---: |
| MICRO | 5 MiB | 50 | 45 | 5 |
| STANDARD | 50 MiB | 100 | 90 | 10 |
| HEAVY | 500 MiB | 250 | 225 | 25 |
| SUPER_HEAVY | 1 GiB | 500 | 450 | 50 |
| ENTERPRISE | 2 GiB | 800 | 720 | 80 |
| ENTERPRISE_PLUS | acima de 2 GiB | 1000 + 200/GiB | 900 + 180/GiB | 100 + 20/GiB |
| UPDATE | até 100 MiB | 10 | 9 | 1 |
| UPDATE | até 500 MiB | 50 | 45 | 5 |
| UPDATE | até 1 GiB | 100 | 90 | 10 |
| UPDATE | até 2 GiB | 150 | 135 | 15 |
| UPDATE | acima de 2 GiB | 150 + 50/GiB | 135 + 45/GiB | 15 + 5/GiB |

Revisão:

- O preço por MiB cai muito de MICRO para ENTERPRISE, o que favorece publicações
  maiores sem tornar a entrada gratuita.
- UPDATE a 10 KAS até 100 MiB é deliberadamente barato. A plataforma fica com 1
  KAS por update pequeno; a receita vem do volume.
- Testnet usa tKAS sem valor monetário. Mainnet mantém a mesma tabela até haver
  dados reais de custo; a divisão não muda.

## Nó privado

Publicar no teu próprio nó privado é **grátis** neste piloto. Usa o teu disco, a
tua largura de banda e o teu token de operador; cobrar a pool da comunidade seria
enganador. A plataforma ganha nas publicações públicas e nos UPDATE pagos.

Uma taxa fixa de 10 KAS para nó privado não está ativa. Exigiria um caminho de
pagamento separado só para a tesouraria e aumentaria a fricção para quem se
auto-hospeda. Se for introduzida, tem de ser anunciada como política nova, nunca
aplicada retroativamente.

## Incentivos em Testnet

As recompensas em Testnet são um ensaio, não rendimento:

- cada pagamento público confirmado acrescenta 90% à pool Testnet-10;
- uma ronda distribui a pool depois da verificação PoR;
- política, plano, distribuição e relatório são públicos;
- um nó sem provas válidas não recebe nada;
- tKAS não tem valor monetário.

É assim que os operadores ganham confiança antes da mainnet. Não cria um direito
contratual, uma taxa fixa nem a garantia de que a ronda acontece.

A pool Testnet-10 atual é
`kaspatest:qq33w2hqc6te7t90vry9n2l4lylz8ktpp96tvn806hqccxjusgnzzdp9l4z38`.
O saldo pode ser consultado em
`https://api-tn10.kaspa.org/addresses/kaspatest:qq33w2hqc6te7t90vry9n2l4lylz8ktpp96tvn806hqccxjusgnzzdp9l4z38/balance`.

A tesouraria da plataforma é
`kaspatest:qrcr94cg97wttesqe666c0tedchgsla8v0t0xtz36h0kq4c9sra7sg874r00y`.

## Rondas publicadas

Em 2 de dezembro de 2026, a primeira ronda Testnet-10 pagou **100 tKAS** ao nó
Banana depois de duas provas PoR. Essa ronda usou a pool antiga `qzqcp…` e fica
como registo histórico: `rounds/banana-2026-12`.

A segunda ronda pagou outros **100 tKAS** a partir da pool atual:

- pool: `kaspatest:qq33w2hqc6te7t90vry9n2l4lylz8ktpp96tvn806hqccxjusgnzzdp9l4z38`;
- transação `64758ba97aa64a786e15528e9ff65765262440ad20bb8fcfa8afda6610c130fe`;
- relatório: `ok: true`, `paidSompi: 10000000000`, `sourceFromPool: true`;
- registo público: `rounds/banana-2026-12-newpool`.

As pools antigas `qzjc…` e `qzqcp…` estão abandonadas. Pagamentos novos usam a pool
atual e a divisão 90/10. O verificador confirma o valor, o endereço assinado e que
cada transação de pagamento tem uma entrada vinda da pool.

## Mainnet

A mesma divisão 90/10 e a mesma tabela destinam-se à mainnet. Os pagamentos
mainnet continuam desativados até os bloqueios de `MAINNET_READINESS.md` estarem
fechados. Não anunciar rendimento mainnet nem aceitar fundos reais.
