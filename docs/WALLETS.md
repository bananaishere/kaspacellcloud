# Carteiras nativas e revisão testnet

## Deteção e ligação

A app deteta KasWare, Kastle e a extensão Kaspire no navegador. A ligação só começa ao clicar na carteira escolhida.

| Provedor | Ligação / conta | Rede | Assinatura sem envio |
| --- | --- | --- | --- |
| KasWare | requestAccounts, getAccounts | getNetwork | signPskt({txJsonString, options:{signInputs}}) |
| Kastle | connect, getAccount | getNetwork | signTx(networkId, txJson) |
| Kaspire | request({method: "requestAccounts"}) e getAccounts | getNetwork | signPskt com SafeJSON, inputs explícitos e submitTransaction: false |

Na Kaspire, a app confere a rede que a extensão devolve, o endereço e a chave pública. Para publicar, é necessária uma versão da extensão com Testnet-10. O suporte a assinaturas reproduzíveis para Cofres fica por validar. [Guia da extensão Kaspire](https://kaspire.kaslab.space/developers/extension) · [Contrato do provedor](https://github.com/KaspaHUB21/Kaspire-Kaspa-Wallet/blob/main/docs/KASPACOM_PROVIDER.md)

Não se utiliza sendKaspa, pushTx ou signAndBroadcastTx. Se uma versão não tiver a capacidade de assinatura sem envio, a app não recorre a uma função de envio como alternativa.

Fontes verificadas: [API Kastle](https://docs.kastle.cc/readme/how-to-integrate/kastle-wallet-api), [provedor KasWare](https://github.com/kasware-wallet/extension/blob/main/src/content-script/pageProvider/index.ts), [redes KasWare](https://github.com/kasware-wallet/extension/blob/main/src/shared/constant/index.ts).

Mudanças de conta, rede ou desligação invalidam a sessão e a revisão. A conta e a rede também são lidas antes e depois de assinar; redes ambíguas como apenas testnet não são tratadas como testnet-10. Desligar nesta app limpa a sessão local, sem afirmar que revoga permissões na extensão.

## Testar no navegador

1. Executar pnpm dev:network e abrir http://127.0.0.1:5190 no navegador que tem a extensão.
2. Clicar Ligar carteira e escolher a extensão instalada.
3. Aprovar a ligação na janela da própria extensão. Não fornecer seeds ou chaves à app.
4. Verificar conta/rede exibidas. Para revisão de transações, selecionar testnet-10 na extensão e ligar novamente.
5. Mudar de conta ou rede e confirmar que a sessão/revisão são invalidadas.

O preview integrado pode não disponibilizar extensões. A app mostra esse estado, sem criar uma carteira fictícia. Os testes automatizados usam doubles locais com as assinaturas das APIs documentadas; não comprovam compatibilidade com todas as versões de extensões reais. No preview disponível, nenhuma extensão foi detetada e o painel abriu sem erros de consola.

O utilizador confirmou ligação real da KasWare em testnet-10, ligação da Kastle e desligação. Reportou depois que o botão do cabeçalho parecia não responder: este apenas navegava para um painel que já estava aberto. Foi substituído por um seletor modal que abre em cada clique, atualiza a deteção e também aparece após desligar. Abertura, fecho, reabertura no mesmo painel e Escape foram verificados no navegador; ciclos de reconexão das duas APIs foram testados com doubles. A nova reconexão com extensões reais ainda precisa de confirmação do utilizador.

## Backend testnet opcional

Por defeito CELLCLOUD_KASPA_RPC_URL fica vazio: não há ligações à blockchain. Para futura validação com uma rede real configurar, apenas no backend:

- CELLCLOUD_KASPA_RPC_URL: endpoint wss de testnet-10, ou ws de um nó no loopback.
- CELLCLOUD_TESTNET_TREASURY e CELLCLOUD_TESTNET_POOL: endereços kaspatest Schnorr próprios e distintos.

As variáveis são carregadas com `node --env-file=.env.local scripts/dev-network.mjs`. Não copiar a carteira mainnet como se fosse testnet nem financiar as chaves públicas de fixture dos testes.

O adaptador RPC só oferece leitura: estado/rede, UTXOs e taxa. Rejeita rede diferente de testnet-10, nó não sincronizado ou sem índice de UTXOs. Os testes desta fase simulam o RPC; não houve conexão externa real nem fundos utilizados.

## Fluxo de revisão implementado

Publicação já armazenada → snapshot de UTXOs/taxa no RPC → plano válido por dois minutos → verificação independente no navegador → confirmação dos valores/destinos/manifesto → assinatura na extensão → comparação da transação assinada e nova verificação de UTXOs/taxa no backend.

O verificador do navegador calcula os scripts a partir dos endereços com checksum e confere as três saídas, os inteiros sompi, o payload, a taxa máxima, o troco, os inputs e SIGHASH_ALL. O backend mantém o plano original em memória e não aceita alterações do cliente como plano de referência. Rejeita UTXOs gastos/alterados e taxa que ficou insuficiente. A revisão expira e não sobrevive a um reinício do coordenador.

O backend verifica agora criptograficamente todas as assinaturas Schnorr SIGHASH_ALL com o SDK Kaspa, sobre a transação e UTXOs guardados no plano. Não fornece chaves ao SDK: usa signTransaction(transaction, [], true) apenas para verificar as assinaturas existentes. A UI exige os indicadores explícitos de criptografia, formato e nova revisão UTXO, além de envio/pagamento desativados, antes de apresentar sucesso. Isto não confirma pagamento na blockchain. A assinatura continua sem envio. Existe agora um endpoint de envio testnet separado, desativado por defeito, com confirmação explícita e recibo persistente; ver TESTNET_SEND.md. chainVerified=true no draft significa snapshot RPC conferido; não significa transação confirmada. O acompanhamento opcional verifica aceitação e profundidade na cadeia. Reconciliação económica e lógica de covenant continuam por implementar.

## Antes de commit/deploy

pnpm test, pnpm build e a validação do pacote limpo têm de passar. Falta o teste manual com as versões reais das extensões. Até lá o estado é piloto local, sem cobrança. Código/configuração privada e dados continuam fora do Git/ZIP; nada foi publicado externamente nesta etapa.

Publicar ficheiros e criar um endereço estável são operações locais de armazenamento/coordenador. Não solicitam assinatura Kaspa. O sucesso da publicação agora apresenta explicitamente que nenhuma transação foi assinada/enviada e não houve cobrança. Para rever/assinar o plano testnet é necessário configurar RPC e destinos e utilizar o fluxo separado no painel da carteira.

## KasWare: janela de assinatura bloqueada

O vídeo de 02/11/2026 mostra a janela nativa a carregar sem apresentar a transação; o utilizador confirmou espera superior a um minuto. A causa interna da extensão ainda não foi identificada. Os parâmetros da app correspondem ao provider oficial: signPskt({txJsonString, options:{signInputs}}).

A app limita agora a espera por assinatura a 60 segundos, tanto em pagamentos como em autoria. Não repete o pedido. Após timeout, descarta respostas tardias e mantém bloqueados novos pedidos nessa página, mesmo depois de desligar/voltar a ligar. O timeout não cancela o pedido dentro da extensão: o utilizador deve fechar a janela pendente, recarregar a página, voltar a ligar e preparar nova revisão. Não há envio automático.

O pagamento anteriormente selecionado nos recibos não prova sucesso de uma nova tentativa. Confirmar o manifesto e o tx_hash do recibo correspondente. Se a janela continuar bloqueada após a recuperação, recolher a versão da KasWare e o erro da extensão antes de alterar o formato da transação. Não mudar para sendKaspa como fallback: perderia o fluxo atómico revisto de dois destinatários.
