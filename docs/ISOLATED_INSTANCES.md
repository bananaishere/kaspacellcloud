# Duas instâncias locais, seis nós lógicos

Executar a partir da raiz do projeto:

    node scripts/verify-isolated-instances.mjs

O ensaio cria dois processos do sistema operativo. Cada um contém três nós
lógicos em workers isolados, usando o motor existente sem alterar o codec.
São mantidos os seis papéis de distribuição, células de 128 KiB e Reed–Solomon
10+20. Cada nó tem diretório, porta e credencial Bearer próprios. Estas
credenciais autenticam o acesso ao nó; não são identidades de consenso Kaspa.

As pastas `data_node_a` (Nós 01–03) e `data_node_b` (Nós 04–06) ficam num diretório novo sob
`.local/isolated-instances/`. Os ficheiros `*.private.json` contêm credenciais
descartáveis e ficam excluídos do Git. API 6240, gateways A 8001 e B 8002,
entrada com failover 8000, nós 6251–6256 e relays de partição 6261–6266;
usar portas livres. O laboratório do utilizador em 5191/6070/6071 não é alterado.
O teste termina ambos os processos e conserva os dados e `result.json` para
inspeção. A função exportada permite selecionar outras portas e diretório.

Cada pasta inclui `process.log`, com datas, PID, arranques, saídas e etapas do
ensaio. Reinícios acrescentam linhas ao mesmo log. Saída dos workers é encaminhada
com o número do nó lógico. As credenciais são omitidas dos logs.

## O que é verificado

1. Credenciais diferentes e recusa de acesso anónimo ou com token de outro nó.
2. Publicação que atravessa uma stripe, criação e UPDATE assinados; rejeição de
   assinatura com outra chave pública.
3. Iniciar a reconstrução pelo gateway, após apagar a cache de manifesto de teste.
   Uma barreira exclusiva do runner suspende as leituras de células de B antes
   do transporte HTTP. Com o pedido já em curso, terminar o processo B e libertar
   a barreira: as leituras reais de B falham e os três nós de A reconstroem os
   bytes exatos. Não se substituem respostas HTTP por células simuladas.
4. Regresso de B, conferência explícita da `author_pubkey` na aplicação e numa
   réplica de manifesto de B, e reparação de uma célula e réplica eliminadas.
5. Com A desligado, B permanece acessível e o gateway B reconstrói os bytes
   mesmo depois de apagar a sua cache de manifestos. A entrada 8000 tenta A e
   encaminha automaticamente para B, preservando o Host e a versão esperada.
6. Reinício de A, recuperação da versão e provas persistidas, rollback assinado
   e verificação criptográfica das três provas guardadas.

Usa chaves públicas de fixtures sem fundos. RPC e pagamentos estão desligados.
Não há descoberta P2P autónoma: a replicação usa os endpoints HTTP autenticados
do motor atual e é coordenada pelo laboratório. Os dois processos continuam a
partilhar computador, disco e rede; não demonstram tolerância à perda da máquina.
É uma etapa local útil antes de testar operadores e equipamentos independentes.

## Recibos e idempotência

O ensaio inclui isolamento HTTP entre A/B, ativação assinada de v1.2 em A e
reconciliação automática de B após reconexão. Os relays bloqueiam apenas ligações
entre grupos, mantendo os processos e o acesso aos nós do próprio grupo ativos.
São verificadas as células e manifestos recuperados antes da adoção do índice.
O conteúdo é preparado antes da partição; só a ativação assinada ocorre durante
o isolamento. Ver o cenário detalhado em [reconciliação](OWNERSHIP_SYNC.md).

Executar também `node --test test/receipt-process-recovery.test.mjs
test/submissions.test.mjs` (numa única linha). Estes testes usam RPC simulado,
terminam o processo do motor de recibos e retomam o mesmo ficheiro. Conferem os
mesmos hashes, inputs reservados, histórico e ausência de nova transmissão.
O ensaio de células não usa os recibos reais do utilizador nem permite pagamentos.

## Dual Gateway e consistência

O gateway A integra o coordenador. O gateway B é exclusivamente de leitura:
não tem API de uploads, autorização, revisão ou transmissão de pagamentos.
Cada gateway usa a sua cache e os endpoints dos seis nós. O serviço de entrada
corre no supervisor do ensaio, fora dos processos A/B; por isso sobrevive à
paragem de qualquer um deles. No fim, também é terminado.

Cada pedido GET/HEAD funciona como healthcheck passivo: indisponibilidade,
timeout (15 segundos por tentativa) ou resposta 502/503/504 permite tentar B.
O router mantém a mesma origem para o cliente, preserva Host e Range e só envia
a resposta depois de a receber completamente, com teto de 64 MiB. Escritas
são recusadas; não são repetidas operações de autoria ou pagamentos.

B recebe uma âncora inicial do diário com SHA-256 provisionado pelo operador.
Antes de servir, verifica as assinaturas, encadeamento de revisões, autor,
manifestos e Merkle roots usando o mesmo verificador do coordenador. CREATE/UPDATE
são propagados aos seis nós, que verificam as provas independentemente. Gateway B
atualiza o índice em segundo plano. O router consulta e verifica o estado dos
nós, incluindo se iniciar sem histórico. Uma resposta com outro
`X-CellCloud-Manifest` é recusada; sem alternativa correta, devolve HTTP 503,
`X-CellCloud-Error: VERSION_CONSISTENCY_ERROR`, e regista `STALE_GATEWAY_VERSION`.

O ensaio prova a atualização automática de B antes do failover após UPDATE,
o regresso a A e a propagação de rollback. Depois, um router sem histórico
recupera a revisão atual dos nós de B com A desligado. Recusa assinaturas
adulteradas nos seis nós, regressão e replay que altere provas. Testes adicionais
cobrem timeout, versão antiga, ambos indisponíveis, HEAD/Range, snapshot
adulterado, forks assinados, falha de disco e bloqueio de POST.

**Limite de atualidade:** as novas provas são distribuídas automaticamente,
mas não existe consenso global nem quórum de escritores. Peers inacessíveis ou
que ocultem uma atualização podem impedir observar o estado mais recente. A
âncora inicial continua confiada ao operador. Forks válidos são bloqueados e
registados para investigação; não são resolvidos por timestamps.
Ver [protocolo, configuração e limites](OWNERSHIP_SYNC.md).

O supervisor/router continua a ser um ponto de falha, e os processos partilham
hardware. Este ensaio não constitui alta disponibilidade em máquinas distintas,
failover de DNS/HTTPS público ou autorização para ativar mainnet.
