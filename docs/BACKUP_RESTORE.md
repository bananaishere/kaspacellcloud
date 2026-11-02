# Backup persistente e ensaio de restauro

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
