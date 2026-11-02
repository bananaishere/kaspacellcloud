# Preparação da versão privada GitHub

Repositório de destino identificado: bananaishere/kaspacellcloud (privado). A publicação externa deve ocorrer depois de concluir a revisão dos testes; preparar o Git local não faz push. A raiz deste diretório contém o frontend e o backend, sem depender dos projetos vizinhos.

Verificar antes do commit/push:

    pnpm install --frozen-lockfile
    pnpm test
    pnpm build
    git add --all
    node scripts/check-source.mjs
    git diff --cached --stat

O auditor lê o conteúdo exato em staging, recusa caminhos privados/gerados, chaves PEM e padrões reconhecidos de credenciais GitHub. É uma proteção adicional, não uma auditoria completa. A CI repete instalação, auditoria do snapshot Git, testes e build. Fixtures contêm chaves determinísticas públicas de testes: não as financiar nem usar como contas próprias.

Excluídos: node_modules, dist, .local, lab/.local, .env locais, identidades *.private.json, tokens de nós, recibos, dados de apps e provas de transações. O ZIP de código também os exclui. Backups do operador ficam fora do repositório; criar uma cópia externa privada é responsabilidade operacional.

Estado desta versão: piloto local e testnet, Micro/Standard com cobrança pelo manifesto; Heavy acima de 50 MiB indisponível. Autoria CREATE/UPDATE/rollback validada com KasWare e Kastle; faturação UPDATE continua bloqueada. Os envios MICRO de ambas foram confirmados no RPC, e os dois recibos foram restaurados com as provas. A lista continua a ser de operador único. Contratos de armazenamento, PoR, remuneração periódica dos nós e mainnet não estão implementados/ativados.

Na revisão de 2 novembro, adm-zip foi atualizado para 0.6.1 após oito avisos conhecidos
na versão anterior. A auditoria de dependências de produção ficou sem avisos; a CI
passa a verificar o mesmo limiar. Essa verificação não substitui auditoria independente.

Para Vercel, publicar o frontend não instala armazenamento nem o backend. Ver DEPLOYMENT.md. Para critérios de mainnet, ver MAINNET_READINESS.md. Não ativar mainnet por alterar apenas uma variável de rede.
