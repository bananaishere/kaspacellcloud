# Backup persistente e ensaio de restauro

## Nós P2P diretos (WebSocket)

Este percurso é separado do laboratório REST descrito abaixo. Na raiz do projeto:

```sh
node scripts/peer-backup.mjs create .local/browser-peer-node .local/peer-backups/node-a-YYYYMMDD
node scripts/peer-backup.mjs restore .local/peer-backups/node-a-YYYYMMDD .local/peer-restore-tests/node-a-YYYYMMDD
```

Repetir para `.local/browser-peer-node-b`, usando destinos novos para B. Nunca
restaurar sobre a pasta original. Se a origem mudar durante a captura, a operação
falha; escolher outro destino e repetir quando estiver sem escritas. O lock de
processo não é copiado. Não é iniciado nenhum serviço nem ligação blockchain.

O restauro valida hashes, identidade do nó, token privado, assinaturas nativas dos
pagamentos, destinos/preços, manifestos, vínculos de autoria e cadeias assinadas de
CREATE/UPDATE/ROLLBACK. Verifica todas as células e reconstrói cada ficheiro com
dez posições de paridade, comparando tamanho e SHA-256. A confirmação guardada é
histórico, não uma confirmação atual consultada na rede.

As assinaturas e intenções de envio existentes permanecem intactas. A pasta
restaurada recebe `recovery.private.json`: não permite preparar novos pagamentos,
renovar autorização de envio ou iniciar um envio guardado. Pode voltar a verificar
o mesmo `transactionId` quando ligada a um RPC, sem criar uma transação. Este
bloqueio é necessário porque o backup pode ser anterior a um envio entretanto
feito na origem. Uma recuperação operacional exige reconciliar o estado com a
origem/rede; não apagar o marcador para contornar essa verificação. Não executar
a cópia e a origem simultaneamente como se fossem nós distintos: preservam a
mesma identidade. O comando de restauro é um ensaio isolado, não uma promoção
automática para produção.

Os backups contêm chaves de identidade, tokens e assinaturas privadas. O formato
não cifra a pasta; manter acesso restrito e uma cópia externa cifrada. Nunca
publicar no GitHub nem enviar o backup para terceiros. O hash do descritor deteta
corrupção, mas não autentica um backup fornecido por uma origem não confiável.

Ensaio local de 6 novembro 2026: A recuperou 148 células, 7 ficheiros/recibos
(1 pendente); B recuperou 127 células, 6 ficheiros/recibos. Ambos preservaram os
dois históricos, incluindo KasWare revisão 4 e Kastle revisão 3 com rollback.
Não houve assinatura, envio ou consulta à blockchain. Os resultados privados
ficam em `.local/review/peer-backup-restore-result.json`; os dados originais
permaneceram intactos. Isto não substitui testes em outra máquina/rede.

Ensaio seguinte: a cópia restaurada A foi parada, mantendo B na porta 6192 e o
visualizador na 5193. A leitura direta de B validou a cadeia Kastle na revisão
3 ROLLBACK e reconstruiu o ZIP original de 1.782 bytes a partir de dez posições
de paridade, com o SHA-256 esperado. O ensaio no navegador usa a origem desta
aplicação na porta do restauro, separada da aplicação KasWare anteriormente
aberta. O utilizador confirmou a abertura da versão 1, navegação interna, F5 e
Ctrl+F5 com A parado. O ensaio local de leitura após restauro ficou concluído.
Nenhum pedido à carteira ou novo pagamento foi feito. Prova privada:
`.local/review/restored-b-single-peer.json`.

Antes de voltar a ensaios de pagamentos, parar as cópias restauradas e retomar
os peers originais. As cópias 6191/6192 conservam identidades dos originais e o
marcador de recuperação; não são nós novos nem destinos para cobrar pagamentos.
Não executar origem e cópia em simultâneo como identidades independentes.

## Laboratório REST anterior

Executar na raiz do projeto:

    node scripts/backup-local.mjs
    node scripts/backup-local.mjs .local/ownership-lab
    node scripts/verify-backup-restore.mjs .local/backups/network-<data>

O segundo comando de captura permite escolher o laboratório de autoria. Usar no
restauro o caminho exato devolvido pela captura. O ensaio verifica também as
assinaturas persistentes, os endereços assinados e os bytes dos ZIPs originais.
O último restauro deste laboratório recuperou 6 provas reais (CREATE, UPDATE e
rollback com KasWare e Kastle), 2 aplicações, 8 publicações, 21 ficheiros e 4 ZIPs
originais com quatro nós desligados. Ambas as aplicações preservaram a revisão 3
e os manifestos originais como destino atual.

O primeiro comando copia lab/.local/network-lab para uma pasta nova em .local/backups. Inclui dados dos seis nós, manifestos, identidade do operador, journal de versões, recibos e configuração privada dos nós. Esta pasta contém dados sensíveis e é excluída do Git/ZIP. Guardá-la também fora deste computador, em armazenamento privado cifrado; a cópia local não protege contra perda da máquina. O formato de pasta deste piloto não faz cifragem por si só.

Cada ficheiro tem tamanho e SHA-256 no backup-manifest.json; o próprio descritor tem hash. A cópia é comparada com o inventário de origem antes/depois: alterações durante a captura fazem falhar o backup. Ficheiros .tmp não são considerados commits. Não reusar uma cópia incompleta após falha. O hash deteta corrupção, não substitui uma fonte de backup confiável ou autenticidade perante quem tenha acesso a todo o backup.

O restauro só aceita uma pasta de destino inexistente. Valida o descritor, recusa paths absolutos/.., links simbólicos, duplicados e ficheiros adulterados antes de restaurar. O ensaio usa uma pasta nova em .local/restore-tests e seis processos isolados em 5941–5946. Não altera os dados da app original, não usa os tokens/endpoints remotos restaurados e não liga ao RPC blockchain.

Verifica journal de versões/identidade, IDs e apontadores atuais, manifestos, reconstrução SHA-256 de todos os recursos e presença/proteção de repetição dos recibos. Desliga quatro nós dessa cópia e repete a leitura dos ficheiros. Termina apenas os processos que criou. Um operador ainda deve testar as suas rotinas de backup externo e de recuperação em hardware separado.

Ensaio real desta instalação, 1 novembro 2026: backup verificado de 75 ficheiros e 6 336 468 bytes; restaurados 1 endereço estável, 2 publicações, 2 recursos e 2 recibos, com IDs preservados e reconstrução com quatro nós desligados. Resultado e caminhos ficam em .local/restore-tests e .local/backups; nenhum dado privado entra na versão estável ou no GitHub.
