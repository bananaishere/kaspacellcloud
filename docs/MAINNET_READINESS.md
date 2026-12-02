# Critérios para terminar testnet e avaliar mainnet

## Situação atual — 3 novembro 2026

Atualização desta revisão: fluxo Deploy unificado, Histórico apenas de consulta,
Pendentes retomáveis e UPDATE pago testnet opt-in (`--payments --updates`).
As verificações locais cobrem preço, autor, revisão, recibo persistente e
autorização condicionada à confirmação fresca. O utilizador concluiu Deploy
público, UPDATE pago e recusa/retoma com KasWare e Kastle; recibos e autoria foram
conferidos no laboratório sem novos pagamentos. Rollback pago Kastle também foi
verificado, com revisão 3 e conteúdo original recuperado no mesmo endereço.
Os identificadores e resultados estão em PUBLICATION_WORKFLOW.md.
O transporte público local aceita até 5 GiB; os cofres mantêm 500 MiB.
As regras por tamanho estão em `lab/lib/upload-policy.mjs` e
`lab/lib/payment-intent.mjs`. O Cofre experimental foi ensaiado com KasWare,
incluindo reabertura e password errada. Kastle não reproduziu a mesma assinatura
de chave; o cofre privado está bloqueado nessa integração, com aviso prévio.
Não houve auditoria independente; ver PRIVATE_VAULTS.md. Os parágrafos históricos
abaixo que descrevem UPDATE bloqueado referem-se à configuração anterior.
Não existem novos nós públicos CellCloud nem ativação mainnet nesta revisão.
O fecho local de 3 novembro passou 138 testes e a auditoria das dependências de
produção sem vulnerabilidades conhecidas. Isso valida o candidato do piloto;
não substitui a revisão independente e os critérios de operação pública abaixo.

Preparação externa/VPS cancelada pelo utilizador. A prioridade passou a
[upload → revisão → assinatura → envio testnet → gateway local](LOCAL_TESTNET_FLOW.md).
A rede pública de operadores, descoberta e incentivos continua por implementar;
mineradores Kaspa não passam a executar armazenamento CellCloud ao confirmar
uma transação. A configuração WAN anterior fica arquivada.

**Mainnet não pronta e continua bloqueada no código.** O utilizador confirmou que
dispõe apenas deste computador. Não existem ainda nós em máquinas/falhas independentes
nem ensaio de recuperação fora desta máquina. Não é necessário contratar serviços
para continuar os testes locais; esses testes não substituem a validação externa.

A preparação do próximo ensaio está em [EXTERNAL_NODE_TEST.md](EXTERNAL_NODE_TEST.md):
primeiro um endpoint externo com fixtures, depois três nós externos para testar
a perda de um grupo. Estado documentado com base no código `de209d0` e 77 testes;
não representa aprovação de uma campanha externa ou consolidação total do motor.

As configurações históricas das duas etapas foram geradas sem arrancar serviços:
um nó HTTPS externo primeiro, depois 3/6 nós remotos e 3/6 locais. Essa preparação
foi posteriormente cancelada e está arquivada; não existe infraestrutura externa
ativa. Handshake WAN, falha de máquina física e autocura WAN continuam por executar.

O registo histórico de 2 novembro passou 86 testes e build. O ciclo de pagamento do ZIP
`f887f1f2…`, transação `58e9be58…`, foi confirmado na testnet-10; o gateway devolveu
HTTP 200 e o ZIP reconstruído correspondeu ao hash do manifesto. Estes resultados
permitem preparar o piloto para GitHub/Cloudflare, mas não alteram os bloqueios mainnet
descritos abaixo. A Cloudflare serve apenas o frontend desta configuração: operações
completas requerem ligação HTTPS privada à API e ao gateway enquanto os nós locais
estiverem ligados; a ponte antiga bloqueia broadcasts e não deve ser reutilizada
como se já suportasse pagamentos públicos.

| Área | Evidência atual | Falta antes de avaliar mainnet |
| --- | --- | --- |
| Carteiras e pagamentos | KasWare e Kastle: MICRO, 90/10, assinaturas verificadas e confirmação RPC; recusa de repetição | Revisão independente de segurança e percurso mainnet com destinos/configuração próprios |
| Autoria | CREATE, UPDATE e rollback reais; propagação automática e verificação independente nos seis nós testadas localmente | Validar entre operadores, aprovisionamento de confiança, autenticação individual e faturação UPDATE |
| Conteúdo | Drive e Web, células, hashes, ZIP original exato e quatro nós desligados | Retenção e operação em máquinas independentes; política de capacidade e disponibilidade |
| Gateway | Dois gateways locais, failover A→B, estado assinado propagado e router recuperado sem histórico | Tratamento de partições/quórum, redundância do ponto de entrada e operação HTTPS em máquinas independentes |
| Reconciliação | Partição HTTP local, UPDATE durante isolamento e recuperação automática de estado, 11 células e três manifestos | Ensaiar redes/máquinas independentes, retenção durante isolamento e política de quórum/conflitos entre escritores |
| Escrita degradada | ZIP novo, CREATE/UPDATE com B desligado, 10/30 posições mínimas e reparação persistente automática testados | Medir margem de falha, durabilidade física, perdas simultâneas e operação entre máquinas; distinguir limiar de reconstrução de consenso |
| Backups | Restauro isolado com duas aplicações, oito publicações, seis provas e dois recibos | Cópia externa protegida e restauro numa máquina diferente |
| Dependências | adm-zip atualizado de 0.5.18 para 0.6.1; auditoria de produção sem avisos conhecidos | Revisão do código/codec/SDK e monitorização contínua; auditoria de dependências não prova segurança completa |
| Confirmação | Histórico separado, recuperação após reinício, backoff e falhas de processo testados sem reenvio | Fonte histórica adequada para recibos antigos, escala e verificação independente |
| Economia | Split atómico 90/10 e pool distribuída por rondas PoR | Retenção contratada, responsabilidade, incentivos/pagamentos aos operadores e regras de recuperação |

### Próximas fases verificáveis

1. Fechar a cópia de código reproduzível e o commit local, sem dados/identidades privadas.
2. Continuar ensaios locais de reinício, indisponibilidade e restauro sem novos pagamentos.
3. Quando existir outra máquina/operador, executar o procedimento de DISTRIBUTED.md,
   testar TLS, perda de ligação, reinício e reconstrução a partir dos nós externos.
4. Resolver as lacunas de retenção, recuperação do diário e confirmação duradoura;
   definir o serviço que o pagamento efetivamente compra e testar a cobrança UPDATE.
5. Obter revisão independente, repetir a matriz de falhas e só então preparar uma
   configuração mainnet separada para aprovação. Não substituir strings testnet por mainnet.

As secções seguintes conservam os critérios e o histórico inicial. Os pontos de
autoria e carteiras que já passaram acima não devem ser tratados como por implementar.

Estado em 1 novembro 2026: o fluxo Standard foi assinado pelo utilizador, verificado criptograficamente, enviado explicitamente e observado como aceite no RPC testnet-10. O recibo ficou associado ao manifesto Banana Arcade, com 5 KAS para tesouraria, 95 KAS para pool e 0,002828 KAS de taxa. Este sucesso valida o percurso do piloto; não valida o protocolo económico de armazenamento.

## Seleção e preços

Cada novo HTML escolhe o menor escalão compatível. Cada ZIP é previamente inspecionado no backend, sem publicação/cobrança, e considera o maior de tamanho do arquivo e soma dos recursos descomprimidos. A seleção pode subir ou descer. Frontend e backend usam a mesma tabela de limites. Uma escolha manual inferior bloqueia deploy; o backend volta a calcular o tamanho, independentemente do cliente.

Micro: até 5 MiB, 50 KAS. Standard: acima de 5 até 50 MiB, 100 KAS. Heavy: acima de 50 até 500 MiB, 250 KAS previstos, mas o piloto continua limitado a 50 MiB de tamanho considerado. Mais de 500 MiB não cabe em nenhum escalão. UPDATE é uma operação explícita, não uma recomendação por tamanho, e conserva o teto experimental de 50 MiB. A inspeção ZIP tem ainda uma proteção de expansão de 100 MiB; arquivos acima desta proteção são rejeitados, não descomprimidos ilimitadamente.

Atualização: o backend calcula o plano obrigatório a partir do manifesto, volta a verificar esse tamanho na assinatura/envio e bloqueia repetição por conta/manifesto independentemente do escalão. Os metadados de arquivo que excedam o conteúdo expandido entram no hash do manifesto. A autorização de UPDATE por carteira já foi implementada e testada; a sua faturação de 10 KAS continua bloqueada.

## Fechar a matriz testnet

- Revisão, assinatura, envio e confirmação com KasWare e Kastle já passaram. Registar também as versões das extensões numa campanha formal de homologação futura.
- Testar Micro e o fluxo de atualização depois de vinculados à autorização correta. Heavy só depois de suportar e medir 500 MiB no backend ou ser explicitamente retirado da oferta pública.
- Verificar cancelamento na extensão, troca de conta/rede, expiração, fundos insuficientes e tentativa de alterar plano/destinos.
- Ensaiar reinício e perda de resposta após submit, RPC indisponível, duplo clique e tentativa de repetir pagamento. Os testes automatizados já simulam estes casos; completar ensaios operacionais sem repetir transações por engano.
- Restaurar backups de identidade, versões, células e recibos numa instalação isolada. Testar corrupção e perda de nós sem usar dados únicos do utilizador.

Não é necessário gastar KAS de teste em todos os cenários negativos: transações adulteradas, reorganizações e timeouts podem e devem ser testados em fixtures controladas.

## Lacunas que impedem mainnet

1. **Cobrança e propriedade:** manter a vinculação implementada de preço/tamanho/manifesto; comprovar propriedade por utilizador nas atualizações/rollback; definir idempotência económica e regras de recuperação de reservas incertas.
2. **Confirmação duradoura:** acompanhamento persistente, recuperação e histórico limitado já implementados e testados localmente. Falta resolver limites de histórico do RPC, escala e verificação independente. Uma política de 10 blocos num RPC não é garantia de finalidade económica.
3. **Protocolo de armazenamento:** definir retenção, responsabilidade dos nós, remuneração, PoR e mecanismos contratuais. Hoje, mandar 90% para um endereço não paga automaticamente aos operadores nem garante permanência. Covenant/escrow ainda não implementados.
4. **Infraestrutura real:** operar nós em máquinas/falhas independentes, backend persistente, backups externos e gateway HTTPS/wildcard DNS. Seis processos neste computador não toleram perda da máquina. Publicar só o frontend na Cloudflare não cria esta infraestrutura.
5. **Segurança e operação:** autorização por utilizador, quotas, proteção de recursos/uploads, revisão independente de transações e codec, observabilidade e procedimento de recuperação. O piloto atual é de operador único por token.

Só avaliar ativação mainnet depois destes critérios, da revisão de segurança e da configuração explícita de destinos mainnet de tesouraria/pool. Os endereços kaspatest não são destinos mainnet. O código atual continua a recusar rede mainnet no percurso de pagamentos testnet.
