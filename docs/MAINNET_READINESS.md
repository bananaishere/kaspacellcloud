# Critérios para terminar testnet e avaliar mainnet

Estado em 1 novembro 2026: o fluxo Standard foi assinado pelo utilizador, verificado criptograficamente, enviado explicitamente e observado como aceite no RPC testnet-10. O recibo ficou associado ao manifesto Banana Arcade, com 5 KAS para tesouraria, 95 KAS para pool e 0,002828 KAS de taxa. Este sucesso valida o percurso do piloto; não valida o protocolo económico de armazenamento.

## Seleção e preços

Cada novo HTML escolhe o menor escalão compatível. Cada ZIP é previamente inspecionado no backend, sem publicação/cobrança, e considera o maior de tamanho do arquivo e soma dos recursos descomprimidos. A seleção pode subir ou descer. Frontend e backend usam a mesma tabela de limites. Uma escolha manual inferior bloqueia deploy; o backend volta a calcular o tamanho, independentemente do cliente.

Micro: até 5 MiB, 50 KAS. Standard: acima de 5 até 50 MiB, 100 KAS. Heavy: acima de 50 até 500 MiB, 250 KAS previstos, mas o piloto continua limitado a 50 MiB de tamanho considerado. Mais de 500 MiB não cabe em nenhum escalão. UPDATE é uma operação explícita, não uma recomendação por tamanho, e conserva o teto experimental de 50 MiB. A inspeção ZIP tem ainda uma proteção de expansão de 100 MiB; arquivos acima desta proteção são rejeitados, não descomprimidos ilimitadamente.

Atualização: o backend já calcula o plano obrigatório a partir do manifesto, volta a verificar esse tamanho na assinatura/envio e bloqueia repetição por conta/manifesto independentemente do escalão. Os metadados de arquivo que excedam o conteúdo expandido entram no hash do manifesto. UPDATE fica bloqueado até existir autorização de propriedade da aplicação; ainda não constitui um fluxo de atualização por carteira implementado.

## Fechar a matriz testnet

- Repetir revisão, assinatura, envio e confirmação com KasWare e Kastle, registando qual extensão/versão executou cada teste. As duas ligações foram testadas; o provedor de todos os envios reais não ficou identificado.
- Testar Micro e o fluxo de atualização depois de vinculados à autorização correta. Heavy só depois de suportar e medir 500 MiB no backend ou ser explicitamente retirado da oferta pública.
- Verificar cancelamento na extensão, troca de conta/rede, expiração, fundos insuficientes e tentativa de alterar plano/destinos.
- Ensaiar reinício e perda de resposta após submit, RPC indisponível, duplo clique e tentativa de repetir pagamento. Os testes automatizados já simulam estes casos; completar ensaios operacionais sem repetir transações por engano.
- Restaurar backups de identidade, versões, células e recibos numa instalação isolada. Testar corrupção e perda de nós sem usar dados únicos do utilizador.

Não é necessário gastar KAS de teste em todos os cenários negativos: transações adulteradas, reorganizações e timeouts podem e devem ser testados em fixtures controladas.

## Lacunas que impedem mainnet

1. **Cobrança e propriedade:** manter a vinculação implementada de preço/tamanho/manifesto; comprovar propriedade por utilizador nas atualizações/rollback; definir idempotência económica e regras de recuperação de reservas incertas.
2. **Confirmação duradoura:** substituir a janela experimental de 15 minutos por acompanhamento persistente e escalável, com recuperação após indisponibilidade, histórico de reorganizações e fonte de verificação adequada. Uma política de 10 blocos num RPC não é garantia de finalidade económica.
3. **Protocolo de armazenamento:** definir retenção, responsabilidade dos nós, remuneração, PoR e mecanismos contratuais. Hoje, mandar 95% para um endereço não paga automaticamente aos operadores nem garante permanência. Covenant/escrow ainda não implementados.
4. **Infraestrutura real:** operar nós em máquinas/falhas independentes, backend persistente, backups externos e gateway HTTPS/wildcard DNS. Seis processos neste computador não toleram perda da máquina. Publicar só o frontend na Vercel não cria esta infraestrutura.
5. **Segurança e operação:** autorização por utilizador, quotas, proteção de recursos/uploads, revisão independente de transações e codec, observabilidade e procedimento de recuperação. O piloto atual é de operador único por token.

Só avaliar ativação mainnet depois destes critérios, da revisão de segurança e da configuração explícita de destinos mainnet de tesouraria/pool. Os endereços kaspatest não são destinos mainnet. O código atual continua a recusar rede mainnet no percurso de pagamentos testnet.
