# Envio controlado na testnet-10

O envio é opcional, desativado por defeito e exclusivo de testnet-10. O piloto continua sem pagamentos mainnet, contratos de armazenamento ou distribuição periódica aos nós. Enviar 90% para um endereço de pool não implementa esse sistema económico.

## Configuração e teste manual

Configurar RPC sincronizado com índice UTXO, os dois destinos kaspatest distintos e `CELLCLOUD_ENABLE_TESTNET_BROADCAST=true` no backend. No laboratório atual, a configuração fica em `.env.testnet.local`, excluída do Git e exportação. Iniciar com:

    node --env-file=.env.testnet.local scripts/dev-network.mjs

1. Abrir a app em 5190 no navegador que tem a extensão. Ligar uma conta testnet-10 distinta da tesouraria/pool.
2. Escolher publicação e escalão; preparar revisão. Conferir preço, 90%/10%, taxa e troco.
3. Confirmar os dados e usar **Assinar e verificar (sem envio)**. Aprovar na extensão.
4. Após verificação criptográfica, a secção **Envio controlado** repete os montantes, destinos, manifesto e ID. Marcar a confirmação de envio e clicar **Enviar na testnet-10**. Este clique transmite a transação já assinada; não abre uma segunda assinatura na carteira.
5. Acompanhar o recibo. Resposta de submit não equivale a confirmação. O painel só mostra confirmação após encontrar o ID entre os aceites de um bloco da cadeia selecionada, com pelo menos 10 blocos posteriores.

A revisão/assinatura expira dois minutos após preparação. Reiniciar o coordenador perde drafts não enviados; exige nova preparação/assinatura. Recibos de tentativas de envio persistem e reaparecem após reload. Nunca repetir o pagamento se o resultado for incerto.

## Proteções e persistência

O endpoint só recebe draftId, ID esperado e confirmação explícita; não aceita uma transação arbitrária para transmissão. Usa a assinatura já verificada e repete criptografia, snapshot dos inputs e taxa imediatamente antes do envio. O adapter de escrita volta a verificar rede, sincronização e índice UTXO; usa allowOrphan=false. O teto de taxa de 0,1 KAS mantém-se.

Antes do pedido RPC, guarda um recibo/reserva em `<CELLCLOUD_DATA_DIR>/testnet-receipts.json`. Guarda IDs, inputs reservados e contexto do pagamento; não guarda chaves nem a transação assinada. Os assinados ficam apenas em memória até expirar. Escrita atómica e fila serial evitam envios simultâneos pelo mesmo coordenador.

Repetir o mesmo ID devolve o recibo sem submeter novamente. Outra transação para o mesmo endereço/manifesto/escalão é bloqueada; inputs reservados também não podem financiar outro pedido do piloto. A reserva persiste perante timeout, falha de resposta, resposta com ID diferente ou reinício. Não há retries automáticos de envio nem desbloqueio automático destas reservas: uma tentativa sem resultado pode exigir reconciliação manual, não novo pagamento. Usar um coordenador escritor por diretório de dados; não há lock distribuído entre processos.

## Aceitação e acompanhamento

Antes do envio, obter getSink e verificar que getVirtualChainFromBlock está disponível. Guardar esse ponto de partida. Consultas posteriores pedem os IDs aceites, encontram o bloco aceitante entre addedChainBlockHashes e calculam quantos blocos existem depois. Um ID só devolvido por submit, ausente da cadeia selecionada ou associado a bloco removido não confirma pagamento. Uma reorganização pode retirar a confirmação; erro RPC deixa o resultado por verificar. Recibos confirmados com mais de 30 segundos sem verificação são apresentados como pendentes de rever.

O backend retoma consultas em segundo plano quando existe RPC configurado, mesmo com o painel fechado. Já não termina o acompanhamento após 15 minutos. Falhas usam backoff persistente de 5 segundos até 5 minutos; o painel permite repetir apenas a consulta de leitura. Histórico e última confirmação observada ficam separados da confirmação atual. Ver [Recuperação de recibos](RECEIPT_RECOVERY.md).

Mantêm-se o limite de 20 000 blocos por resposta, 1000 recibos guardados e 100 apresentados. Um RPC sem histórico suficiente pode impedir a reverificação; nesse caso o histórico é preservado e a confirmação atual fica indisponível. Não reenvia e não usa UTXOs gastos como prova de sucesso. A profundidade de 10 blocos é uma política do piloto, não uma garantia de finalidade económica ou validação independente do RPC. Ainda não há reconciliação de contratos, créditos de armazenamento ou recompensas.

## Verificação desta etapa

Testes usam RPCs simulados e assinaturas SDK de fixtures sem fundos. Cobrem consentimento, rede errada, ID alterado, expiração, ficheiro sem espaço, concorrência, timeout, reinício, reserva de inputs, ausência de aceitação, profundidade, reorganização e RPC indisponível. A compatibilidade dos métodos de acompanhamento foi verificada num RPC público real **em leitura**, sem transmissão. O envio real aguarda ação manual na app.

Referências: [RPC upstream](https://github.com/kaspanet/rusty-kaspa/blob/master/rpc/core/src/model/message.rs) e as interfaces IGetVirtualChainFromBlockRequest/Response e ISubmitTransactionRequest do SDK 2.1.0 incluído. Os recibos são privados ao operador e não entram no ZIP de código. A gestão continua a usar o token/origin do piloto, sem contas multiutilizador.
