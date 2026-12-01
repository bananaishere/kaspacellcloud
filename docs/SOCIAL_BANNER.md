# Banner social / Social card

Objetivo: uma imagem **1200 × 630** que diga em 2 segundos o que a app faz.
O X/Twitter mostra o título e a descrição a partir das meta tags; a imagem não
deve repetir a descrição completa.

## Composição recomendada

- Fundo escuro (`#071a21`) com detalhe teal (`#6fc7ba`).
- Logo **Kaspa CellCloud** no canto superior esquerdo.
- Headline à esquerda, 6–10 palavras, máximo 3 linhas.
- Subline curta por baixo, máximo 2 linhas.
- Três etiquetas pequenas em baixo: **Browser · Nós · Kaspa**.
- Lado direito: células, escudo/hash ou símbolo Kaspa. Sem elementos a competir
  com o texto.
- Margem de segurança de 80 px; texto principal até 60% da largura.
- Formato JPEG ou PNG, menos de 5 MB, proporção 1.91:1.

## Opção recomendada

**Headline PT**

> Publica. Verifica.  
> Mantém o link.

**Subline PT**

> Sites e ficheiros em nós de armazenamento comunitários.  
> Cada byte verificado no browser. Kaspa Testnet-10.

**Etiquetas**

> Browser · Nós · Kaspa

**Headline EN**

> Publish. Verify.  
> Keep the link.

**Subline EN**

> Websites and files on community-run storage.  
> Every byte verified in your browser. Kaspa Testnet-10.

## Alternativas

1. **Um link. Cada byte verificável.**
   Subline: “Publica sites e ficheiros. Os nós guardam as células. O browser verifica. A Kaspa regista o compromisso.”

2. **A tua cloud verificável.**
   Subline: “Publicação em nós comunitários, com pagamento e autoria na Kaspa Testnet-10.”

3. **Publica sem perder o controlo.**
   Subline: “A carteira assina. O browser verifica. O link mantém-se entre versões.”

## Evitar

- “Blockchain storage” — os bytes não ficam na blockchain.
- “Armazenamento grátis” — o piloto usa tKAS de teste e não promete retenção.
- “Permanente”, “garantido”, “mainnet”.
- Demasiado texto ou uma lista de funcionalidades.

## Depois de criar

1. Guardar como `public/brand/cellcloud-social-2026.jpg`.
2. Atualizar `scripts/site-metadata.mjs` e `public/whitepaper.html` para o novo caminho.
3. Usar um sufixo de versão, por exemplo `?v=4`, para forçar nova leitura.
4. Partilhar uma vez `https://kaspacell.cloud/?v=4` para o X voltar a ler o cartão.
5. Confirmar com o Card Validator do X, se estiver disponível na conta.
