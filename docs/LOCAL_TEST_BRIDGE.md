# Ponte temporária: Vercel → laboratório local

Esta é uma demonstração com coordenador/API e seis nós neste computador.
Não transforma o piloto numa rede global P2P nem elimina a dependência da
máquina local. Sem contratação de servidores.

## Iniciar

### Piloto atual com autoria na Vercel

O diário local em 5191 permanece ligado ao domínio `http://127.0.0.1:5191`.
Não alterar esse domínio nem copiar o diário para a origem pública: as assinaturas
vinculam a origem. O piloto público usa dados separados em `.local/vercel-lab`,
API 6170, gateway 6171 e nós 6181–6186, com domínio de assinatura
`https://kaspacellcloud.vercel.app`.

Iniciar o laboratório com `node scripts/dev-vercel-lab.mjs`. Para usar o RPC de teste
já configurado localmente, iniciar com
`node --env-file=.env.testnet.local scripts/dev-vercel-lab.mjs`.
O ficheiro privado não faz parte do repositório. Envio de pagamentos fica desativado
em ambos os casos. A autoria e os uploads não exigem RPC.

Em PowerShell, iniciar a ponte para este laboratório:

    $env:CELLCLOUD_BRIDGE_API_PORT = '6170'
    $env:CELLCLOUD_BRIDGE_GATEWAY_PORT = '6171'
    node scripts/test-bridge.mjs

Usar o domínio canónico `https://kaspacellcloud.vercel.app` para assinar autoria.
Aliases Vercel podem abrir o frontend, mas não correspondem ao domínio assinado.
O código temporário é copiado em `http://127.0.0.1:5583/` e introduzido apenas no
campo de acesso da app. A ponte permite ler o manifesto original sem o reescrever,
para o navegador verificar o seu hash antes da assinatura.

### Laboratório anterior sem alteração de dados

As instruções seguintes continuam disponíveis para o laboratório 5190/5580.

1. Manter o laboratório de rede (`node --env-file=.env.testnet.local scripts/dev-network.mjs`) ativo.
2. Instalar o executável oficial Cloudflare `cloudflared` em `.local/tools/cloudflared.exe`, verificando o SHA-256 da release oficial.
3. Executar `node scripts/test-bridge.mjs`.
4. Abrir `http://127.0.0.1:5583/` e copiar o código temporário.
5. Configurar **apenas** o endereço HTTPS público anunciado em `CELLCLOUD_PUBLIC_API_URL` no projeto Vercel e reconstruir o frontend. Nunca colocar o código numa variável pública.
6. Na app Vercel, introduzir o código em “Acesso ao serviço” e carregar em “Ligar”.

O código existe apenas em memória e em `.local/bridge/session.private.json`,
excluído do Git. A página local copia-o para a área de transferência sem o
mostrar no ecrã. O frontend mantém o código em memória; depois de atualizar a
página é necessário introduzi-lo novamente.

## Limites

- Expiração automática em duas horas. Também termina ao encerrar o processo ou o computador.
- Um túnel para a API, separado dos túneis dos sites. Cada publicação/endereço estável tem a sua própria origem HTTPS, preservando recursos relativos e isolamento face ao painel.
- Origens permitidas: `https://kaspacellcloud.vercel.app` e `https://kaspacellcloud-bananalab360.vercel.app`. Outros domínios de preview não estão autorizados.
- API com Bearer temporário, lista explícita de rotas, limite de 50 MiB, 8 pedidos simultâneos e 120 pedidos/minuto. Até 12 túneis por sessão.
- Bloqueados: `/api/node`, `/api/repair`, `/api/demo`, `/api/kaspa/broadcast` e quaisquer rotas não permitidas. A configuração devolvida ao frontend indica broadcast desativado.
- Sites publicados são públicos para quem conhecer o link. O código da API nunca vai nos links ou nos sites.
- Quick Tunnels não têm SLA. Os endereços mudam ao reiniciar. Depois de a ponte expirar, a Vercel continua a mostrar a landing, mas a API fica indisponível até configurar/reconstruir com a nova origem ou remover a variável e reconstruir.
- No laboratório 6170, a gestão dos novos endereços exige autoria assinada, mas a lista continua a ser a visão do operador. Não há autenticação/filtragem multiutilizador nem mainnet.

## Evidência desta sessão

Teste no browser em `https://kaspacellcloud.vercel.app/#deploy`: login da API,
upload do HTML descartável de teste, MICRO automático, publicação e reconstrução.
O link HTTPS abriu o conteúdo correto; comparação independente de bytes/SHA-256
guardada em `.local/bridge/verification.json`. Sem transação nem pagamento.

Referências: [Quick Tunnels oficiais](https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/) e [releases cloudflared](https://github.com/cloudflare/cloudflared/releases).
