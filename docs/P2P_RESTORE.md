# Cópias verificadas e restauro P2P

Etapa local de 5 novembro 2026. Registo histórico: nessa data os outputs eram
95/5. Desde dezembro de 2026 a divisão ativa é **90% pool / 10% plataforma**.
Este documento não altera preços, Cofres nem as travas de Mainnet. O laboratório
continua em 5191, viewer em 5192 e peers 6091/6092.

## Verificar a cópia de uma publicação

Depois de confirmar o pagamento, Deploy consulta o estado das cópias sem outro
pagamento. Apps e Biblioteca têm **Verificar cópias** em cada cartão confirmado.
Em Nós, é possível abrir um manifesto público no explorador e verificar a cópia
sem ligar carteira nem autorizar uploads.

O peer vizinho lê integralmente todas as células do manifesto, valida tamanho e
SHA-256 e assina rede, identidade, manifesto, Merkle root, transação, nonce,
instante da leitura e instante da assinatura. Só publicações com um recibo já
confirmado localmente podem obter essa confirmação. O canal entre nós exige a
autenticação mútua anterior; o browser verifica a assinatura Ed25519 e a identidade
fixada, além de comparar manifesto, transação e Merkle root.

A leitura integral pode ser reutilizada durante 30 segundos para evitar leituras
contínuas de ficheiros grandes. A data original permanece assinada. O browser
deixa de contar confirmações com mais de dois minutos ou peers assinalados como
desligados. Depois de F5 é necessário consultar de novo: não se guarda um selo
permanente de disponibilidade no localStorage. Um índice alinhado não basta.

Esta confirmação é uma declaração assinada do operador sobre uma leitura; não
é uma prova criptográfica de armazenamento permanente nem PoR remunerável. Dois
processos locais continuam a partilhar o risco de perda física do computador.
Também não transforma o pagamento num quórum de escrita distribuído.

## Restauro sem repetir o pagamento

1. Liga a carteira original em Testnet-10 e autoriza o nó da publicação em Nós.
2. Em Apps ou Biblioteca, abre **Versões e restauro**.
3. Escolhe uma versão anterior e usa **Rever restauro desta versão**.
4. Confere os dados e usa **Assinar e restaurar versão**. A extensão pede apenas
   uma assinatura de mensagem de autoria; não uma transação ou novo pagamento.
5. Abre o mesmo link estável e verifica o conteúdo restaurado. Usa
   **Verificar cópias** para observar a confirmação da cópia do manifesto.

O histórico nunca é truncado. Exemplo: CREATE revisão 1, UPDATE revisão 2,
ROLLBACK revisão 3 que aponta para o manifesto e recibo da revisão 1. A sequência
continua crescente. O próximo UPDATE é a revisão 4, com a tabela de preços
existente. O link e a origem isolada mantêm a raiz original.

O browser revê a cadeia e o destino antes de pedir a assinatura. O peer rejeita
um destino fora do histórico assinado, outro autor, prova anterior alterada,
revisão expirada, versão já ativa ou células ausentes/corrompidas. Um UPDATE
reservado para a revisão seguinte bloqueia o restauro: conclui primeiro o
pendente, para não invalidar um pagamento em curso. A mesma prova aceite é
idempotente. Se houver falha de resposta/F5, reabre o histórico para recuperar
a revisão persistida; não repitas upload nem pagamento.

Peers antigos que não reconheçam ROLLBACK rejeitam essa cadeia. Atualizar o nó,
frontend e viewer em conjunto antes de testar; não há fallback silencioso para
versões antigas. Uma assinatura ROLLBACK válida é a diferença entre um restauro
intencional para bytes antigos e uma resposta desatualizada de um peer.

## Validação desta etapa

Regressão completa: **185 testes aprovados**. Inclui recusa/retoma de mensagem
KasWare/Kastle simuladas, destinos indevidos, corrupção, nonce/rede/assinatura
alterados, expiração das confirmações, UPDATE pago após ROLLBACK e dois processos
OS com reinício e reconciliação da revisão restaurada. As fixtures usam chaves
sem fundos e RPC simulado: não substituem a extensão real.

A confirmação da cópia da publicação real «Teste Kastle P2P» foi verificada no
browser a partir do peer A, com assinatura de B, sem novo pagamento.

No ensaio manual seguinte, «Teste site P2P» foi restaurado para o conteúdo da
versão 2. Ambos os peers verificaram a revisão 4 ROLLBACK, com manifesto
`f52ff454…`, prova `e323d3bb…` e o recibo original `85d9fbc5…`. A reconstrução a
partir das posições de paridade devolveu os mesmos 1.784 bytes e SHA-256 em ambos.
Foi reutilizado o recibo existente: não se criou outro pagamento nesta validação.
As provas completas e screenshot permanecem apenas em `.local/review/`.

A primeira abertura revelou `VIEWER_NAVIGATION_REJECTED`: o bootstrap podia
usar o Service Worker anterior enquanto o novo instalava, porque `ready` pode
resolver para o worker já ativo. O visualizador passou a aguardar a atualização,
ativação e controlo pelo worker atual antes de autorizar a navegação. Falhas de
integridade continuam bloqueadas. Os testes reproduzem um controlador antigo,
instalação inicial, substituição sem controlo, atualização redundante e timeout.
O mesmo link estável abriu depois «UPDATE P2P · Versão 2», CSS, módulos, imagem e
JSON no navegador. O cache e a cadeia de autoria foram preservados.

O ensaio manual seguinte validou também a conta Kastle: «Teste Kastle P2P» ficou
na revisão 3 ROLLBACK, com o conteúdo original da versão 1, manifesto `86ba2ff9…`,
prova `8cf7b5be…` e recibo original `04b5512a…`. Ambos os peers verificaram a
mesma cadeia e reconstruíram os mesmos 1.782 bytes, SHA-256 `52417ecd…`, usando
apenas as posições de paridade. Não houve outro pagamento para o restauro.
O endereço estável original abriu «Teste Kastle P2P · Versão 1» no navegador,
com módulos relativos/dinâmicos, CSS, imagem e JSON. O cache anterior da versão 2
foi substituído pela revisão 3 assinada, preservando o link. As provas completas
e screenshot permanecem apenas em `.local/review/real-kastle-rollback*`.

Restauro manual validado com os autores KasWare e Kastle. Mainnet permanece
desativada; WAN/máquinas independentes e os restantes limites não são resolvidos
por estes ensaios.

## Recuperação a partir de backup de disco — 6 novembro 2026

O [ensaio de backup dos peers](BACKUP_RESTORE.md) recuperou os mesmos históricos
assinados em pastas novas, incluindo os rollbacks acima, recibos e a identidade
de cada nó. A reconstrução usou dez posições de paridade por stripe, com SHA-256
final. Uma assinatura de pagamento adulterada é rejeitada mesmo quando alguém
recalcula o hash externo do backup. Um recibo SIGNED restaurado permite consultar
o mesmo ID na rede, mas não renovar nem iniciar envio. A recuperação não exige
novo pagamento ou assinatura na carteira.

Validação automatizada: 193 testes e build aprovados. O navegador abriu a versão
2 do «Teste site P2P» usando apenas os peers restaurados em portas isoladas e
uma origem nova do visualizador, evitando reutilizar o cache da origem habitual.
JavaScript relativo/dinâmico, imagem e JSON responderam corretamente. Esta leitura
preserva confirmações observadas anteriormente; não afirma uma nova consulta L1.
