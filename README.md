# Kaspa CellCloud

**PILOTO TESTNET — mainnet desativada.** Esta versão serve para demonstração e testes. Os ciclos reais KasWare/Standard e Kastle/Micro passaram. Os nós atuais correm no mesmo computador; não existe garantia de armazenamento permanente, covenant de armazenamento, PoR ou remuneração automática dos operadores. UPDATE pago continua bloqueado e Heavy acima de 50 MiB não está disponível.

O frontend pode ser publicado na Vercel para revisão visual. Uploads, gateway, revisões e pagamentos testnet exigem um backend persistente HTTPS acessível na Internet. Não configurar o localhost deste computador como backend público. Sem esse backend, o frontend mostra a indisponibilidade; não simula publicações ou confirmações.

Piloto funcional de publicação e recuperação verificável de aplicações web. Interface React dark/light com logótipo CellCloud; backend Node.js e seis processos com armazenamento em disco. Este diretório é autónomo e não depende de outros projetos da máquina.

## Arranque local

Node.js 24 e pnpm 11.25.0:

    pnpm install --frozen-lockfile
    pnpm test
    pnpm dev

Abrir http://127.0.0.1:5188. O comando compila e inicia backend (:5220), gateway (:5221) e seis nós (:5231–5236). Para carregar variáveis próprias: node --env-file=.env.local scripts/dev.mjs.

## Experimentar

1. Em Deploy App, selecionar lab/fixtures/banana_arcade_pwa.html e publicar. Os testes não cobram KAS.
2. O sucesso aparece depois de guardar as células e reconstruir/verificar todos os recursos.
3. Abrir o endereço imutável da publicação.
4. Criar a aplicação Banana Arcade e atribuir-lhe a publicação para obter um endereço estável.
5. Publicar outro HTML e selecionar a nova publicação para essa aplicação. Escolher a anterior permite rollback.
6. No painel técnico http://127.0.0.1:5220, desligar quatro nós: a app publicada deve continuar disponível. Com cinco desligados, deve falhar. Religar os seis no fim.

## Estado real

| Componente | Estado |
| --- | --- |
| Temas e logótipo transparente | Integrados |
| HTML/ZIP com recursos | Funcional |
| Reed–Solomon 10+20, células 128 KiB | Implementado/testado; codec experimental sem auditoria |
| SHA-256, Merkle e reconstrução verificada | Funcionais |
| Armazenamento e tolerância a quatro nós desligados | Testados em seis processos na mesma máquina |
| Endereços imutáveis, atualização e rollback | Funcionais; controlo por operador do piloto |
| Histórico de endereços estáveis | Assinado pelo operador e replicado; recuperação sem cache com quatro nós concordantes |
| Token de acesso e CORS para piloto privado | Implementados/testados |
| Frontend Vercel e GitHub CI | Configurados; ainda não publicados |
| Conectores nativos KasWare e Kastle | Ligação de ambas reportada; assinatura/envio/confirmação reais KasWare aprovados. Ciclo completo Kastle/Micro confirmado no RPC |
| Revisão testnet, snapshot RPC e assinatura sem envio | Implementados e testados com RPC real; configuração vazia por defeito |
| Transação testnet confirmada | Teste real KasWare aprovado; mainnet desativada |
| Contratos de armazenamento | Ainda não implementados |
| Cobrança por tamanho e proteção de repetição | Validação pelo manifesto e pelos recibos; UPDATE bloqueado por falta de autorização |
| Nós independentes por HTTP autenticado, réplicas de manifestos e reparação periódica | Implementados e testados localmente; instalação física entre máquinas pendente |
| Kaspa: construção de transações testnet | SDK e fixtures; fluxo testnet real aprovado com KasWare |
| Descoberta P2P, PoR e incentivos | Ainda não implementados |

Limite experimental: 50 MiB por upload; Micro 5 MiB. O backend também verifica o tamanho expandido do ZIP contra o plano. Heavy mantém o preço previsto de 250 KAS mas esta fase ainda não aceita 500 MB. Banana Arcade continua a depender de Tailwind e Font Awesome por CDN.

## GitHub e Vercel

Repositório de destino: [bananaishere/kaspacellcloud](https://github.com/bananaishere/kaspacellcloud). A versão marcada `pilot-testnet-v0.2.0` é o candidato estável do piloto. Trabalho experimental de propriedade/backup fica numa branch de desenvolvimento separada.

Publicar o conteúdo deste diretório como raiz do repositório. Lockfile, configuração Vercel e workflow de testes estão incluídos. O .gitignore exclui node_modules, dist, dados .local e ficheiros .env privados.

Vercel: preset Other, Node 24.x, build pnpm build, output dist. Configurar CELLCLOUD_PUBLIC_API_URL com a origem HTTPS de um backend persistente acessível na Internet. O código de acesso é introduzido pelo operador na app e fica só em memória; nunca vai no bundle.

Uma publicação apenas do frontend não cria os nós. Sem backend acessível, a app mostra o serviço indisponível e não simula sucesso. Ver [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

## Comandos adicionais

    pnpm build
    pnpm preview
    pnpm lab
    pnpm test:http
    node scripts/export-source.mjs
    node scripts/backup-version-identity.mjs

preview exige backend ativo; test:http publica fixtures HTML/ZIP no backend ativo. O export cria um ZIP limpo em .local/releases para envio ao GitHub.

Dados e versões ficam em lab/.local, excluídos do Git. O gateway reconstrói das células e não lê o fixture original. O componente inicial está preservado em docs/reference/App.original.jsx. O HTML do utilizador e o documento de visão não foram alterados. Os logótipos estão em public/brand.

Guardar a identidade privada do registo também fora deste computador. O comando de backup cria uma cópia local, que deve ser transferida para armazenamento privado separado. Não é uma chave de carteira Kaspa. Ver [recuperação do registo](docs/REGISTRY_RECOVERY.md).

## Evolução do armazenamento

Para testar o modo de nós independentes no mesmo computador: pnpm dev:network, depois http://127.0.0.1:5190. Existem agora endpoints autenticados, quotas por nó, réplica de manifestos e reparação periódica quando um nó regressa. Ver docs/DISTRIBUTED.md. A configuração real dos nós e os seus tokens devem ficar num ficheiro *.private.json, excluído de Git e exportação.

A preparação Kaspa offline constrói transações testnet com saídas exatas 95%/5% e compromisso do manifesto. Existe também um fluxo opcional de revisão com RPC de leitura e conectores nativos KasWare/Kastle. Sem configuração RPC/des­tinos, não há ligações à blockchain. Existe envio controlado opcional de testnet, com recibos e acompanhamento; pagamentos mainnet continuam inativos. Ver docs/TESTNET_SEND.md. Ver docs/KASPA_TESTNET.md e docs/WALLETS.md.

Preparação Git local e exclusões privadas: [docs/GITHUB_RELEASE.md](docs/GITHUB_RELEASE.md).
