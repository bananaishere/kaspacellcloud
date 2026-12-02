# Evidência de retenção e recompensas

Esta página descreve o que existe hoje. Não é uma promessa de rendimento.

## O que existe

1. O nó assina uma **prova de retenção** datada depois de reler as células.
2. A app verifica a assinatura, a identidade, o manifesto, a transação, a raiz
   Merkle, o nonce e a idade do recibo.
3. Uma verificação concluída pode ser **exportada como evidência**: um ficheiro
   JSON com os recibos assinados, os endereços dos nós e a ligação à publicação.

A exportação é feita localmente no browser. Serve para uma futura fase de
recompensas ou para auditoria; não é uma instrução de pagamento nem reserva
fundos.

## Amostra PoR

Além da prova de retenção, a app pode pedir uma **amostra PoR**: o nó lê quatro
células escolhidas pelo nonce e devolve os bytes com os caminhos Merkle. A app
verifica os bytes, as duas provas e a assinatura. Prova a leitura dessas células,
não do ficheiro inteiro. A evidência exportada usa o envelope v2 e pode ser
verificada pelo planeador de recompensas no repositório do nó.

O repositório do nó inclui um monitor agendado que repete a amostra, verifica os
recibos e grava um ledger JSONL. O planeador pode ler esse ledger e aplicar uma
política publicada com janela, mínimo de provas e limite por nó. Ver
`docs/POR_MONITOR.md` e `docs/REWARDS_POLICY.md` no repositório do nó.

## Distribuição pública

O caminho de pagamento do piloto é um **distribuidor público**, não um escrow. O
operador assina o endereço de pagamento com a chave do nó; o distribuidor publica
um manifesto com montantes e `txId`; qualquer pessoa verifica as transações. O
distribuidor continua a custodiar os fundos e pode recusar pagar. A política pode
exigir um saldo mínimo por endereço de pagamento; isso aumenta o custo de criar
identidades, mas não é resistência a Sybil. O verificador confirma também que o
pagamento saiu da pool, resolvendo as entradas da transação. Ver
`docs/DISTRIBUTION.md` no repositório do nó.

## O que continua em falta

- Cobertura PoR contínua 24/7 e desafios independentes; a amostragem agendada já existe.
- Um escrow ou covenant que liberte KAS apenas contra provas válidas.
- Prazo de disputa e processo de recurso formais; a política e as rondas já são públicas.
- Resistência a Sybil, para que uma máquina não reivindique muitas identidades.
- Privacidade do deployer e do operador antes de ligar qualquer recompensa a um IP.

## Regra atual

Os 90% enviados para a pool **não** são distribuídos automaticamente pelos nós.
Não há pagamento automático, escrow on-chain nem garantia de retenção. Não
anuncies ganhos e não aceites ficheiros de terceiros com base nesta preparação.
