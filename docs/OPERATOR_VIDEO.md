# Vídeo: o meu primeiro nó CellCloud

Objetivo: mostrar um percurso real de operador em Testnet-10. O teu nó tem pasta,
identidade e quota próprias; não reutilizes as identidades/dados do laboratório.
Não é necessário movimentar KAS para instalar, diagnosticar ou registar um nó.

## Antes de gravar

- Instala Git, Node.js 24, pnpm 11.25.0 e Caddy pelo guia oficial.
- Prepara o hostname e o acesso HTTPS da máquina. Declara no vídeo se DNS/portas
  já estavam configurados; não apresentes essa preparação como automática.
- Usa a app pública: https://kaspacellcloud.vercel.app/?operator-guide=1#nodes.
- Usa ficheiros descartáveis. Não filmes seed, chaves, token de upload, backups
  nem detalhes pessoais no caminho do terminal.
- Confere o estado atual dos registos antes de dizer que és o primeiro operador.

## Guião curto em inglês

**Abertura — mostrar a página Nós**

> I'm bringing my own CellCloud node online on Kaspa Testnet-10. Here's the actual operator setup.

**1. Instalar — copiar os comandos do guia**

Mostra o clone, a instalação e `pnpm verify`. O resultado esperado contém
`verified: true` e `mainnetPayments: false`. Se acelerares o vídeo, identifica
o avanço rápido; não inventes um tempo de instalação garantido.

> The node software is public on GitHub. I install it and verify the package before starting it.

**2. Configurar — o passo 2 da app**

Mostra o teu endereço público e a quota. Descarrega `cellcloud-node.json` e
`Caddyfile` para a pasta do nó. Explica que o hostname/DNS e o acesso externo
precisam de existir; a app prepara os ficheiros, não abre o router.

> The guide prepares the node and HTTPS proxy configuration for my endpoint. My hostname and incoming connections are already configured.

**3. Iniciar — terminais do nó, Caddy e diagnóstico**

Mostra apenas as linhas públicas relevantes. O diagnóstico tem `reachable:true`,
`signedHandshake:true`, `network:testnet-10` e `nodeId`. Compara o nodeId com o
arranque e guarda-o em `expectedNodeId`.

> The node is running. This diagnostic verifies its signed identity. No wallet or payment is needed to register it.

**4. Registar — rever o perfil e publicar no GitHub**

Mostra os cinco campos públicos do perfil e a publicação da issue. Nunca inclui
tokens ou ficheiros de configuração completos no registo público.

> I register the public endpoint and node identity once. The app collects the registration automatically and checks whether the node responds.

**Fecho — mostrar o estado real**

Espera pela recolha do perfil, aproximadamente dois minutos, e pela verificação
do nó. Mostra o cartão como ativo apenas se tiver respondido. Um registo sozinho
não demonstra disponibilidade. Se o nó ainda não responder, mostra o erro e corrige.

> My node is now responding to the app. Next, we need independent operators to test availability, replication and recovery together.

## Próxima demonstração

Se tiveres acesso a outro dispositivo/rede, abre a app aí e verifica o nó. Esse
é um ensaio de alcance externo. Testar no próprio computador do nó não demonstra
o mesmo. Depois precisamos de outro operador independente para testar cópias,
falhas, reinícios e retenção. A demonstração inicial não prova tudo isso.

Para uma publicação com tKAS, a autorização de upload e o visualizador HTTPS são
passos separados. Não declares a nuvem completa validada só porque o nó ficou ativo.
