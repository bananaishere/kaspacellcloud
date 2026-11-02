# Primeiro ensaio numa máquina e rede independentes

**Arquivado por decisão do utilizador:** preparação externa/VPS cancelada em
2 novembro 2026. Nenhum arranque está autorizado ou agendado por este guia.
O trabalho atual segue [o fluxo local com carteira](LOCAL_TESTNET_FLOW.md).
As secções seguintes preservam o plano anterior, não uma tarefa em curso.

Estado em 2 novembro 2026: **preparação de código/configurações concluída para
as duas etapas; standby à espera de infraestrutura WAN**. Ainda não executado
externamente. A base do motor foi validada em `de209d0` com 77 testes; a preparação
isolada acrescenta um teste, totalizando 78 aprovados e build concluído.
Não é necessário novo pagamento para validar armazenamento, autoria ou reparação.

## Configurações em standby

Executar `node scripts/prepare-external-lab.mjs` gera um plano novo sob
`.local/external-standby/`, sem arrancar processos, abrir portas ou pedir
certificados. Uma preparação já foi criada em `plan-juOUwL`. O gerador nunca
reescreve o laboratório 5191 nem um plano anterior.

| Plano | Local | Remoto | Portas locais |
| --- | --- | --- | --- |
| `stage-1` | Nós 0–4 | Nó 5 | Frontend 5192, API 6420, gateway 6421, nós 6431–6435 |
| `stage-2` | Nós 0–2, 15 posições/stripe | Nós 3–5, 15 posições/stripe | Frontend 5193, API 6540, gateway 6541, nós 6551–6553 |

Cada pasta contém `local/` com os envs dos nós, `.env.coordinator.local` e
`nodes.private.json`; `remote/` contém os envs remotos e os modelos NGINX HTTPS.
Os tokens aleatórios foram gerados em ficheiros privados e não aparecem no
`plan.json` de acompanhamento. Todo o diretório `.local` está excluído do Git.
Não copiar os envs privados para relatórios ou commits.

Os hostnames `*.example.invalid` são marcadores de espera. Antes de arrancar,
substituí-los no ficheiro privado de endpoints e nos modelos HTTPS pelo hostname
real e disponibilizar os certificados correspondentes. O plano regista
`servicesStarted: false` e `tlsValidated: false`: configuração preparada não é
prova de handshake TLS, conectividade WAN ou alta disponibilidade.

Nos envs gerados, os dados locais usam caminhos absolutos novos. Os caminhos
remotos são relativos à raiz da cópia do projeto no destino. Para arrancar depois
da validação da infraestrutura, usar os comandos das secções seguintes com o
caminho do env gerado, em vez de criar novamente tokens ou ficheiros. Começar
sempre em modo estrito; RPC e pagamentos estão desativados nos dois planos.

O modelo `config/external/nginx-node.conf.example` conserva `Authorization` e
`Origin`. Não contorna CORS: o coordenador comunica por HTTP entre serviços,
enquanto o nó continua a recusar pedidos de browser com `Origin`. O modelo segue
as diretivas documentadas de [HTTPS](https://nginx.org/en/docs/http/configuring_https_servers.html),
[proxy](https://nginx.org/en/docs/http/ngx_http_proxy_module.html) e
[limite de corpo](https://nginx.org/en/docs/http/ngx_http_core_module.html#client_max_body_size).
Executar `nginx -t` no destino após adaptar DNS/certificados; a sintaxe instalada
e o handshake ainda não foram testados neste ambiente.

## Objetivo e topologia

| Etapa | Computador atual | Outra máquina, noutra rede | O que comprova |
| --- | --- | --- | --- |
| 1 | Coordenador, gateway e nós 0–4 | Nó 5, dados novos | HTTPS, autenticação, leitura/escrita, reinício e reparação através da Internet |
| 2 | Coordenador e nós 0–2 | Nós 3–5, diretórios e tokens distintos | Reconstrução com um grupo de três nós indisponível |

Um nó guarda cinco posições por stripe, enquanto Reed–Solomon exige dez. Um
único nó externo não consegue recuperar sozinho um ficheiro após perder os cinco
nós locais. Três nós lógicos no segundo computador permitem o ensaio por grupos,
mas ainda partilham a falha desse segundo computador. Não são seis operadores.

## 1. Preparar o destino e a versão

É necessário outro computador/operador disponível, idealmente noutra rede, com
disco persistente, capacidade para manter um processo ativo e endpoint HTTPS
alcançável pelo coordenador. Se ainda não existir, esta fase continua pendente;
não foi contratado serviço nem criada exposição pública por esta documentação.

Usar Node.js 24.x, conforme `package.json`, e a mesma revisão de código nas duas
máquinas. Os commits locais recentes podem ainda não estar no GitHub: não assumir
que um clone remoto já inclui estas funcionalidades. Transferir uma cópia limpa
ou publicar a revisão após autorização. Para preparar a cópia limpa local:

    node scripts/export-source.mjs

O comando produz `.local/releases/kaspa-cellcloud-source.zip`, sem dados locais,
ficheiros `.env` privados, logs ou `*.private.json`. Registar o SHA-256 do ZIP e
conferir no destino antes de extrair. Instalar com `pnpm install --frozen-lockfile`.
Registar também a revisão de origem; o ZIP não contém o diretório Git.

Começar com diretórios vazios e apenas fixtures descartáveis. Não substituir um
ID do laboratório atual nem reutilizar os seus volumes, tokens, recibos ou provas.
O `Dockerfile.node` atual não é o caminho recomendado para este primeiro ensaio:
não foi validado com Docker e não inclui todos os módulos de sincronização de
autoria. Usar inicialmente a execução nativa com a árvore completa do projeto.

## 2. Configurar o nó externo 5

No destino, criar `.env.node.external.local` privado, fora do controlo de versões:

    CELLCLOUD_NODE_ID=5
    CELLCLOUD_NODE_DATA_DIR=/caminho/absoluto/para/cellcloud-external-node5
    CELLCLOUD_NODE_PORT=5231
    CELLCLOUD_NODE_BIND_HOST=127.0.0.1
    CELLCLOUD_NODE_TOKEN=SUBSTITUIR_POR_SEGREDO_ALEATORIO_UNICO
    CELLCLOUD_NODE_QUOTA_BYTES=1073741824
    CELLCLOUD_ENABLE_OWNERSHIP_SYNC=true

Adaptar o caminho absoluto ao sistema operativo. O token deve ser aleatório,
exclusivo deste nó e ter pelo menos 32 caracteres. Guardá-lo apenas no destino
e no ficheiro privado de endpoints do coordenador. Não é uma seed nem chave de
carteira. Restringir acesso ao ficheiro e ao diretório de dados.

Arrancar a partir da raiz da cópia do projeto:

    node --env-file=.env.node.external.local lab/node.mjs

Colocar HTTPS com certificado válido à frente de `127.0.0.1:5231`, por exemplo
num hostname dedicado `node5.example.com`, substituído por um domínio real do
operador. Manter o processo Node em loopback e expor apenas o proxy necessário.
Preservar método, path e header `Authorization`; não remover a autenticação do nó.
O proxy precisa de suportar corpos de até 8 MiB para os diários de autoria.

O endpoint usado pelo coordenador tem de ser a raiz do hostname: sem path,
credenciais, query ou fragmento. Não desativar TLS nem usar HTTP fora do loopback.
Validar conectividade/certificado, firewall/NAT e persistência do volume antes de
iniciar o ensaio. Um túnel temporário não demonstra disponibilidade permanente.

## 3. Verificar acesso antes de enviar ficheiros

Fazer os pedidos pelo coordenador, não pelo navegador: os nós recusam requests
com `Origin`. Confirmar `401` sem token e com token errado. Com o token correto,
`GET https://<hostname>/health` deve devolver `id: 5` e a quota configurada.

Para evitar o token na linha de comandos, criar um ficheiro privado
`.local/healthcheck.private.conf` e usar `curl --config` (no PowerShell, `curl.exe`):

    url = "https://node5.example.com/health"
    header = "Authorization: Bearer SUBSTITUIR_PELO_TOKEN_REAL"
    connect-timeout = 10
    max-time = 20
    show-error

Nunca publicar esse ficheiro ou copiar o token para relatórios. Registar apenas
status HTTP, ID, quota e datas. Certificado inválido, redirecionamento inesperado,
ID incorreto ou aceitação sem autenticação impedem continuar.

## 4. Preparar um laboratório local separado

Criar cinco nós locais novos, IDs 0–4, cada um com diretório/token próprio e
portas 6431–6435. Usar ficheiros `.env.external-node-0.local` até
`.env.external-node-4.local`, adaptando o exemplo anterior. Arrancar cada nó com
`node --env-file=<ficheiro> lab/node.mjs` e manter os processos ativos.

Criar `.local/external-lab/nodes.private.json`, a partir de `nodes.example.json`:
manter exatamente seis IDs 0–5; apontar 0–4 para os endpoints loopback e 5 para
o hostname HTTPS externo, com os respetivos tokens privados. Não usar
`scripts/dev-network.mjs` para gerir este nó remoto: esse supervisor cria os seis
nós locais e gera novamente os seus tokens.

Criar `.env.external-coordinator.local` privado com os campos seguintes:

    CELLCLOUD_API_PORT=6420
    CELLCLOUD_GATEWAY_PORT=6421
    CELLCLOUD_GATEWAY_PUBLIC_PORT=6421
    CELLCLOUD_FRONTEND_PORT=5192
    CELLCLOUD_BIND_HOST=127.0.0.1
    CELLCLOUD_DATA_DIR=.local/external-lab/coordinator
    CELLCLOUD_NODES_FILE=.local/external-lab/nodes.private.json
    CELLCLOUD_GATEWAY_DOMAIN=localhost
    CELLCLOUD_GATEWAY_SCHEME=http
    CELLCLOUD_ALLOWED_ORIGINS=http://127.0.0.1:5192,http://localhost:5192
    CELLCLOUD_ACCESS_TOKEN=SUBSTITUIR_POR_OUTRO_SEGREDO_ALEATORIO
    CELLCLOUD_ENABLE_EXPERIMENTAL_OWNERSHIP=true
    CELLCLOUD_ENABLE_OWNED_ALIASES=true
    CELLCLOUD_OWNERSHIP_DOMAIN=http://127.0.0.1:5192
    CELLCLOUD_ENABLE_OWNERSHIP_SYNC=true
    CELLCLOUD_REPAIR_INTERVAL_MS=5000
    CELLCLOUD_ALLOW_DEGRADED_WRITES=false
    CELLCLOUD_KASPA_RPC_URL=
    CELLCLOUD_ENABLE_TESTNET_BROADCAST=false
    CELLCLOUD_PUBLIC_API_URL=

Começar em modo estrito. Compilar e arrancar backend e frontend em processos
separados, a partir da raiz do projeto:

    pnpm build
    node --env-file=.env.external-coordinator.local lab/server.mjs
    node --env-file=.env.external-coordinator.local serve.mjs

Abrir `http://127.0.0.1:5192/` e introduzir o código privado do coordenador quando
solicitado. O backend/gateway continuam locais; apenas o nó 5 está externo.
Não expor o frontend/API à Internet nesta primeira fase. A app habitual 5191 é
preservada. Confirmar seis nós online antes de publicar.

## 5. Executar e registar a matriz externa

| Ensaio | Ação controlada | Critério de aprovação |
| --- | --- | --- |
| Conteúdo | Publicar ZIP Web e ZIP Drive pequenos | Recursos, manifesto e ZIP original com SHA-256 iguais à origem |
| Autoria | CREATE, UPDATE e rollback com carteira testnet | Nó externo verifica as provas e conserva a referência correta; sem pagamento |
| Reinício | Reiniciar apenas o processo do nó 5, com o mesmo volume/token | Mesma identidade lógica, conteúdo e índice verificado recuperados |
| Perda de rede | Bloquear apenas a ligação entre coordenador e nó 5 | Indisponibilidade observada; nenhuma confirmação falsa de réplica |
| Escrita degradada | Depois do ensaio estrito, ativar o modo opt-in e carregar novo ZIP durante a falha | Quórum por stripe verificado, pendência persistente e leitura dos bytes corretos |
| Reconexão | Restabelecer a ligação sem repair manual | Fila esvaziada apenas após verificar células e manifesto; estado assinado atualizado |
| Restauro | Backup e restauro num diretório novo, com identidade/âncora adequadas | Hashes e estado preservados sem sobrescrever os dados ativos |

Guardar revisão do código, versões dos runtimes, topologia, IDs, quotas,
manifest IDs, hashes dos ficheiros, revisão/`issuedAt` assinado, datas UTC,
latência, bytes transferidos e logs de ambos os lados sem segredos. Medir a
operação real: o timeout atual do adapter HTTP dos nós é de dez segundos.
Não usar a carteira de pagamentos reais nem fundos mainnet.

## 6. Passar para dois grupos de três nós

Só depois da etapa 1, preparar nós 3–5 no segundo computador, com diretórios,
tokens, portas e hostnames HTTPS distintos. Criar um conjunto novo de fixtures
ou realizar migração verificada; não trocar os destinos de dados únicos sem cópia.
Com os seis nós completos, desligar o grupo local e reconstruir através dos
três externos. Repetir no sentido inverso e durante uma partição.

O caso principal aprovado para a Etapa 2 é desligar a **máquina remota inteira**,
parando simultaneamente os nós 3–5. Antes da falha, confirmar publicação estrita
completa, 30 posições e seis manifestos. Na falha, verificar os três nós locais
online e os três remotos indisponíveis; reconstruir todos os recursos e ZIPs
originais pelo gateway local, comparar SHA-256 e confirmar 15 posições disponíveis
por stripe, acima do limiar de dez. No regresso da máquina remota, usar os mesmos
IDs, tokens e volumes; esperar pela autocura e conferir todas as células,
manifestos e provas sem repair manual. Guardar logs dos dois lados.

Desligar a máquina simula indisponibilidade, não destruição permanente do disco.
Um ensaio adicional de substituição deve usar apenas fixtures e novos volumes
vazios, preservando os volumes anteriores e backups. Não apagar dados únicos
para simular perda total. A recuperação é aprovada apenas após ler e verificar
os conteúdos a partir das réplicas reconstruídas.

Para acesso público e failover de gateway entre redes, ainda falta preparar a
exposição HTTPS/DNS do gateway externo e redundância do ponto de entrada. O
runner atual de Dual Gateway e o router são limitados ao loopback, conforme o
código; não basta alterar uma porta para os publicar. O serviço de entrada no
computador atual continua a ser um ponto de falha.

## Fecho da campanha

Considerar a etapa aprovada apenas com evidência repetível dos critérios acima,
backup fora da máquina e explicação das falhas observadas. Atualizar
`docs/VERIFICATION.md` com resultados reais; não converter preparação em teste
aprovado. Continuam pendentes revisão independente, operação prolongada,
retenção/incentivos, faturação UPDATE e critérios de `MAINNET_READINESS.md`.
