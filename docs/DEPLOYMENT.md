# Publicação do piloto

O domínio oficial é **https://kaspacell.cloud/**. A app é servida exclusivamente pelo Cloudflare Worker.

## Componentes

- **Cloudflare Worker:** serve `dist/`, os assets estáticos, os links de publicação e o diretório público de correio.
- **Cloudflare D1:** guarda os links de publicação (`PUBLICATION_LINKS`).
- **Cloudflare viewer:** serve o visualizador isolado em `https://{site}.kaspacell.cloud`.
- **k@sMail:** mantém por agora `https://kasmail.ramalholab.workers.dev` até existir domínio oficial próprio.
- **Nós de armazenamento CellCloud:** guardam as células e os manifestos. Não são servidos pelo Worker.

## Build

Requisitos: Node.js 24.x e pnpm 11.25.0.

```sh
pnpm install --frozen-lockfile
pnpm build
```

O build cria `dist/` e, em CI Cloudflare (`WORKERS_CI=1` ou `CF_PAGES=1`), gera `_redirects` e `_headers` a partir de `cloudflare-headers.json`.

## Variáveis de build

| Variável | Uso |
| --- | --- |
| `VITE_PUBLIC_TESTNET=true` | Ativa o percurso público Testnet-10 |
| `VITE_VIEWER_URL` | Opcional; por omissão usa `https://{site}.kaspacell.cloud` |
| `VITE_SHORT_LINKS=true` | Ativa os links curtos servidos pelo Worker |
| `WORKERS_CI=1` ou `CF_PAGES=1` | Identifica o build Cloudflare |

Não configurar origens `localhost` em builds públicos.

## Deployment

O Worker é definido em `wrangler.jsonc`:

- `name`: `kaspacellcloud`
- `main`: `cloudflare-worker.mjs`
- assets: `./dist`
- D1: `PUBLICATION_LINKS`
- `workers_dev`: `false`

O domínio `kaspacell.cloud` é o único domínio público da app.

```sh
npx wrangler deploy
```

O deploy do frontend não inicia nem configura os nós de armazenamento. A disponibilidade do conteúdo depende dos nós que guardam as células.

## Diretório de correio

`/api/mail-operators` no Worker lê o diretório público verificado de `Kaspa-CellCloud-Storage-Node` e valida rede, origem, operadores e atualidade. O k@sMail usa por agora `https://kasmail.ramalholab.workers.dev`.

## Verificação após publicação

1. Abrir `https://kaspacell.cloud/` sem parâmetros e confirmar a versão publicada.
2. Publicar um ficheiro pequeno e abrir o link pelo explorador.
3. Confirmar a assinatura, o envio e as 10 confirmações na Testnet-10.
4. Confirmar que o visualizador abre numa origem `*.kaspacell.cloud`.
5. Confirmar que `/api/mail-operators` responde com o diretório revisto.
6. Confirmar que o build não contém origens ou configurações descontinuadas.

## Limites

- Mainnet desativada.
- Sem garantia de retenção permanente.
- Sem Proof of Retrievability, contratos de armazenamento ou recompensas automáticas.
- A disponibilidade depende dos nós de armazenamento e do visualizador.
- Testes entre máquinas e redes independentes continuam pendentes.
