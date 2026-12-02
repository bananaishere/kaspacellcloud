# Documentação

## Estado atual: app pública na Testnet-10

A app está em **https://kaspacell.cloud/** e usa nós de armazenamento públicos
registados no GitHub. O browser prepara e verifica o conteúdo; os nós guardam as
células; a Kaspa Testnet-10 regista o pagamento e o compromisso do manifesto; a
carteira assina o pagamento e a autoria. Os bytes não ficam na blockchain.

Estado em dezembro de 2026: dois nós públicos conhecidos, dois pagamentos de
100 tKAS verificados (incluindo a origem na pool), instalador Windows
**testnet.31** com tema claro/escuro. O segundo nó ainda não tem payout assinado,
endpoint estável nem provas PoR. Mainnet desativada.

Começa por:

- [Publicação e deployment](DEPLOYMENT.md)
- [Economia e preços](ECONOMICS.md)
- [Guia público da Testnet-10](PUBLIC_TESTNET.md)
- [Repositório e versão do nó](NODE_REPOSITORY.md)
- [Operação de um nó](OPERATOR_NODE.md)
- [Apps, pacotes e ZIPs](APPS_AND_PACKAGES.md)
- [P2P no browser](BROWSER_P2P.md)
- [Visualizador isolado](P2P_VIEWER.md)
- [Banner social e cartão X](SOCIAL_BANNER.md)
- [Modelo de segurança e privacidade](SECURITY_MODEL.md)
- [Uso aceitável](ACCEPTABLE_USE.md)
- [Política de segurança](../SECURITY.md)

## Documentos históricos do laboratório local

Alguns documentos descrevem o antigo laboratório local de seis processos, o
coordenador em `lab/`, os peers em 6091/6092 e testes que não representam a
topologia pública atual. Continuam no repositório como contexto histórico:

- `BACKUP_RESTORE.md`, `DEGRADED_WRITES.md`, `DISTRIBUTED.md`
- `EXTERNAL_NODE_TEST.md`, `ISOLATED_INSTANCES.md`, `LARGE_UPLOADS.md`
- `LOCAL_TESTNET_FLOW.md`, `MAINNET_READINESS.md`, `REGISTRY_RECOVERY.md`
- `VERIFICATION.md` (resultados de ensaios locais)

Quando um destes documentos disser “seis nós” ou “laboratório”, está a descrever
esse percurso antigo, não a app pública. Para o estado atual, usa os documentos
da secção anterior.

## Regra de manutenção

Uma alteração ao comportamento público deve atualizar primeiro os documentos
atuais. Os documentos históricos só devem ser alterados quando o próprio
laboratório for alterado, para não misturar os dois percursos.
