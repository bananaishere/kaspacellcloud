# Registo local de aplicações e recuperação

Cada criação, atualização ou rollback acrescenta uma revisão assinada com Ed25519 pelo operador local. As revisões ligam o UUID da aplicação ao manifesto e à revisão anterior. Os seis nós autenticados guardam o histórico; quatro respostas de escrita são necessárias para confirmar a alteração. Este registo não usa a carteira Kaspa, não prova propriedade por utilizador e não cria transações na blockchain.

O arranque migra automaticamente o antigo `versions.json`, preservando UUID, histórico e destino atual. Conserva uma cópia de migração. O JSON antigo passa a ser apenas um espelho; o histórico assinado é a fonte de verdade.

## Backup antes de perder o coordenador

No laboratório de rede, executar:

    node scripts/backup-version-identity.mjs

O comando cria `.local/backups/version-identity-<data>.private.json`. Não imprime a chave. Copiar esse ficheiro para armazenamento privado separado deste computador. Uma segunda cópia no mesmo disco não protege contra perda da máquina. Para outro diretório de dados, definir `CELLCLOUD_VERSION_IDENTITY_FILE` com o caminho do ficheiro original antes de executar o comando.

A identidade fica por defeito em `<CELLCLOUD_DATA_DIR>/version-identity.private.json`; no laboratório é `lab/.local/network-lab/coordinator/version-identity.private.json`. Não a publicar nem a partilhar. A propriedade `publicKey` pode ser guardada separadamente para recuperação em leitura. Os backups e dados locais são excluídos da exportação de código; o ZIP do projeto não é um backup dos sites.

## Recuperar

Restaurar a identidade privada no seu caminho original ou configurar `CELLCLOUD_VERSION_IDENTITY_FILE`. Configurar os mesmos seis nós e tokens privados, com IDs 0–5 preservados. Reiniciar o coordenador. Se as caches locais desapareceram, exige quatro nós com o mesmo histórico válido e sem uma revisão divergente observada. Os manifestos e conteúdo continuam sujeitos aos seus próprios limiares de recuperação.

Se só existe a chave pública, definir `CELLCLOUD_VERSION_PUBLIC_KEY` com o valor base64 DER/SPKI de `publicKey` e deixar ausente o ficheiro da identidade privada. Permite recuperar e servir o histórico em leitura; não permite novas atualizações. Não se escolhe automaticamente uma chave pública recebida dos nós: isso permitiria aceitar outra identidade.

Se a identidade desaparecer mas existirem caches ou registos nos nós, o sistema exige backup em vez de criar silenciosamente outro operador. Guardar a identidade fora dos nós continua a ser necessário.

## Falhas e limites

Com menos de quatro confirmações, a alteração fica pendente e a interface não a apresenta como sucesso. Podem existir escritas parciais nos nós. Manter a seleção e repetir quando houver quatro nós disponíveis; a repetição confirma a mesma operação. No arranque, uma pendência é reconciliada antes de servir; sem quórum, o arranque pode falhar de forma conservadora.

Uma cache assinada válida permite servir o estado já confirmado com menos réplicas, desde que não se observe divergência. Sem cache, a recuperação exige quatro réplicas concordantes. Isto difere da reconstrução de conteúdo, que pode funcionar com apenas dois nós.

O ciclo de manutenção repõe réplicas ausentes ou antigas. Históricos válidos divergentes são rejeitados e exigem investigação; não são resolvidos escolhendo arbitrariamente o mais longo. Usar apenas um coordenador escritor por identidade. Esta implementação não é consenso bizantino, descoberta P2P ou arquitetura active-active.

Limite do piloto: 1000 revisões e 4 MiB por histórico. A identidade Ed25519 é distinta das carteiras KasWare/Kastle. A autenticação por token continua a ser de operador único. Testes locais não substituem ensaios entre máquinas nem auditoria externa.
