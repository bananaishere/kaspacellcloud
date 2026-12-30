# KaspaCell Cloud

Células na Kaspa: páginas, álbuns, imagens e ficheiros guardados em transações Kaspa, com um link para partilhar, um explorador que verifica cada byte e um **Cofre** privado cifrado no browser.

**App em produção (piloto): <https://kaspacell.cloud>** · by [RamalhoDigital](https://ramalhodigital.ramalholab.workers.dev/) · código aberto (MIT)

> **Testnet-10 apenas.** Mainnet desativada. Os tKAS não têm valor real.

## O que a app faz

- **Landing page** (`/`) — hero animado original, tema escuro/claro, PT/EN e secção de preços.
- **Preços e cotação no topo** — a barra do topo mostra sempre os preços (Publicação `0.30 KAS` e Mensal `14.90 KAS`, com link para “Como funciona”) e a cotação do KAS em três linhas (`$KAS`, `USD 0,0211`, `EUR 0,0199`), com a última atualização no tooltip. O Worker/server obtém a cotação pública através de `/api/quote` (CoinGecko, com fallback CoinPaprika, cache de 5 minutos); o browser só contacta a KaspaCell, sem cookies nem credenciais. Em tablets estreitos a cotação oculta-se para dar espaço; em ecrãs móveis o topo fica só com as ações da app.
- **Criar** (`/criar`)
  - **13 modelos de página sem código**: Cartão de contacto, Página simples (título, mensagem, imagem e QR), Menu / Loja, Ligações, Convite / Evento, Código QR, Nota / Anúncio, Produto, Currículo, Perguntas frequentes, Lista de tarefas, Receita e Portfólio. O seletor mostra os 6 principais e permite expandir para os 13.
  - **Estilo**: 6 cores, 4 estilos (Papel, Claro, Escuro, Papel antigo), 5 letras, 4 fundos (liso, gradiente, pontos, linhas) aplicáveis à página, ao cartão ou a ambos, cantos redondos/retos e cor personalizada. Opções extra em “Mais opções”.
  - **Foto de perfil** opcional no Cartão de contacto, Currículo e Portfólio (substitui as iniciais).
  - **Álbum público** (até 16 fotos, legendas, capa, cor/estilo, qualidade Alta/Média/Pequena), **Imagem** (Original/Alta/Média/Pequena) e **PDF / Ficheiro** (até 5,76 MB, células de 45 KB + manifesto). Cada célula é uma transação e uma assinatura na carteira.
  - Publicação passo a passo com estimativa de taxa de rede + fee da app, preview ao vivo (telemóvel/desktop), resultado com link, QR, cópia `.kcell.json` e abertura no explorador.
- **As minhas células** (`/celulas`) — biblioteca pelo endereço da carteira (catálogo + cópia local): pesquisa, filtros, abrir, copiar link, descarregar cópia e esconder da lista.
- **Cofre** (`/cofre`) — itens privados cifrados no browser com AES-256-GCM e chave derivada por PBKDF2-SHA256 (310 000 iterações, salt do endereço): notas, despesas (com recibos, totais por moeda e exportação CSV), marcadores e ficheiros com álbuns. **Álbuns partilhados com palavra-passe** (fotos e metadados re-cifrados; o link `/c/<txid>` só abre com a palavra-passe; sem autodestruição).
- **Explorador**
  - `/abrir` dentro da app (item “Explorador” na sidebar): colar link/txid, exemplos e aberturas recentes.
  - `/c/<txid>`: página pública autónoma, sem sidebar, com o logótipo a voltar à landing page. Confirma o arquivo contra o txid com o WASM oficial da Kaspa (ou lê a cadeia), verifica SHA-256 de ficheiros/álbuns e mostra páginas em `iframe sandbox`. Quando aberto a partir de dentro da app, mostra “← Voltar”; num link partilhado aberto diretamente, só tem o logótipo → landing e “Criar outra célula”.
- **Mobile** — o botão de menu no canto superior esquerdo abre uma gaveta (84vw, máx. 320 px) com as páginas, botão de fechar, fundo da app desfocado e sem gestos de deslizar (o gesto horizontal do browser fica bloqueado para não mudar de página). Layout adaptado a telemóvel: letras e botões maiores, campos a 16 px (sem zoom no iOS), listas do Criar empilhadas, ações do Cofre em grelha 2×2 e **todos os popups** (carteira, itens do Cofre, álbum e confirmação) como bottom sheets com cabeçalho fixo, arrastar/fechar e fundo desfocado.
- **Documentação na app** — `/como-funciona` (guia completo, 10 secções + 15 FAQ, PT/EN), `/privacidade`, `/seguranca` e `/termos`; rodapé em todas as páginas com crédito `by RamalhoDigital`.
- **PT/EN**, tema escuro/claro, desktop e mobile; carteiras **KasWare, Kastle e Kaspire** em Testnet-10.

## Preços e planos (Testnet-10)

As mesmas regras aplicam-se ao **Criar** e ao **Cofre** (notas, despesas, marcadores, ficheiros e álbuns partilhados). Valores em **tKAS de teste**; a taxa de rede Kaspa é sempre à parte.

| Plano | Valor | Regras |
| --- | --- | --- |
| Por publicação | **0,30 KAS** | Cobrada uma única vez, na 1.ª transação da publicação, como output extra para a tesouraria. As transações seguintes pagam apenas a rede. |
| Mensal (promoção) | **14,90 KAS / 30 dias** | Pré-pago, ligado à carteira que pagou, sem renovação automática. Cobre todas as publicações feitas com essa carteira. |

- Com o plano ativo, o cartão mostra apenas “Plano mensal ativo · Ativo por 30 dias · sem fee da KaspaCell até dd/mm”; não aparecem opções “Por publicação/Mensal” nem botão de renovação. Depois de expirar, as opções voltam com o aviso da data e “Ativar mensal · 14.90 KAS”.
- “Mensal” selecionado mas não ativado bloqueia Publicar/Guardar até ativar ou voltar a “Por publicação”.
- **Retomar publicação**: se uma publicação multi-transação falhar depois de a 1.ª transação ter sido aceite, o botão “Retomar publicação” reaproveita as transações já aceites e não cobra a fee outra vez.
- O mensal compensa a partir de ~50 publicações/mês (14,90 ÷ 0,30 ≈ 49,7).
- Configuração em [`js/pricing.js`](js/pricing.js): inclui o endereço público da tesouraria TN10. A chave da tesouraria **não** está no repositório.
- Validação no servidor: `POST /api/cells` exige a fee na 1.ª transação ou plano mensal ativo (`402 FEE_REQUIRED` caso contrário); `GET/POST /api/subscription` consulta/ativa o plano. A blockchain em si não depende do catálogo.

## Como funciona por dentro

Cada célula é uma transação Kaspa com payload **KCL1** (`4b 43 4c 31` + tipo + corpo). O link é o txid da página ou do manifesto. A carteira só assina; a app valida o payload e submete a transação assinada por um nó público wRPC.

| Tipo | Conteúdo | Uso |
| --- | --- | --- |
| 1 | índice + dados | chunk de ficheiro (até 48 000 B; criador usa 45 000 B) |
| 2 | JSON com nome, MIME, tamanho, SHA-256, chunks | manifesto de ficheiro |
| 3 | HTML UTF-8 até 48 KB | página |
| 4 | IV 12 B + ciphertext AES-GCM | item do Cofre |
| 5 | JSON com IV, tamanho, SHA-256, chunks | manifesto do Cofre |
| 6 | JSON com título, descrição, paleta, estilo, fotos | álbum público |
| 7 | JSON com PBKDF2-SHA256, iterações, salt, metadados cifrados | álbum partilhado com palavra-passe |

- **Arquivo e catálogo** — os nós normais da Kaspa só guardam histórico recente (~30 h). O Worker da Cloudflare guarda uma cópia assinada das transações (confirmada contra o txid no visualizador) e um catálogo por endereço em D1: tabelas `cells`, `txs`, `subscriptions`, `payments`.
- **API** — `/api/health`, `GET/POST /api/cells`, `GET /api/archive/<txid>`, `GET/POST /api/subscription`, `GET /api/quote`. Localmente em `server.mjs`; em produção em `cloudflare/worker.mjs` + D1.
- **Sem nós obrigatórios** — usa nós públicos wRPC (`vector-10.kaspa.green`, `photon-10.kaspa.red`, `electron-10.kaspa.blue`) e a API pública `api-tn10.kaspa.org`. Pode ser corrida localmente ou auto-hospedada.
- **Sem contas** — a carteira é a identidade; a app nunca pede seed/chave privada e não guarda fundos. O Cofre nunca sai do browser em claro; o servidor guarda apenas ciphertext e metadados mínimos.

## Estrutura do repositório

```
index.html, app.js, app.css     shell (sidebar/topbar/rotas/landing/explorador), tema, idioma, menu mobile
js/cell.js                      formato KCL1, transações, RPC, API pública, verificação
js/pricing.js                   preços, tesouraria, payload/estado do plano mensal
js/publish.js                   motor de publicação, fee na 1.ª transação, retomar, ativar mensal
js/plan-ui.js                   seletor de plano (Criar + Cofre)
js/templates.js, js/editor.js   modelos, estilos, foto de perfil, qualidade de imagem, editor Criar
js/images.js                    redução de imagens no browser
js/vault.js, js/vault-crypto.js Cofre (notas, despesas/recibos/CSV, marcadores, ficheiros/álbuns, partilha)
js/library.js                   As minhas células
js/viewer.js                    Explorador (/abrir) e visualizador público (/c/<txid>)
js/landing.js                   landing page
js/quote.js                     cotação KAS/USD e KAS/EUR no topo (CoinGecko, sem cookies)
js/guide.js, js/legal.js        Como funciona (PT/EN), Privacidade, Segurança, Termos
js/wallet.js, js/i18n.js, js/ui.js, js/qr.js, js/api.js, js/local.js, js/backup.js
server.mjs, server/catalog.mjs  servidor local + catálogo/arquivo/subscrições
cloudflare/worker.mjs, cells.sql Worker + D1 (produção)
public/                         concept.css, favicon, brand, exemplos, qrcode (MIT)
scripts/build.mjs               copia o app estático para dist/
tests/                          testes node:test (41)
docs/VALIDATION.md              resumo da validação atual
vendor/kaspa-web, vendor/kaspa  WASM oficial da Kaspa (browser) e SDK Node (testes)
wrangler.jsonc, wrangler.example.jsonc  deploy Cloudflare (produção / exemplo)
```

## Correr localmente

Requisitos: Node.js ≥ 24.

```powershell
node server.mjs        # http://localhost:5188  (catálogo/arquivo em .local/cells-server)
npm test               # 41 testes
npm run build          # copia o app estático para dist/
```

Sem dependências de runtime: JavaScript puro (ES modules), WASM oficial da Kaspa vendorizado e `qrcode-generator` (MIT) em `public/vendor/`.

## Deploy (Cloudflare Worker + D1)

Produção: Worker `kaspacellcloud` + D1 `cellcloud-cells` (`wrangler.jsonc`). Para uma instalação nova, copia `wrangler.example.jsonc` para `wrangler.jsonc`, cria a D1, aplica o esquema e publica:

```powershell
npm run build
npx wrangler d1 create cellcloud-cells
npx wrangler d1 execute cellcloud-cells --remote --file=cloudflare/cells.sql
npx wrangler deploy
```

Antes de um lançamento em mainnet: substituir o endereço da tesouraria em `js/pricing.js`, garantir a chave da tesouraria fora do repositório e ativar a rede apenas depois de uma decisão explícita. A mainnet está bloqueada neste código (`testnet-10`).

## Documentação, privacidade e segurança

- Na app: `/como-funciona`, `/privacidade`, `/seguranca`, `/termos` (PT/EN, atualizados a 28 de dezembro de 2026).
- Cofre: AES-256-GCM, PBKDF2-SHA256 (310 000 iterações), sem recuperação de palavra-passe.
- Páginas de utilizadores em `iframe sandbox`; arquivo confirmado contra o txid; carteira com timeout de 90 s e bloqueio de pedidos pendentes.
- Cotação KAS: obtida pelo Worker/server em `/api/quote` (CoinGecko, cache de 5 min); o browser só fala com a KaspaCell e nunca envia dados da carteira nem conteúdo.
- Vulnerabilidades: abrir um security advisory privado em <https://github.com/bananaishere/kaspacellcloud/security/advisories>.

## Validação

Ver [`docs/VALIDATION.md`](docs/VALIDATION.md): 41/41 testes, auditoria PT/EN (21 páginas por idioma, sem resíduos), menu mobile, preços 0,30 KAS / 14,90 KAS, cotação KAS/USD e KAS/EUR no topo, retomar publicação, Cofre, Explorador e smoke real em produção.

## Licença e créditos

Código sob licença [MIT](LICENSE) © 2026 bananaishere. Projeto e design: [RamalhoDigital](https://ramalhodigital.ramalholab.workers.dev/). Kaspa é uma marca dos seus titulares; o KaspaCell Cloud não é afiliado nem patrocinado pela Kaspa Foundation.
