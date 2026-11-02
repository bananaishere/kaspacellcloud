# Publicação do piloto

Para o ensaio atual sem VPS, seguir [Vercel com túnel local](VERCEL_LOCAL_TUNNEL.md).
Há suporte de build a `VITE_API_URL` e `VITE_GATEWAY_URL`; a ponte só permite
broadcast testnet com `--payments` explícito. As instruções de servidores abaixo
são referências de arquitetura, não preparação externa ativa.

## Arquitetura

Vercel serve o frontend estático. Um backend Node.js com volume persistente conserva manifestos, versões e células. O piloto cria seis nós no mesmo servidor: ainda não é uma rede entre operadores independentes.

O navegador envia ficheiros diretamente ao backend HTTPS configurado; uploads não passam por Vercel Functions. O gateway usa subdomínios por aplicação/publicação, numa origem diferente do painel.

Functions Vercel são stateless, com filesystem de leitura e scratch temporário. Não substituir o volume dos nós por `/tmp`. Referências: https://vercel.com/docs/functions/runtimes e https://vercel.com/docs/functions/limitations.

## Repositório

Repositório: https://github.com/bananaishere/kaspacellcloud, branch main. `.github/workflows/check.yml` instala o lockfile, audita os ficheiros rastreados, testa e compila. Não contém credenciais nem executa deploy. A publicação GitHub não publica automaticamente na Vercel neste workflow. A tag local pilot-testnet-v0.2.0 conserva o piloto anterior à integração visual; a main inclui o novo visual e as ferramentas experimentais desativadas por defeito.

Para um preview visual sem servidores, importar main na Vercel e deixar CELLCLOUD_PUBLIC_API_URL vazio. A interface abre, mas as operações de backend ficam indisponíveis. Para um piloto público funcional, configurar primeiro o backend persistente HTTPS e depois definir essa variável com a sua origem. Nunca fazer deploy de dados .local, recibos, identidades ou .env privados.

## Backend persistente

Executar com Node.js 24 num servidor próprio ou com `Dockerfile.backend`. A imagem usa o utilizador node, UID 1000; montar `/data` gravável por esse utilizador e fazer backups. O Dockerfile foi preparado mas não foi compilado/testado neste ambiente.

Incluir `version-identity.private.json` num backup privado separado do servidor. Sem essa identidade não é possível assinar atualizações do mesmo registo. Guardar também a chave pública para recuperação em leitura. Nunca enviar a identidade para GitHub, Vercel ou para o navegador. Procedimento em [REGISTRY_RECOVERY.md](REGISTRY_RECOVERY.md).

| Variável | Configuração |
| --- | --- |
| CELLCLOUD_BIND_HOST | `0.0.0.0` apenas no servidor remoto; local usa `127.0.0.1` |
| CELLCLOUD_ACCESS_TOKEN | Segredo aleatório com pelo menos 32 caracteres; configurar diretamente no servidor |
| CELLCLOUD_ALLOWED_ORIGINS | Origens HTTPS exatas do frontend, separadas por vírgulas; sem wildcard |
| CELLCLOUD_DATA_DIR | `/data`, em volume persistente |
| CELLCLOUD_API_PORT | `5220` |
| CELLCLOUD_GATEWAY_PORT | `5221` |
| CELLCLOUD_NODE_BASE_PORT | `5231`; nós são internos, não publicar as suas portas |
| CELLCLOUD_GATEWAY_DOMAIN | `apps.example.com`, com wildcard DNS/TLS |
| CELLCLOUD_GATEWAY_SCHEME | `https` |
| CELLCLOUD_GATEWAY_PUBLIC_PORT | Vazio para HTTPS padrão na porta 443 |

Colocar um proxy TLS: `api.example.com` para 5220 e `*.apps.example.com` para 5221. Preservar Host no gateway. O backend recusa arranque remoto sem token, origins explícitas e domínio HTTPS; não instala nem valida o certificado TLS.

O token protege a gestão, não torna privados os sites publicados: o gateway serve as publicações publicamente. Este é um piloto de operador único. Não equivale a autenticação multiutilizador nem propriedade por assinatura de carteira. Antes de aceitar clientes independentes faltam autorização individual, quotas e limites operacionais.

## Frontend Vercel

Importar o repositório com preset Other e Node 24.x. Raiz: pasta com package.json e vercel.json. Definir `CELLCLOUD_PUBLIC_API_URL=https://api.example.com`. Nunca colocar o token nesta variável ou noutra variável pública. Reconstruir depois de alterar a origem.

No backend, incluir as origens reais da Vercel e do domínio próprio. Previews têm origens diferentes e precisam de ser autorizados explicitamente. Builds Vercel com backend localhost são rejeitados: um visitante não pode ligar ao localhost do servidor.

Sem backend público, o frontend permite revisão visual, mas publicação e versões ficam indisponíveis com erro explícito. Não é uma instalação completa.

## Verificação após publicação

1. Confirmar logótipo, temas e seis nós online após ligar com o código do operador.
2. Publicar HTML e ZIP com recursos; abrir links HTTPS reconstruídos.
3. Atualizar uma aplicação estável e fazer rollback. Os links imutáveis preservam as versões.
4. Em ambiente de teste, desligar quatro nós e verificar leitura; desligar o quinto e verificar erro. Religar todos.
5. Reiniciar backend e confirmar persistência.
6. Confirmar rejeição de alterações sem token e de pedidos vindos de origens não autorizadas.

O modo com nós independentes autenticados e reparação periódica está descrito em DISTRIBUTED.md. A preparação de transações testnet offline está em KASPA_TESTNET.md. Ainda faltam testes entre máquinas independentes, auditoria do codec, contratos/pagamentos confirmados em testnet, PoR e política económica de retenção. Não há garantia de permanência sem operação e retenção dos dados.
