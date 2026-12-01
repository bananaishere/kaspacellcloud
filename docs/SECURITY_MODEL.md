# Modelo de segurança e privacidade

Este documento descreve o que a CellCloud protege, o que não protege e o que
cada lado vê. Não é uma garantia jurídica nem uma auditoria de segurança.

## Resumo

A CellCloud separa quatro responsabilidades:

- **Browser:** prepara, cifra Cofres e verifica o conteúdo recebido.
- **Nós de armazenamento:** guardam células, manifestos e recibos; respondem a leituras.
- **Kaspa Testnet-10:** regista o pagamento e o compromisso do manifesto; não guarda bytes.
- **Carteira:** identifica a conta e assina pagamentos, autoria e autorizações.

A app não é anónima. Publicações públicas são públicas. Os Cofres cifram o
conteúdo, mas não escondem o tamanho, a carteira, o endereço IP nem a existência
da publicação.

## O que cada lado vê

| Parte | Vê | Não vê |
| --- | --- | --- |
| Nó de armazenamento | Bytes, nomes, tamanhos, hashes e datas de ficheiros públicos; carteira que autoriza; IP, pedidos e horários. Num Cofre: blob cifrado, tamanho, carteira e horários. | A palavra-passe, a chave privada da carteira ou o conteúdo em claro de um Cofre. |
| Deployer | O seu conteúdo e link; a chave pública da carteira; a transação de pagamento; os nós escolhidos. | A chave privada, a seed, o token do operador ou os ficheiros de outros deployers. |
| Kaspa | Endereços, valores, taxa, ID da transação e o compromisso do manifesto. | Os bytes do ficheiro, o nome original ou a palavra-passe de um Cofre. |
| Visitante | O conteúdo público e os metadados que o link expõe. | O token do operador, a seed ou os fatores de um Cofre. |

## Proteções para o operador do nó

- Uploads públicos **desligados por omissão**.
- Quota total, limite por ficheiro, limite de bytes pendentes, limite por carteira
  e limite total de uploads pendentes.
- Admissão assinada pela carteira, ligada ao nó, à origem, à rede e a uma janela
  de 120 segundos.
- Lista `blockedAuthors` para recusar novos uploads de chaves concretas.
- Remoção por publicação com `node bin/cellcloud-node.mjs remove --config FILE --manifest ID` ou **Publicações no nó** no `.exe`; grava um tombstone que impede replicação e novo upload do mesmo manifesto.
- A remoção é local ao nó: outros nós, backups, cópias já descarregadas e a Vitrine mantêm as suas cópias ou entradas até serem tratados separadamente.
- Limite de 8 ligações por IP e 128 desafios de upload por minuto por IP; atrás de Caddy, o nó usa o primeiro IP válido de `X-Forwarded-For`. O limite global continua a ser 16 ligações.
- Origem da app e do visualizador limitadas; visualizador em modo só leitura.
- Modo privado, modo só leitura e paragem do serviço.
- TLS/WSS obrigatório para nós públicos; mainnet desativada.
- Nenhum pagamento automático: operar é voluntário.

O operador continua responsável pelo conteúdo que aceita. Deve definir uma
política de uso aceitável, responder a denúncias, manter o software atualizado,
guardar o token em privado e não publicar a identidade privada.

## Proteções para quem publica

- O browser verifica SHA-256 e provas Merkle antes de aceitar o conteúdo.
- A identidade Ed25519 do nó é fixada no link e confirmada por handshake assinado.
- Assinar o pagamento não envia; o envio é uma confirmação separada.
- A autoria é uma assinatura KIP-5 separada; sem ela, a versão anterior mantém-se.
- Cofres usam AES-256-GCM com carteira + palavra-passe; a chave não sai do browser.
- É possível distribuir células por vários nós e verificar cópias adicionais.
- A app mostra quantos nós foram selecionados e avisa quando o link depende de um só.

O deployer deve manter uma cópia local. Um nó pode ficar offline, recusar ou
remover conteúdo. Não há garantia de retenção, disponibilidade futura, PoR contínuo,
recompensa automática ou recuperação sem os dois fatores de um Cofre.

## Retenção e PoR

Uma **prova de retenção** é um recibo assinado pelo nó depois de reler as células
que guarda. A app envia um nonce, o nó verifica as células e assina um recibo
com `manifestId`, transação, raiz Merkle, `checkedAt`, número de células e se a
prova é completa ou parcial.

- **Completa:** o nó tem todas as células da publicação.
- **Parcial:** o nó tem as células que lhe foram atribuídas numa distribuição.
- A app verifica a assinatura, a identidade, o manifesto, a transação, a raiz, o
  nonce e a idade do recibo.
- A prova demonstra leitura no momento indicado. **Não** garante disponibilidade
  futura, retenção permanente, recompensa ou pagamento.
- O resultado fica no browser por publicação e nó; não é um registo on-chain.

Ainda não há pagamento automático baseado nestas provas. A app pode exportar os
recibos assinados como evidência local para uma futura fase de recompensas; essa
exportação não é pagamento, escrow nem reserva de fundos.

### Amostra PoR

A app pode também pedir uma amostra: o nó lê quatro células escolhidas por um
nonce e devolve os bytes com os caminhos Merkle. A app verifica os bytes, a prova
da célula, a prova da faixa e a assinatura. Isto prova a leitura dessas células no
momento indicado; não prova o ficheiro inteiro, a disponibilidade futura nem um
pagamento. A evidência exportada pode ser verificada pelo planeador de recompensas,
que apenas calcula um plano e nunca assina ou envia KAS.

## Auditoria de release

O repositório do nó inclui `node peer/audit.mjs --release <tag>`. A ferramenta
verifica o release, o `.sha256`, o tamanho do instalador, o bundle servido em
`kaspacell.cloud`, o Worker desativado, o Worker de mail e o manifesto local.
Confirma integridade e correspondência, não a qualidade ou a segurança do código.

## Mainnet desativada na app

A app força `testnet-10` mesmo quando um link pede `network=mainnet` e mostra um
aviso. Uma carteira mainnet pode ser lida, mas não pode assinar nem publicar:
`signingSupported` só é verdadeiro em Testnet-10. O CI do nó corre
`pnpm mainnet-readiness` e falha se o gate for removido.

## Riscos residuais

- Conteúdo público pode ser copiado, indexado ou reutilizado por terceiros.
- Um operador pode receber conteúdo ilegal ou abusivo; não existe moderação global.
- Muitas carteiras diferentes podem ocupar o espaço pendente de um nó.
- O IP do deployer e do operador é visível para a outra parte e para a rede.
- Um nó pode desaparecer; a recuperação depende de outros nós com as células.
- Não há auditoria criptográfica independente nem garantia jurídica.
- O piloto é Testnet-10; não uses mainnet, dados sensíveis ou segredos.

## Próximos passos recomendados

1. Pagamento verificável: escrow/covenant ou distribuidor público com regras e
   saldos. O PoR por amostragem, o monitor agendado, a exportação de evidência e
   o planeador com política publicada já existem; falta mover KAS.
2. Auditoria criptográfica independente e build reproduzível antes de qualquer
   mainnet. A auditoria de release já verifica integridade e correspondência.
3. Política de abuso com prazo de resposta e contacto público por operador.
4. Relay/Tor e limites por IP adicionais para reduzir a exposição; o relay
   libp2p e os limites por IP já existem, a ocultação forte do IP não.
5. Resistência a Sybil. A regra de saldo mínimo por endereço e a unicidade de
   endereços já existem, mas representam um custo, não uma prova de independência. O
   relatório `peer/mainnet-readiness.mjs` mantém a mainnet desativada e lista os
   bloqueios restantes.
