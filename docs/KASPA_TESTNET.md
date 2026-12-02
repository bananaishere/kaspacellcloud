# Preparação Kaspa — offline

## Estado atual — 3 novembro 2026

O builder offline continua disponível para testes sem fundos. O laboratório
5191 acrescenta RPC, revisão independente, assinatura nas extensões, envio
explícito e recibos persistentes, ativados com `--payments --updates` e a
configuração privada local. Deploy e UPDATE KasWare/Kastle, rollback Kastle e
cancelamento/retoma nas duas carteiras foram verificados. Não há Mainnet ativa.
Ver LOCAL_TESTNET_FLOW.md e PUBLICATION_WORKFLOW.md. O registo abaixo descreve
as etapas históricas do builder inicial; os bloqueios e ensaios pendentes de
1 novembro não representam o estado atual do laboratório.

## Registo histórico do builder inicial

`lab/kaspa/payment.mjs` utiliza o SDK WASM Kaspa 2.1.0, mantido no projeto com a licença ISC, para construir transações não assinadas para testnet-10.

Implementado e testado:

- quatro preços configurados (50/100/250/10 KAS) e cálculo em inteiros sompi;
- saídas exatas de 10% para a plataforma e 90% para o endereço de pool, mais troco e taxa de rede separada;
- payload determinístico com o SHA-256 do manifesto, escalão e identificador do protocolo;
- estimativa de massa/taxa com o SDK, limite de taxa e necessidade de troco suficiente;
- rejeição de mainnet, endereços inválidos, UTXOs duplicados, coinbase, covenants e entradas não confirmadas segundo o snapshot fornecido;
- comparação do formato assinado com o plano original, rejeitando alteração de saídas ou ausência de SIGHASH_ALL.

O teste `test/kaspa.test.mjs` assina apenas fixtures fictícias com chaves de teste públicas no próprio código. Nunca financiar essas contas. Não são chaves do utilizador. Os testes não fazem RPC nem broadcast.

## Limites explícitos

O modo é OFFLINE_TESTNET_DRAFT, chainVerified=false e broadcastEnabled=false. O builder recebe o snapshot de UTXOs; não o verifica contra a rede. A função de formato isolada não comprova a assinatura. O fluxo de revisão do backend acrescenta agora a verificação Schnorr nativa do SDK para todos os inputs, sem chaves e sem envio; continua a não constituir confirmação pela rede. Não existe endpoint de envio, nenhuma carteira é ligada e nenhum saldo real é utilizado.

Este primeiro formato é uma transação nativa com compromisso no payload e repartição de saídas. Não é um covenant de armazenamento, um contrato PoR nem uma garantia de retenção dos dados. Mandar 90% para um endereço de pool não implementa o pagamento periódico a nós.

Antes de uma operação real em testnet faltam: endereços próprios de tesouraria e pool com prefixo kaspatest, carteira compatível, fundos de teste, validação RPC de rede/UTXOs/taxa, revisão independente no cliente antes de assinar, confirmação da transação e reconciliação idempotente com a publicação. A carteira mainnet configurada em src/config/protocol.js fica intacta e não é usada no builder de testnet.

Existe agora um fluxo opcional de snapshot RPC, revisão independente no navegador e assinatura sem envio com KasWare/Kastle, documentado em WALLETS.md. Foi testado com doubles locais e continua desativado por falta de configuração RPC/destinos neste ambiente. Não houve conexão real a extensões ou blockchain.

Atualização de 1 novembro: o utilizador confirmou a ligação real às extensões. `node scripts/check-testnet-rpc.mjs` confirmou num RPC público real testnet-10, sincronização e índice UTXO ativo, sem consultar contas nem enviar transações. O resultado fica em `.local/testnet-rpc.json` e não altera automaticamente a configuração do backend. O endereço público de tesouraria fornecido passou o SDK e o verificador independente; o endereço de pool fornecido falhou ambos (checksum). O teste de assinatura real aguarda um destino válido e configuração/reinício do backend com a divisão 90/10. Não configurar automaticamente endereços inválidos ou substituir por contas de fixtures.

Ainda será necessário desenhar e testar o covenant específico, incluindo propriedade/atualizações, retenção e regras do pool. Não utilizar este piloto para cobrar clientes ou afirmar que o contrato CellCloud já está na blockchain.

Referências de origem: https://github.com/kaspanet/rusty-kaspa/releases e https://github.com/kaspanet/rusty-kaspa. O SDK incluído foi copiado do artefacto 2.1.0 já existente no workspace, não foi descarregado nem autenticado novamente nesta fase. Os checksums registam os bytes incorporados no projeto, não constituem assinatura do release upstream.
