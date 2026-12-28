# Validação — 28 de dezembro de 2026

Resumo da validação atual do KaspaCell Cloud (Testnet-10). Produção: <https://kaspacell.cloud> — Worker `kaspacellcloud`, D1 `cellcloud-cells`, versão `7168b47b-3c6f-48cf-9cd5-65e389d753c2`.

## Testes automáticos

`npm test` → **41/41**:

- `tests/cell.test.mjs` — KCL1, chunks, manifestos, álbuns, partilha, cifras do Cofre, construção de transações e fee extra.
- `tests/templates.test.mjs` — 13 modelos, página simples, imagem/QR, avatar, fundos na página/cartão/ambos, tipografia, cor personalizada, tamanhos < 48 KB.
- `tests/pricing.test.mjs` — 0,70 KAS por publicação, 19,90 KAS / 30 dias, payload do plano, estados ativo/expirado.
- `tests/vault.test.mjs` — chave do Cofre, notas, ficheiros, despesas, recibos, marcadores, álbuns, partilha.
- `tests/catalog.test.mjs`, `tests/server.test.mjs` — catálogo, arquivo, API, validação de fee (`402 FEE_REQUIRED`), subscrições, idempotência e renovação.
- `tests/wallet.test.mjs` — timeout de 90 s, bloqueio de pedidos pendentes, retry após rejeição.
- `tests/guide.test.mjs`, `tests/legal.test.mjs` — guia e páginas legais completos em PT/EN, preços e Cofre incluídos, sem notas de rascunho.

## Fluxos verificados em browser (Playwright, Testnet-10 real com chave de teste local)

- **Landing + Criar**: hero animado, 13 modelos (6 visíveis + “Ver todos os 13 modelos”), “Mais opções” com letra/fundo/aplicar fundo/cantos/cor, checkbox estilizado, foto de perfil, qualidade de imagem/álbum com menos assinaturas (ex.: PNG 628 KB: 16 → 3 assinaturas; álbum 2 fotos: 7 → 6 assinaturas).
- **Preços (publicados em produção)**: página com fee de 0,70 KAS (output de 70 000 000 sompi para a tesouraria, `201`); registo sem fee → `402 FEE_REQUIRED`; ativação mensal com 19,90 KAS (output de 1 990 000 000 sompi + payload `KCP1|monthly|…|30|1990000000`, plano ativo 30 dias); publicação seguinte sem output para a tesouraria e aceite no catálogo (`201`). O teste usa a carteira de teste local; as três carteiras reais (KasWare, Kastle, Kaspire) foram testadas manualmente e os valores apareceram corretamente.
- **Retomar publicação**: álbum de 3 transações com a 2.ª assinatura rejeitada após a 1.ª aceite (com fee) → “Retomar publicação” → só as 2 restantes assinadas; outputs finais `[2, 1, 1]`; fee 0,70 KAS uma única vez; total `0.760552 KAS` (rede `0.060552` + fee `0.70`); álbum verificado no Explorador.
- **Cofre**: 4 itens (2 notas, despesa, marcador) com totais (12,50 EUR), filtros, abertura de itens, despesa com recibo, CSV, álbum partilhado com palavra-passe (errada → erro; certa → galeria) e segundo dispositivo com a mesma carteira/palavra-passe.
- **Mensal**: plano ativo mostra apenas “Plano mensal ativo · Ativo por 30 dias · sem fee até dd/mm” (0 opções “Por publicação/Mensal”, 0 botões de renovar); depois de expirado volta o seletor com aviso e “Ativar mensal · 19.90 KAS”.
- **Explorador**: `/abrir` dentro da app (sidebar/topbar, sem botão voltar próprio); exemplo aberto a partir de `/abrir` → `/c/<txid>` autónomo com “← Voltar” → regressa a `/abrir`; link partilhado direto não mostra voltar (só logótipo → landing + “Criar outra célula”).
- **Mobile 390×844 e 320×640**: botão de menu abre a gaveta (84vw, máx. 320 px) com botão de fechar, fundo desfocado (`backdrop-filter: blur(16px)`); tocar fora, Escape ou escolher uma página fecha; sem gestos de swipe e com o gesto horizontal do browser bloqueado (`overscroll-behavior-x: none` + `touch-action: pan-y pinch-zoom`) — deslizar não abre a barra nem navega para a landing. Layout mobile revisto: topbar 64 px com botões de 40 px, textos 13–14 px, campos a 16 px (sem zoom iOS), linhas de lista do Criar empilhadas, ações do Cofre em grelha 2×2, filtros com quebra de linha, sem overflow horizontal em `/`, `/criar`, `/abrir`, `/como-funciona`, `/privacidade`, `/seguranca` e `/termos`. Popups em bottom sheet (carteira, item do Cofre, álbum, confirmação) com cabeçalho fixo, alça, cantos superiores redondos, `max-height: 92dvh`, safe-area e backdrop desfocado (16 px); diálogo da carteira sem overflow (opções 100% da largura, texto completo em 320 px, estado ligado/desligado); confirmação de remoção deixou de usar `window.confirm` e passou a usar o mesmo diálogo da app. Desktop inalterado (modal centrado, sidebar fixa, ícones centrados).
- **PT/EN**: 21 páginas/estados por idioma sem resíduos da outra língua e sem erros de consola; alternância PT → EN → reload mantém EN → PT com `<html lang>` e `localStorage` corretos; erros de carteira e do explorador traduzidos.
- **Botões só com ícone**: 0 desvios > 0,6 px entre o centro do SVG e o centro do botão em desktop e mobile.
- **Produção**: `/`, `/criar`, `/abrir`, `/cofre`, `/como-funciona`, `/privacidade`, `/seguranca`, `/termos`, `/c/<txid>`, `/js/*`, `/sdk/*` e `/api/health` a 200; 0 erros de consola.

## Documentação na app

- `/como-funciona` — 10 secções + 15 FAQ (PT/EN), atualizado a 28 de dezembro de 2026.
- `/privacidade` — 7 secções; `/seguranca` — 9; `/termos` — 9. Todos os textos atuais, sem notas de rascunho.
