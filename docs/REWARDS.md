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

## O que continua em falta

- PoR contínuo com amostragem aleatória e calendário de desafios.
- Um escrow ou covenant que liberte KAS apenas contra provas válidas.
- Fórmula de recompensa publicada, prazo de disputa e processo de recurso.
- Resistência a Sybil, para que uma máquina não reivindique muitas identidades.
- Privacidade do deployer e do operador antes de ligar qualquer recompensa a um IP.

## Regra atual

Os 95% enviados para a pool **não** são distribuídos automaticamente pelos nós.
Não há pagamento automático, escrow on-chain nem garantia de retenção. Não
anuncies ganhos e não aceites ficheiros de terceiros com base nesta preparação.
