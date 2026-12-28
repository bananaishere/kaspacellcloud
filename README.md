# KaspaCell Cloud

Células na Kaspa: páginas e ficheiros guardados em transações Kaspa, com um link para partilhar, e um **Cofre** privado cifrado no browser. O design é o do KaspaCell Cloud (escuro/claro, PT/EN, desktop e mobile).

**App em produção (piloto): <https://kaspacell.cloud>** — Worker `kaspacellcloud` + D1 `cellcloud-cells`.

> **Testnet-10 apenas.** Mainnet desativada. O app antigo (Orbit, Cofres antigos, Vitrine, nós, Pay, etc.) foi removido do repositório e do deploy; fica apenas no arquivo local `archive/legacy/` (ignorado pelo git) e no histórico git. As D1 antigas (`cellcloud-pay`, `cellcloud-publication-links`) continuam na conta Cloudflare mas já não são usadas.

## Correr

```powershell
node server.mjs        # http://localhost:5188
npm test               # 41 testes (c?lulas, cofre, templates, cat?logo, servidor, pre?os, guia/legal, carteira)
npm run build          # copia o app estático para dist/
```

Sem dependências de runtime: JavaScript puro (ES modules) + o WASM da Kaspa já incluído em `vendor/kaspa-web/` + `qrcode-generator` (MIT) em `public/vendor/`.

## O que tem

- **Landing page** em `/` — o hero original com a animação do símbolo Kaspa e dos anéis (CSS `cell-orbit` / `kaspa-float`), tema escuro/claro, PT/EN, secção de **preços** (0,70 KAS por publicação / 19,90 KAS por mês promo) e botão “Entrar na app”. O logótipo na app e no explorador volta sempre a `/`.
- **Mobile como o X/Twitter** ? na vers?o m?vel (?720 px), deslizar da margem esquerda para a direita abre a sidebar (a gaveta segue o dedo; soltar depois de ~1/3 da largura ou um flick r?pido abre; deslizar para a esquerda fecha; tocar fora ou o bot?o de menu continuam a funcionar). A sidebar m?vel tem 78vw (m?x. 300 px). Em desktop fica a sidebar fixa normal.
- **Criar mais simples** — cabeçalho compacto; o seletor mostra só os **6 modelos principais** (Cartão, Página simples, Menu, Ligações, Convite, Código QR) com “Ver todos os 13 modelos” para expandir; cor e estilo ficam à vista e as restantes opções (letra, fundo, aplicar fundo, cantos, cor personalizada) ficam em “Mais opções → Fundo, letra e cantos” com contador de opções ativas; checkbox “Mostrar QR do website” corrigido para o tema (18×18, deixa de aparecer o quadrado azul nativo).
- **Preços (Testnet-10, tKAS de teste)** — por publicação: **0,70 KAS** de fee da KaspaCell, uma só vez, na 1.ª transação (output extra na mesma transação; as restantes transações pagam apenas a rede); ou **plano mensal promocional de 19,90 KAS / 30 dias** ligado à carteira que o pagou, sem renovação automática. O seletor de plano aparece no Criar e no Cofre; a carteira mostra sempre a fee antes de assinar. Mensal pré-pago; não há débito automático.
- **Criar** (`/criar`)
  - **Página** com **13 modelos prontos**, sem editor de código: Cartão de contacto (com QR opcional), Menu / Loja (lista interativa com total), Ligações (link-in-bio), Convite / Evento (data, contagem decrescente, mapa, RSVP), Nota / Anúncio, Código QR, **Página simples** (título, mensagem, imagem opcional reduzida para caber numa célula e QR), **Produto** (preço, características e botão), **Currículo**, **Perguntas frequentes**, **Lista de tarefas** (interativa), **Receita** e **Portfólio**.
  - **Estilo sem código**: 6 cores, estilo Papel / Claro / Escuro / **Papel antigo**, letra (modelo, sem serifa, clássica, redonda, mono), fundo (liso, gradiente, pontos, linhas) aplicado à **página, ao cartão ou a ambos**, cantos redondos/retos e cor personalizada.
  - **Foto de perfil** opcional nos modelos Cartão de contacto, Currículo e Portfólio (substitui as iniciais; reduzida para ~10 KB no browser).
  - **Álbum público** — galeria de fotos com link: várias fotos com legenda, capa, cor/estilo; qualidade das fotos escolhível (Alta 1600 px, Média 1200 px, Pequena 900 px) com estimativa de assinaturas; o visualizador mostra a galeria, lightbox e descarregar foto.
  - Pré-visualização ao vivo em modo telemóvel ou desktop; contador de tamanho (48 KB) e estimativa de taxa de rede + fee da app.
  - **Imagem** e **PDF / Ficheiro** (até 5,76 MB) divididos em células de 45 KB + manifesto; no modo Imagem podes escolher **Original / Alta (1600 px) / Média (1200 px) / Pequena (900 px)** — cada célula é uma transação/assinatura na carteira, por isso reduzir a imagem diminui bastante as assinaturas (ex.: 15 células → 2 células no exemplo de 628 KB). Exemplos prontos para testar.
  - Publicação passo a passo (assinar → enviar → aceite), resultado com **link**, **QR do link**, copiar, abrir no explorador, descarregar cópia `.kcell.json`.
- **As minhas células** — biblioteca pelo endereço da carteira (catálogo) + cópia local do browser; pesquisa, filtros (páginas, imagens, álbuns, ficheiros), abrir, copiar link, descarregar cópia (reconstrói a partir do arquivo, incluindo álbuns), remover da lista.
- **Cofre** — itens privados cifrados no browser (AES-256-GCM; chave PBKDF2-SHA256 com 310 000 iterações e salt derivado do endereço), publicados como células cifradas (tipo 4/5), sem links de partilha:
  - **Notas**, **Marcadores** (link + título + nota), **Despesas** (valor, moeda, data, local, categoria, nota; totais por moeda e exportação CSV) e **Ficheiros** com **álbuns** (etiqueta opcional; filtros por álbum).
  - **Recibo na despesa**: anexa uma foto do recibo (reduzida no browser, cifrada e ligada à despesa); abre-se no diálogo da despesa com descarregar.
  - **Partilhar álbum com palavra-passe**: re-cifra as fotos de um álbum do Cofre com uma palavra-passe de partilha e publica um link `/c/<txid>` que pede a palavra-passe; sem ela só há ciphertext. Revogar = deixar de partilhar a palavra-passe (ou criar nova partilha). O álbum partilhado aparece em “As minhas células”.
  - Bloqueia/desbloqueia; a lista hidrata os metadados localmente após desbloquear; segue o endereço em qualquer dispositivo. Aviso claro: palavra-passe perdida = acesso perdido.
- **Explorador dentro da app** (`/abrir`, item ?Explorador? na sidebar) ? pesquisa por link/txid, exemplos e aberturas recentes, com sidebar/topbar da app e sem bot?o voltar pr?prio. **Explorador p?blico** `/c/<txid>` ? p?gina aut?noma, sem sidebar/topbar, com log?tipo ? landing; quando o link ? aberto a partir de dentro da app (exemplos, biblioteca, resultado de publica??o), aparece **?? Voltar?** (ou ?? Back?) para regressar ? p?gina anterior; num link partilhado aberto diretamente s? h? o log?tipo ? landing e ?Criar outra c?lula?.
- **Rodapé** em todas as páginas (app, landing e explorador), no fim de cada página, com crédito “by RamalhoDigital” → <https://ramalhodigital.ramalholab.workers.dev/> e ligações para Como funciona, Privacidade, Segurança e Termos.
- **Como funciona** — custos, limites, arquivo, cofre, álbuns partilhados, carteiras e FAQ.
- **Documenta??o completa na app** ? `/como-funciona` (guia completo PT/EN: o que ?, como criar, Cofre, Explorador, pre?os, como funciona por dentro, privacidade, seguran?a, limites, carteiras e 15 FAQ) e p?ginas pr?prias `/privacidade`, `/seguranca` e `/termos` (PT/EN, ligadas no rodap?), com toda a informa??o atualizada sobre funcionalidades, dados, seguran?a, pre?os e limites. A informa??o ? revista e atualizada a cada altera??o do produto.
- Carteiras: **KasWare, Kastle e Kaspire** (Testnet-10), só para assinar; a app valida a assinatura e submete por wRPC público (`vector-10.kaspa.green`, `photon-10.kaspa.red`, `electron-10.kaspa.blue`).

## Ficheiros

```
index.html, app.js, app.css      shell (sidebar/topbar/rotas/landing/explorador), carteira, tema, idioma
js/cell.js                       formato KCL1, construção de transações, RPC, API pública, verificação
js/landing.js                    landing page em / com o hero animado original
js/templates.js                  modelos e geradores de páginas (13 modelos, 4 estilos, fundos, foto de perfil)
js/editor.js                     página Criar (modelos, álbum público, qualidade de imagem, preview, estimativa, publicação)
js/images.js                     redução de fotos no browser (álbum público, imagem, foto de perfil)
js/library.js                    As minhas células
js/vault.js, js/vault-crypto.js  Cofre (notas, despesas, marcadores, ficheiros/álbuns)
js/viewer.js, js/guide.js        Explorador (/abrir, /c/<txid>) e Como funciona
js/publish.js, js/backup.js      motor de publicação (fee na 1.ª transação, plano mensal) e cópias offline
js/pricing.js, js/plan-ui.js     preços/constantes, payload do plano, seletor de plano (Criar + Cofre)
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

Cada célula é uma transação com troco para o remetente; sem plano mensal ativo, a **1.ª transação** de cada publicação leva um segundo output com a fee da KaspaCell para a tesouraria. A taxa de rede é a da rede (massa × feeRate; ~0,046 KAS por 45 KB na taxa mínima, ~0,01–0,05 KAS por uma página típica; cada célula = 1 transação = 1 assinatura na carteira). O link é o txid da página ou do manifesto.

## Preços e planos (Testnet-10)

- **Por publicação**: fee da KaspaCell de **0,70 KAS** (70 000 000 sompi), cobrada **uma única vez na 1.ª transação** da publicação como output extra para a tesouraria; as transações seguintes (álbuns, ficheiros, cofre) pagam apenas a taxa de rede. Se uma imagem for reduzida para menos células, há também menos transações e menos assinaturas.
- **Mensal (promo??o de lan?amento)**: **19,90 KAS** (1 990 000 000 sompi) por **30 dias** pr?-pagos, ligado ao endere?o da carteira que pagou. Sem renova??o autom?tica (carteiras Kaspa n?o permitem d?bito autom?tico). Enquanto est? ativo, o cart?o mostra apenas o estado do plano e a data de expira??o; s? depois de expirar voltam a aparecer as op??es para reativar. Compensa a partir de ~29 publica??es/m?s; quem publica menos paga por publica??o.
- **Tesouraria TN10** (em `js/pricing.js`): `kaspatest:qrjaeuueqrv4tle97pt2l0f3lpvz0sk6hx00h505g2xhdjr9l7e67y9a2qc30` (chave guardada apenas em `.local/treasury-key.json`, ignorada pelo git; substituir por um endereço próprio antes da mainnet).
- **Fluxo**: o seletor em Criar/Cofre mostra o plano; o resumo mostra `Rede Kaspa + Fee KaspaCell = Total`. Ao ativar o mensal, a carteira assina uma transação com 19,90 KAS para a tesouraria e payload `KCP1|monthly|<owner>|30|1990000000|<nonce>`; o servidor confirma na API pública (aceite, output à tesouraria ≥ 19,90 KAS, output para o owner, payload) e regista a validade. `GET /api/subscription?owner=...` devolve o estado; `POST /api/subscription {owner, txid}` ativa (idempotente por txid).
- **Validação no registo**: `POST /api/cells` exige que a 1.ª transação tenha um output à tesouraria ≥ 0,70 KAS, salvo se o owner tiver plano mensal ativo; caso contrário responde `402 FEE_REQUIRED`. O registo é só do catálogo/arquivo; as transações na blockchain continuam sem permissão.
- **Estado do plano**: com o plano ativo, o cart?o mostra s? ?Plano mensal ativo ? Ativo por 30 dias ? sem fee at? dd/mm?, sem bot?o de renova??o e sem op??es ?Por publica??o/Mensal?. Depois de expirar, o seletor volta a aparecer com o aviso da data de expira??o e o bot?o ?Ativar mensal ? 19.90 KAS?. Em Criar/Cofre, com ?Mensal? selecionado mas n?o ativado, publicar/guardar fica bloqueado at? ativar ou voltar a ?Por publica??o?.
- **Retomar publicação**: se uma publicação com várias transações falhar depois de a 1.ª transação ter sido aceite (ex.: assinatura rejeitada a meio), o botão passa a “Retomar publicação”; as transações já aceites são reaproveitadas e a fee da KaspaCell não é cobrada outra vez (Criar e Cofre).
- **Cofre com as mesmas regras (decis?o de 28 dez 2026)**: a fee de 0,70 KAS por publica??o e o plano mensal de 19,90 KAS aplicam-se a toda a app ? Criar e Cofre (notas, despesas, marcadores, ficheiros e ?lbuns partilhados). Sem tabela de pre?os separada.
- **Armazenamento**: D1 `subscriptions(owner, expires_at, last_txid, updated_at)` e `payments(txid, owner, kind, amount_sompi, days, created_at)` em `cloudflare/cells.sql`; localmente `.local/cells-server/subscriptions.json`.

## Catálogo e arquivo (porque os links não desaparecem)

Os nós normais da Kaspa apagam histórico (~30 h); a API pública também só devolve transações recentes. Por isso:

- O conteúdo fica **na blockchain**.
- O serviço leve guarda (a) **catálogo por endereço** (título, tipo, tamanho, txid) para “As minhas células”/Cofre e (b) uma **cópia assinada das transações** publicadas pela app. O visualizador confirma a cópia contra o txid (WASM), por isso o arquivo não pode forjar conteúdo.
- API (`/api/health`, `GET/POST /api/cells`, `GET /api/archive/<txid>`, `GET/POST /api/subscription`): local em `server.mjs` (`.local/cells-server`), produção em `cloudflare/worker.mjs` + D1 (`cloudflare/cells.sql`). Ver `wrangler.example.jsonc`.

Deploy atual: `wrangler.jsonc` aponta para a D1 `cellcloud-cells` (`2e8b625e-373e-4aa0-893a-6df61704b0fc`) e para `./dist`. Para atualizar produção:

```powershell
npm test
npm run build
npx wrangler deploy
```

Esquema: `cloudflare/cells.sql` (aplicado com `npx wrangler d1 execute cellcloud-cells --remote --file=cloudflare/cells.sql`).

## Validação (27 dez 2026)

- `npm test`: 41/41.
- E2E de browser em Testnet-10 (Playwright + provider tipo Kaspire a assinar com chave local; relatório em `docs/validation-2026-12-27.json`): página de template publicada (`estimate 0,00678 KAS`), catálogo + arquivo, visualizador verificado pelo arquivo, biblioteca com cópia `.kcell.json`, imagem de 92 KB em 4 transações, cofre: nota e ficheiro cifrados (payload `4b434c3104…`, sem texto simples no arquivo), link público do cofre bloqueado, desbloqueio com palavra-passe errada e certa, e segundo “dispositivo” (novo browser, mesma carteira) a ver as células e a abrir o cofre.
- E2E parte 2 (`docs/validation-2026-12-27-e2e2.json`): álbum público com 2 fotos (uma reduzida de 628 KB → 74 KB), 8 transações, galeria verificada + lightbox; cofre com 2 despesas (EUR 12,50 e USD 7,00 — totais e CSV), marcador, ficheiro com álbum; filtros, diálogos, arquivo só com ciphertext, reload + desbloqueio + hidratação.
- E2E parte 3 (`docs/validation-2026-12-27-e2e3.json`): despesa com foto de recibo (2 células, 0,030258 KAS; recibo abre no diálogo; arquivo sem texto simples; recibo não aparece como item separado); álbum partilhado com palavra-passe (6 células, 0,22426 KAS; arquivo tipo 7 sem “Viagem”/nomes; link pede palavra-passe — errada → erro, certa → galeria com 2 fotos verificadas + lightbox); biblioteca mostra só o álbum partilhado.
- E2E parte 4 — landing, 13 modelos e explorador (`docs/validation-2026-12-27-landing.json`): hero animado (`cell-orbit` / `kaspa-float`), tema e idioma na landing, `Criar` em `/criar` com 13 modelos e zero editores de código, “Página simples” com imagem embutida (23,6 KB), estilo Papel antigo + letra clássica + QR, publicação real em 1 transação (0,049954 KAS; catálogo + arquivo), abertura em `/c/<txid>` no explorador autónomo (sem sidebar/topbar, “Célula verificada”, iframe com o título e a imagem), logótipo → `/` e biblioteca a mostrar a célula; 0 erros de consola. Verificação mobile 390×844 sem overflow horizontal.
- Documenta??o completa (28 dez 2026, `docs/validation-2026-12-28-docs.json`): `/como-funciona` com 10 sec??es + 15 FAQ em PT/EN (13 modelos, 0,70 KAS por publica??o incluindo Cofre, 19,90 KAS/30 dias, plano ativo sem renova??o, retomar publica??o, KCL1, arquivo, privacidade, seguran?a, limites, carteiras); `/privacidade` 7 sec??es, `/seguranca` 9, `/termos` 9, todas atualizadas em 28 de dezembro de 2026, sem men??es a ?rascunho/advogado/rever antes da mainnet?; guia e legal testados em PT/EN.
- Mobile, idiomas e Explorador (28 dez 2026, `docs/validation-2026-12-28-mobile.json` + `docs/validation-2026-12-28-language.json`): gaveta m?vel com swipe da margem esquerda (abre, segue o dedo, fecha com swipe esquerdo, flick r?pido, swipe curto volta atr?s, swipe fora da margem ignorado, toque fora e bot?o de menu funcionam; desktop inalterado); `/abrir` dentro da app (sidebar/topbar vis?veis, sem bot?o voltar); exemplo aberto a partir de `/abrir` vai para `/c/<txid>` aut?nomo com ?? Voltar? e regressa a `/abrir`; link partilhado aberto diretamente n?o mostra voltar (s? log?tipo ? landing + Criar outra c?lula); auditoria PT/EN em 21 p?ginas por idioma sem res?duos da outra l?ngua nem erros de consola; altern?ncia PT?EN?reload?PT com `<html lang>` e localStorage corretos; erros de carteira localizados; bot?es s? com ?cone centrados em desktop e mobile (0 desvios > 0,6 px).
- E2E pagamentos (`docs/validation-2026-12-27-payments.json`): página publicada sem plano → resumo `Rede 0.014285 + Fee KaspaCell 0.70 = 0.714285 KAS`, 1 transação com 2 outputs (70 000 000 sompi para a tesouraria + troco); ativação do mensal → transação de 19.90 KAS para a tesouraria com payload `KCP1|monthly|…|30|1990000000`, plano ativo 30 dias (`26/01/2027`); página seguinte sem output para a tesouraria (só troco, 0.0078122 KAS de rede) e aceite no catálogo; nota do Cofre publicada com plano ativo sem fee; “segundo dispositivo” com a mesma carteira mostra o plano ativo sem pagar outra vez; 0 erros de consola.
- Design do Criar e preços na landing (`docs/validation-2026-12-27-design.json`): página do Criar passou de 2205 px para 1851 px de altura; 13 → 6 modelos visíveis (grelha 508 → 249 px); 5 grupos de estilo escondidos em “Mais opções” (contador `· 1` quando aplicados); checkbox 18×18 estilizado; landing com 2 cartões de preço; mobile 390×844 sem overflow; produção sem erros de consola.
- Verificação de funcionalidades (`docs/validation-2026-12-27-features.json`): `/abrir` como Explorador autónomo (`explorer-mode`, cabeçalho e logótipo → `/`); rodapé visível em `/`, `/criar`, `/cofre`, `/privacidade`, `/abrir` e `/c/<txid>` com crédito `by RamalhoDigital`; foto de perfil no cartão (iniciais `AS` → imagem embutida de 10 451 B); fundo aplicado só ao cartão; qualidade de imagem num PNG de 628 KB: Original 15 células/16 transações → Alta 2 células/3 transações → Pequena 2 células/3 transações (51,8 KB); popup da carteira ligada sem scroll horizontal (458 px = 458 px).
- E2E retomar publicação (`docs/validation-2026-12-27-resume.json`): álbum de 1 foto (3 transações) com a 2.ª assinatura rejeitada de propósito depois de a 1.ª transação (com fee) ter sido aceite → botão “Retomar publicação” e aviso de que a fee não é cobrada outra vez; ao retomar, só as 2 transações restantes são assinadas, os outputs finais são `[2, 1, 1]` (fee + troco na 1.ª, só troco nas restantes), a fee total é 0,70 KAS uma única vez (`0.760552 KAS` = rede `0.060552` + fee `0.70`), catálogo e explorador mostram “Álbum verificado”.
- Estado mensal e Cofre (`docs/validation-2026-12-28-vault-monthly.json`): com plano ativo, 0 bot?es de renova??o e 0 op??es ?Por publica??o/Mensal?, texto ?Ativo por 30 dias ? sem fee at? 27/01/2027?; com plano expirado, aviso ?O plano mensal expirou em 27/12/2026? e op??es + ?Ativar mensal ? 19.90 KAS?. Cofre: p?gina desbloqueada vazia cabe no viewport (950 px), compose de nota 1525 ? 1349 px (painel 567 ? 526 px), grelha com 4 itens (2 notas, despesa, marcador), totais 12,50 EUR e filtro de despesas a mostrar 1 item; mobile 390?844 sem overflow.
- Verificação manual local: foto de perfil no Currículo e Portfólio (além do Cartão); qualidade do Álbum com 2 fotos (Alta 7 assinaturas / 146,1 KB → Média 7 / 109,8 KB → Pequena 6 / 78,1 KB).
- Publicação real com carteiras KasWare/Kastle/Kaspire já tinha sido validada no spike (`archive/legacy/spike/evidence/`); a mesma camada de assinatura é usada aqui.

- **Produção (`https://kaspacell.cloud`, 27 dez 2026)**: `api/health` ok, Worker + D1 `cellcloud-cells` (2 tabelas), SPA/legal/asset routes 200, WASM 11,4 MB servido com `application/wasm`. Smoke real: página “Teste de produção” publicada e registada (`c049b74b…`, 0,002968 KAS, 639 B; catálogo + arquivo verificados contra o txid; `/c/<txid>` 200) — `docs/validation-2026-12-27-production.json`.
- **Produção — landing, 13 modelos e explorador (27 dez 2026, versão `49b198aa-629f-4b9d-b5e5-895f5dcecc07`)**: `/` serve a landing com hero animado (`cell-orbit` / `kaspa-float`, imagem Kaspa carregada), tema e idioma funcionais; `/criar` com 4 modos, 13 modelos e zero editores de código; “Página simples” com imagem embutida (22 263 B) e estilo Papel antigo; `/c/c049b74b…` abre no explorador autónomo (sidebar/topbar escondidos, cabeçalho “Explorador”, “Célula verificada”, origem arquivo), logótipo → `/`; `/privacidade`, `/seguranca`, `/termos`, `/abrir` e `/como-funciona` 200; 0 erros de consola — `docs/validation-2026-12-27-landing-production.json`.
- **Produção — pagamentos, Explorador, rodapé e melhorias (27 dez 2026, versão `c87dcd89-99a4-4627-89b5-9830563748e2`, D1 com 4 tabelas)**: smoke real `docs/validation-2026-12-27-payments-production.json` — página com fee de 0,70 KAS (output de 70 000 000 sompi para a tesouraria, `201`), tentativa de registo sem fee rejeitada com `402 FEE_REQUIRED` (transação antiga `c049b74b…` sem output à tesouraria), ativação do plano mensal com 19,90 KAS (`a72149da…`, payload `KCP1|monthly|…|30|1990000000`, `200`, ativo até 26/01/2027), publicação seguinte sem output para a tesouraria e aceite no catálogo (`647aa0a1…`, `201`). Browser em produção: `/abrir` é o Explorador autónomo (cabeçalho e logótipo → `/`, rodapé visível no fundo do viewport), rodapé com `by RamalhoDigital` em `/`, `/criar`, `/privacidade`, `/seguranca`, `/termos` e `/c/<txid>`; plano mensal ativo aparece ao ligar a carteira; popup da carteira sem scroll horizontal (458 px = 458 px); foto de perfil embutida no cartão; fundo aplicado ao cartão; qualidade de imagem Alta 2 células/3 transações (72,2 KB) vs Pequena 1 célula/2 transações (26,3 KB) no `cartaz.jpg`; 0 erros de consola. Versão posterior `635b5eed-2290-4671-aa1a-0d9c65f08ca9`: com “Mensal” selecionado mas ainda não ativado, o botão Publicar/Save fica desativado com o aviso “Ativa-o primeiro (19,90 KAS) ou muda para Por publicação”; depois de ativo, o seletor Por publicação/Mensal desaparece e fica só “Plano mensal ativo”. Versão `2fa712d8-7ec8-4793-b914-126d34993959`: página Criar simplificada (6 modelos + “Ver todos os 13 modelos”, estilos extra em “Mais opções”, checkbox corrigido) e secção de preços na landing; verificado em produção (6 modelos visíveis, 13 expandidos, 5 grupos de estilo em “Mais opções”, 18×18 checkbox, mobile sem overflow, 0 erros). Versão `3dca3125-1d8d-43ba-b9f7-b1bc9e5dcf2b`: retomar publicação sem recobrar a fee e botão “Renovar +30 dias · 19.90 KAS” no plano ativo; verificado em produção com a carteira de teste (plano ativo até 26/01/2027, botão de renovação visível, 0 opções “Por publicação/Mensal” enquanto ativo, `publish.js` com `error.partial`, 0 erros de consola). Vers?o `c8d47aca-d59b-4a7f-9c73-9dbfa5fae893`: removido o bot?o de renova??o enquanto o plano mensal est? ativo (feedback do teste real com carteira) ? fica s? ?Plano mensal ativo ? Ativo por 30 dias ? sem fee at? dd/mm?; depois de expirar volta o seletor com aviso e ?Ativar mensal?. Cofre simplificado (intro compacta, filtros escondidos quando vazio, plano compacto no formul?rio). Assinaturas de carteira com timeout de 90 s e bloqueio de pedidos pendentes (`WALLET_TIMEOUT` / `SIGNATURE_IN_PROGRESS`) para nunca ficar ?sempre a pensar?; o teste com KasWare real confirmou que o fluxo funciona (o bloqueio observado num ensaio foi transit?rio da extens?o). Produ??o verificada: plano ativo sem bot?o de renovar e sem op??es, Cofre compacto, 0 erros de consola. Vers?o `d870f6ec-21ab-41e9-9211-ec87f0761216`: copy da landing, do guia e dos termos passa a dizer explicitamente que as mesmas regras (0,70 KAS por publica??o ou 19,90 KAS/m?s) se aplicam ao Criar e ao Cofre, incluindo itens do Cofre e ?lbuns partilhados. Vers?o `fc3a9935-e3b0-4921-a864-feb0aaf2262f`: guia `/como-funciona` reescrito por completo (10 sec??es + 15 FAQ, PT/EN, com pre?os, Cofre, Explorador, KCL1, arquivo/API, privacidade, seguran?a e limites) e p?ginas `/privacidade`, `/seguranca` e `/termos` atualizadas e sem notas de rascunho; verificado em produ??o (guia 10/15, legal 7/9/9 sec??es, 0 erros de consola). Vers?o `cd88c22d-1add-4fae-9616-d37b2a8e1932`: gaveta m?vel estilo X/Twitter (swipe da margem esquerda, arrasto com o dedo, swipe esquerdo para fechar), Explorador dentro da app em `/abrir` (sem bot?o voltar; sidebar/topbar vis?veis), Explorador p?blico `/c/<txid>` com bot?o ?? Voltar? apenas quando aberto a partir de dentro da app (link partilhado direto mant?m s? log?tipo ? landing), erros de carteira localizados em PT/EN, e ?cones de bot?es s?-?cone centrados (padding 0); verificado em produ??o (swipe, navega??o de ida/volta, link direto sem voltar, 0 erros de consola).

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
