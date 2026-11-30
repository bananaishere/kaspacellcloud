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

Estado em 3 novembro 2026: piloto local testnet-10, transporte público até 5 GiB
e Cofres até 500 MiB. Deploy público, UPDATE pago e recusa/retoma validados pelo
utilizador com KasWare e Kastle; recibos únicos e autoria conferidos no backend.
Rollback pago Kastle também confirmado no mesmo link. Cofres KasWare ensaiado;
Kastle incompatível com o formato privado atual e recusada antes de pedir o fator
secreto. Ver PUBLICATION_WORKFLOW.md, PRIVATE_VAULTS.md e LARGE_UPLOADS.md.
Mainnet, PoR e distribuição automática de recompensas aos operadores continuam
inativos. O laboratório continua local em 5191, sem ponte ativa; publicar no
GitHub/Cloudflare não cria um serviço de armazenamento público.

Fecho local desta revisão: 138 testes aprovados, sem falhas. O teste de duas
instâncias usa agora uma porta de entrada livre para não colidir com serviços
existentes em 8000; os valores padrão do launcher do laboratório foram mantidos.
A auditoria `pnpm audit --prod --audit-level high` não encontrou vulnerabilidades
conhecidas. Os commits a publicar não incluem caminhos privados/gerados.
Os testes não solicitaram assinaturas nem usaram fundos de utilizadores.

Na revisão de 2 novembro, adm-zip foi atualizado para 0.6.1 após oito avisos conhecidos
na versão anterior. A auditoria de dependências de produção ficou sem avisos; a CI
passa a verificar o mesmo limiar. Essa verificação não substitui auditoria independente.

Para Cloudflare, publicar o frontend não instala armazenamento nem o backend. Ver DEPLOYMENT.md. Para critérios de mainnet, ver MAINNET_READINESS.md. Não ativar mainnet por alterar apenas uma variável de rede.
