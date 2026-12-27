# KaspaCell Cloud

Células na Kaspa: páginas e ficheiros guardados em transações Kaspa, com um link para partilhar, e um **Cofre** privado cifrado no browser. O design é o do KaspaCell Cloud (escuro/claro, PT/EN, desktop e mobile).

**App em produção (piloto): <https://kaspacell.cloud>** — Worker `kaspacellcloud` + D1 `cellcloud-cells`.

> **Testnet-10 apenas.** Mainnet desativada. O app antigo (Orbit, Cofres antigos, Vitrine, nós, Pay, etc.) foi removido do repositório e do deploy; fica apenas no arquivo local `archive/legacy/` (ignorado pelo git) e no histórico git. As D1 antigas (`cellcloud-pay`, `cellcloud-publication-links`) continuam na conta Cloudflare mas já não são usadas.

## Correr

```powershell
node server.mjs        # http://localhost:5188
npm test               # 30 testes (células, cofre, templates, catálogo, servidor)
npm run build          # copia o app estático para dist/
```

Sem dependências de runtime: JavaScript puro (ES modules) + o WASM da Kaspa já incluído em `vendor/kaspa-web/` + `qrcode-generator` (MIT) em `public/vendor/`.

## O que tem

- **Landing page** em `/` — o hero original com a animação do símbolo Kaspa e dos anéis (CSS `cell-orbit` / `kaspa-float`), tema escuro/claro, PT/EN e botão “Entrar na app”. O logótipo na app e no explorador volta sempre a `/`.
- **Criar** (`/criar`)
  - **Página** com **13 modelos prontos**, sem editor de código: Cartão de contacto (com QR opcional), Menu / Loja (lista interativa com total), Ligações (link-in-bio), Convite / Evento (data, contagem decrescente, mapa, RSVP), Nota / Anúncio, Código QR, **Página simples** (título, mensagem, imagem opcional reduzida para caber numa célula e QR), **Produto** (preço, características e botão), **Currículo**, **Perguntas frequentes**, **Lista de tarefas** (interativa), **Receita** e **Portfólio**.
  - **Estilo sem código**: 6 cores, estilo Papel / Claro / Escuro / **Papel antigo**, letra (modelo, sem serifa, clássica, redonda, mono), fundo (liso, gradiente, pontos, linhas), cantos redondos/retos e cor personalizada.
  - **Álbum público** — galeria de fotos com link: várias fotos com legenda, capa, cor/estilo; as fotos são reduzidas no browser (~1600 px, JPEG) antes de publicar; o visualizador mostra a galeria, lightbox e descarregar foto.
  - Pré-visualização ao vivo em modo telemóvel ou desktop; contador de tamanho (48 KB) e estimativa da taxa em KAS.
  - **Imagem** e **PDF / Ficheiro** (até 5,76 MB) divididos em células de 45 KB + manifesto; exemplos prontos para testar.
  - Publicação passo a passo (assinar → enviar → aceite), resultado com **link**, **QR do link**, copiar, abrir no explorador, descarregar cópia `.kcell.json`.
- **As minhas células** — biblioteca pelo endereço da carteira (catálogo) + cópia local do browser; pesquisa, filtros (páginas, imagens, álbuns, ficheiros), abrir, copiar link, descarregar cópia (reconstrói a partir do arquivo, incluindo álbuns), remover da lista.
- **Cofre** — itens privados cifrados no browser (AES-256-GCM; chave PBKDF2-SHA256 com 310 000 iterações e salt derivado do endereço), publicados como células cifradas (tipo 4/5), sem links de partilha:
  - **Notas**, **Marcadores** (link + título + nota), **Despesas** (valor, moeda, data, local, categoria, nota; totais por moeda e exportação CSV) e **Ficheiros** com **álbuns** (etiqueta opcional; filtros por álbum).
  - **Recibo na despesa**: anexa uma foto do recibo (reduzida no browser, cifrada e ligada à despesa); abre-se no diálogo da despesa com descarregar.
  - **Partilhar álbum com palavra-passe**: re-cifra as fotos de um álbum do Cofre com uma palavra-passe de partilha e publica um link `/c/<txid>` que pede a palavra-passe; sem ela só há ciphertext. Revogar = deixar de partilhar a palavra-passe (ou criar nova partilha). O álbum partilhado aparece em “As minhas células”.
  - Bloqueia/desbloqueia; a lista hidrata os metadados localmente após desbloquear; segue o endereço em qualquer dispositivo. Aviso claro: palavra-passe perdida = acesso perdido.
- **Abrir** (`/abrir`) e **explorador público** `/c/<txid>` — página própria, sem sidebar/topbar da app, com o logótipo a voltar à landing; lê o arquivo (verificado contra o txid) ou a API pública, confere cada SHA-256 e só depois mostra: página em iframe `sandbox`, imagem, PDF, ficheiro; células do Cofre aparecem como “Célula privada do Cofre”. Todos os links publicados usam `/c/<txid>` e abrem aqui.
- **Como funciona** — custos, limites, arquivo, cofre, álbuns partilhados, carteiras e FAQ.
- **Documentação legal e de segurança** — páginas próprias em `/privacidade`, `/seguranca` e `/termos` (PT/EN, ligadas no rodapé): política de privacidade, segurança/cifragem e termos de utilização e responsabilidade. São textos de piloto (Testnet-10) e devem ser revistos por um advogado antes da mainnet.
- Carteiras: **KasWare, Kastle e Kaspire** (Testnet-10), só para assinar; a app valida a assinatura e submete por wRPC público (`vector-10.kaspa.green`, `photon-10.kaspa.red`, `electron-10.kaspa.blue`).

## Ficheiros

```
index.html, app.js, app.css      shell (sidebar/topbar/rotas/landing/explorador), carteira, tema, idioma
js/cell.js                       formato KCL1, construção de transações, RPC, API pública, verificação
js/landing.js                    landing page em / com o hero animado original
js/templates.js                  modelos e geradores de páginas (13 modelos, 4 estilos + tipografia/fundos)
js/editor.js                     página Criar (modelos, álbum público, preview, estimativa, publicação)
js/images.js                     redução de fotos no browser (álbum público)
js/library.js                    As minhas células
js/vault.js, js/vault-crypto.js  Cofre (notas, despesas, marcadores, ficheiros/álbuns)
js/viewer.js, js/guide.js        /c/<txid>, /abrir e Como funciona
js/publish.js, js/backup.js      motor de publicação e cópias offline
js/wallet.js, js/i18n.js, js/ui.js, js/qr.js, js/api.js, js/local.js
server.mjs, server/catalog.mjs   servidor local + catálogo/arquivo (ficheiros em .local/cells-server)
cloudflare/worker.mjs, cells.sql Worker + D1 para produção (mesma API)
public/...                       concept.css (design KaspaCell Cloud), brand, exemplos, qrcode
vendor/kaspa-web, vendor/kaspa   WASM do browser e SDK Node (testes)
tests/                           testes node:test
```

## Formato `KCL1`

Payload = `4b 43 4c 31` + tipo + corpo.

| Tipo | Corpo | Uso |
| --- | --- | --- |
| 1 chunk | índice (uint16 BE) + dados | parte de um ficheiro; cabeçalho de 7 B; dados ≤ 48 000 B (criador usa 45 000) |
| 2 manifesto | JSON `{v,kind:"file",name,mime,size,sha256,chunks:[{txid,sha256,size}]}` | ficheiro público |
| 3 página | HTML UTF-8 ≤ ~48 KB | página autónoma |
| 4 cofre (item) | iv 12 B + ciphertext AES-GCM | nota ou ficheiro pequeno cifrado |
| 5 cofre (manifesto) | JSON `{v,kind:"vault",iv,size,sha256,chunks:[...]}` + chunks tipo 1 | ficheiro cifrado maior |
| 6 álbum | JSON `{v,kind:"album",title,description,palette,look,photos:[{txid,caption,width?,height?}]}` | álbum público (fotos = manifestos tipo 2) |
| 7 álbum partilhado | JSON `{v,kind:"share",kdf:"PBKDF2-SHA256",iterations,salt,meta:<hex iv+ciphertext>}` | link protegido por palavra-passe; fotos = células tipo 4/5 cifradas com a chave da partilha |

Cada célula é uma autotransferência com um único output (o troco); a taxa é a da rede (massa × feeRate; ~0,046 KAS por 45 KB na taxa mínima, ~0,01–0,02 KAS por uma página típica). O link é o txid da página ou do manifesto.

## Catálogo e arquivo (porque os links não desaparecem)

Os nós normais da Kaspa apagam histórico (~30 h); a API pública também só devolve transações recentes. Por isso:

- O conteúdo fica **na blockchain**.
- O serviço leve guarda (a) **catálogo por endereço** (título, tipo, tamanho, txid) para “As minhas células”/Cofre e (b) uma **cópia assinada das transações** publicadas pela app. O visualizador confirma a cópia contra o txid (WASM), por isso o arquivo não pode forjar conteúdo.
- API (`/api/health`, `GET/POST /api/cells`, `GET /api/archive/<txid>`): local em `server.mjs` (`.local/cells-server`), produção em `cloudflare/worker.mjs` + D1 (`cloudflare/cells.sql`). Ver `wrangler.example.jsonc`.

Deploy atual: `wrangler.jsonc` aponta para a D1 `cellcloud-cells` (`2e8b625e-373e-4aa0-893a-6df61704b0fc`) e para `./dist`. Para atualizar produção:

```powershell
npm test
npm run build
npx wrangler deploy
```

Esquema: `cloudflare/cells.sql` (aplicado com `npx wrangler d1 execute cellcloud-cells --remote --file=cloudflare/cells.sql`).

## Validação (27 dez 2026)

- `npm test`: 30/30.
- E2E de browser em Testnet-10 (Playwright + provider tipo Kaspire a assinar com chave local; relatório em `docs/validation-2026-12-27.json`): página de template publicada (`estimate 0,00678 KAS`), catálogo + arquivo, visualizador verificado pelo arquivo, biblioteca com cópia `.kcell.json`, imagem de 92 KB em 4 transações, cofre: nota e ficheiro cifrados (payload `4b434c3104…`, sem texto simples no arquivo), link público do cofre bloqueado, desbloqueio com palavra-passe errada e certa, e segundo “dispositivo” (novo browser, mesma carteira) a ver as células e a abrir o cofre.
- E2E parte 2 (`docs/validation-2026-12-27-e2e2.json`): álbum público com 2 fotos (uma reduzida de 628 KB → 74 KB), 8 transações, galeria verificada + lightbox; cofre com 2 despesas (EUR 12,50 e USD 7,00 — totais e CSV), marcador, ficheiro com álbum; filtros, diálogos, arquivo só com ciphertext, reload + desbloqueio + hidratação.
- E2E parte 3 (`docs/validation-2026-12-27-e2e3.json`): despesa com foto de recibo (2 células, 0,030258 KAS; recibo abre no diálogo; arquivo sem texto simples; recibo não aparece como item separado); álbum partilhado com palavra-passe (6 células, 0,22426 KAS; arquivo tipo 7 sem “Viagem”/nomes; link pede palavra-passe — errada → erro, certa → galeria com 2 fotos verificadas + lightbox); biblioteca mostra só o álbum partilhado.
- E2E parte 4 — landing, 13 modelos e explorador (`docs/validation-2026-12-27-landing.json`): hero animado (`cell-orbit` / `kaspa-float`), tema e idioma na landing, `Criar` em `/criar` com 13 modelos e zero editores de código, “Página simples” com imagem embutida (23,6 KB), estilo Papel antigo + letra clássica + QR, publicação real em 1 transação (0,049954 KAS; catálogo + arquivo), abertura em `/c/<txid>` no explorador autónomo (sem sidebar/topbar, “Célula verificada”, iframe com o título e a imagem), logótipo → `/` e biblioteca a mostrar a célula; 0 erros de consola. Verificação mobile 390×844 sem overflow horizontal.
- Publicação real com carteiras KasWare/Kastle/Kaspire já tinha sido validada no spike (`archive/legacy/spike/evidence/`); a mesma camada de assinatura é usada aqui.

- **Produção (`https://kaspacell.cloud`, 27 dez 2026)**: `api/health` ok, Worker + D1 `cellcloud-cells` (2 tabelas), SPA/legal/asset routes 200, WASM 11,4 MB servido com `application/wasm`. Smoke real: página “Teste de produção” publicada e registada (`c049b74b…`, 0,002968 KAS, 639 B; catálogo + arquivo verificados contra o txid; `/c/<txid>` 200) — `docs/validation-2026-12-27-production.json`.
- **Produção — landing, 13 modelos e explorador (27 dez 2026, versão `49b198aa-629f-4b9d-b5e5-895f5dcecc07`)**: `/` serve a landing com hero animado (`cell-orbit` / `kaspa-float`, imagem Kaspa carregada), tema e idioma funcionais; `/criar` com 4 modos, 13 modelos e zero editores de código; “Página simples” com imagem embutida (22 263 B) e estilo Papel antigo; `/c/c049b74b…` abre no explorador autónomo (sidebar/topbar escondidos, cabeçalho “Explorador”, “Célula verificada”, origem arquivo), logótipo → `/`; `/privacidade`, `/seguranca`, `/termos`, `/abrir` e `/como-funciona` 200; 0 erros de consola — `docs/validation-2026-12-27-landing-production.json`.

## Documentação legal

- `/privacidade` — política de privacidade (dados no browser, catálogo/arquivo, blockchain, terceiros, direitos).
- `/seguranca` — cifragem do Cofre e das partilhas, verificação de integridade, carteira/transações, isolamento, limites e reporte.
- `/termos` — termos de utilização e responsabilidade.
- Textos do piloto em `js/legal.js` (PT/EN), marcados como “não constitui aconselhamento jurídico; rever antes da mainnet”.

## Limites honestos

- Cofre sem auditoria criptográfica independente; testar antes de guardar segredos críticos. A palavra-passe não é recuperável.
- O arquivo da KaspaCell é um serviço leve nosso (ou self-hosted); sem ele, células antigas deixam de ser legíveis pelos nós normais.
- “Remover” só esconde da lista; na blockchain fica.
- Mainnet bloqueada (auditoria, legal, custódia, Sybil).
