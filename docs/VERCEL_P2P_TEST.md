# Próximo ensaio: frontend Vercel e peers Testnet-10

## Estado verificado em 6 novembro 2026

- Ensaio local de backup/restauro concluído. O utilizador confirmou o site
  Kastle versão 1, navegação interna, F5 e Ctrl+F5 com apenas o peer B restaurado.
- Código local: `d68015e`, 199 testes e build aprovados. Mainnet desativada.
- Projeto Vercel: `kaspacellcloud`, equipa `bananalab360`, GitHub
  `bananaishere/kaspacellcloud`. Inspeção autenticada, sem alterações remotas.
- A versão de produção encontrada está READY e usa o commit `46891ad8` da
  branch `main`. Não contém estas alterações recentes. Não houve push, alteração
  de variáveis ou novo deploy nesta inspeção.

## Limites da configuração atual

O transporte direto usa WebSocket e o visualizador tem uma origem própria por
publicação. `VITE_API_URL` e `VITE_GATEWAY_URL` configuram o percurso REST
anterior; não transformam esse percurso no novo transporte P2P.

O código público atual exige WSS no contexto HTTPS e recusa um visualizador
HTTP/localhost num build Vercel. Um deploy do frontend, por si só, não resolve
essa ligação. O modo normal precisa de peers WSS e de um domínio HTTPS isolado
por publicação. Não reutilizar a origem da carteira para executar sites enviados.

Para o primeiro ensaio privado neste computador, vale validar antes a alternativa
de acesso loopback no Chrome: a documentação atual do browser admite WebSockets
locais a partir de HTTPS mediante permissão do utilizador. Isto NÃO está ativado
no frontend CellCloud atual. Uma eventual opção terá de ser explícita, restrita
a Testnet-10, loopback literal/localhost, origem exata e identidade fixada, mantendo
o token de escrita privado. Requer ensaio real no navegador e um tratamento claro
da recusa da permissão. Não constitui compatibilidade garantida com todos os browsers.

Referência primária: [Chrome Local Network Access](https://developer.chrome.com/docs/modern-web-guidance/guides/security/local-network-access).

## Ordem do próximo ensaio

1. Preparar um preview separado, com commit exato e Mainnet desativada,
   preservando a produção existente.
2. Validar no navegador a ligação à identidade do peer, em leitura e sem carteira.
   Escolher e validar o percurso de transporte/visualizador antes de pagar.
3. Parar as cópias restauradas 6191/6192, retomar os dados originais 6091/6092
   e autorizar apenas a origem exata do preview. Nunca remover o marcador dos
   backups para os converter em nós de pagamentos.
4. Só depois da ligação e abertura verificadas, fazer CREATE em Testnet-10 com
   assinatura/envio pelo utilizador; confirmar recibo, nome, link e conteúdo.
5. Validar UPDATE no mesmo link, retoma após F5 e ausência de cobrança duplicada.
   Manter as regras de preços existentes, incluindo UPDATE por tamanho.

Os nós restaurados e o visualizador local não são um serviço público persistente.
O teste apenas neste computador não prova acesso a partir de outros dispositivos,
independência de máquinas/redes ou prontidão para Mainnet. Cofres no transporte
anterior não devem ser anunciados como migrados para o novo percurso P2P.
