# Nós independentes e laboratório de rede

Estado atual: 78 testes locais aprovados, incluindo preparação isolada das
configurações; base do motor `de209d0` com gateways, autoria propagada,
reconciliação e escrita degradada opt-in. Nenhum ensaio em
máquinas/redes independentes foi ainda concluído. Para a próxima fase seguir
o [guia do primeiro nó externo](EXTERNAL_NODE_TEST.md), com dados novos e sem
reconfigurar o laboratório habitual.

## Experimentar sem servidores

    pnpm install --frozen-lockfile
    pnpm dev:network

Abrir http://127.0.0.1:5190. O comando inicia seis serviços de armazenamento independentes com tokens distintos (:5591–5596), coordenador (:5580), gateway (:5581) e frontend (:5190). Nenhuma infraestrutura externa é criada. O preview anterior na porta 5188 pode continuar ativo.

Dados e configuração com tokens ficam em `lab/.local/network-lab/`, excluídos do Git e do ZIP de código. Tokens não são enviados para o frontend. Cada arranque roda os tokens desta instalação local. O supervisor encerra os processos quando termina; fechar o coordenador isoladamente não deve encerrar nós remotos.

O modo utiliza o mesmo adapter HTTP que pode ligar máquinas distintas, mas seis processos neste computador não provam tolerância à perda do computador nem distribuição geográfica. Os testes `test/remote.test.mjs` automatizam desligar/religar processos e verificar reparação.

## Instalar um nó noutra máquina futuramente

Copiar a árvore completa do projeto e usar inicialmente a execução nativa. O
`Dockerfile.node` básico não foi validado com Docker e não inclui os módulos
adicionais de sincronização de autoria; não o usar para essa campanha sem adaptar
e verificar a imagem. Configurar variáveis privadas num ficheiro local, nunca no Git:

    CELLCLOUD_NODE_ID=0
    CELLCLOUD_NODE_DATA_DIR=/data/cellcloud-node0
    CELLCLOUD_NODE_PORT=5231
    CELLCLOUD_NODE_BIND_HOST=127.0.0.1
    CELLCLOUD_NODE_TOKEN=<segredo aleatório com pelo menos 32 caracteres>
    CELLCLOUD_NODE_QUOTA_BYTES=1073741824
    CELLCLOUD_ENABLE_OWNERSHIP_SYNC=true

Executar `node --env-file=.env.node.local lab/node.mjs`. Para cada nó usar um ID fixo diferente entre 0 e 5, volume persistente próprio e token distinto. Colocar um proxy HTTPS à frente. Não desativar verificação TLS. O token é enviado em Authorization; não colocá-lo no URL.

O coordenador lê `CELLCLOUD_NODES_FILE=/caminho/nodes.private.json`, com a estrutura de `nodes.example.json`. Configurações reais terminadas em `.private.json` são excluídas do Git, Docker build context e exportação. Endpoints fora do loopback exigem HTTPS. A URL não pode conter credenciais, caminhos, query ou fragmento. A identidade retornada pelo nó tem de corresponder ao ID configurado. Não reordenar/reutilizar IDs como se fossem dados intercambiáveis: a distribuição dos índices depende desses seis papéis fixos.

## Disponibilidade e reparação

- Células de 128 KiB e manifestos são guardados por SHA-256 com escrita temporária seguida de rename.
- No modo estrito, os manifestos são replicados nos seis nós antes de reconhecer uma publicação. O modo degradado opt-in exige dez posições de células verificadas por stripe e pelo menos duas cópias verificadas do manifesto, com reparação pendente persistente. Ver DEGRADED_WRITES.md. Perda da cache pode ser recuperada de réplicas verificadas; o inventário permite reencontrar publicações ao arrancar.
- Apontadores de versão têm um histórico Ed25519 do operador, replicado nos seis nós. Escritas exigem quatro confirmações; recuperação sem cache exige quatro réplicas concordantes e a identidade guardada ou chave pública fixada. A migração preserva os IDs existentes. Isto não é um registo na Kaspa. Ver REGISTRY_RECOVERY.md.
- O coordenador verifica e repara periodicamente publicações conhecidas. A variável CELLCLOUD_REPAIR_INTERVAL_MS controla o intervalo (padrão 30 segundos, mínimo 5 segundos, 0 desativa). No laboratório de rede é 5 segundos.
- Reparação repõe células e manifestos no nó designado quando este está online. Exige fragmentos válidos suficientes; não recupera conteúdo abaixo do limiar e não substitui automaticamente um nó perdido por outro operador.
- As quotas incluem células, manifestos e registos; PUT idempotente do mesmo objeto não cobra espaço duas vezes. Com token configurado, o nó exige autenticação para leitura, escrita e inventário; um bind fora de loopback exige token. O nó externo deste guia usa sempre token e proxy HTTPS.
- O gateway e o coordenador não param nem reiniciam nós externos; isso pertence aos operadores. O painel técnico não deve oferecer controlo de processo para esses nós.

Esta reparação não é Proof of Retrievability com incentivos económicos. O coordenador transfere e valida os dados; não há protocolo de desafios on-chain nem pagamento de recompensas.
