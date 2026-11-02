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
descartáveis e ficam excluídos do Git. API 6240, gateway 6241, nós 6251–6256;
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
5. Com A desligado, B permanece acessível. O gateway, alojado em A, fica
   indisponível: este ensaio não implementa failover de gateways.
6. Reinício de A, recuperação da versão e provas persistidas, rollback assinado
   e verificação criptográfica das três provas guardadas.

Usa chaves públicas de fixtures sem fundos. RPC e pagamentos estão desligados.
Não há descoberta P2P autónoma: a replicação usa os endpoints HTTP autenticados
do motor atual e é coordenada pelo laboratório. Os dois processos continuam a
partilhar computador, disco e rede; não demonstram tolerância à perda da máquina.
É uma etapa local útil antes de testar operadores e equipamentos independentes.

## Recibos e idempotência

Executar também `node --test test/receipt-process-recovery.test.mjs
test/submissions.test.mjs` (numa única linha). Estes testes usam RPC simulado,
terminam o processo do motor de recibos e retomam o mesmo ficheiro. Conferem os
mesmos hashes, inputs reservados, histórico e ausência de nova transmissão.
O ensaio de células não usa os recibos reais do utilizador nem permite pagamentos.
