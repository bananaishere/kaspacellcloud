# Deploy, UPDATE e retoma — estado atual em 3 novembro 2026

## Fluxo atual (substitui o registo histórico abaixo)

### Cancelamento e retoma KasWare/Kastle — 3 novembro 2026

O utilizador recusou a assinatura, retomou e concluiu `Teste cancelamento KasWare`,
manifesto `4d360dcccdd4e9e9362e068835abca79d1240371e76477012120cdd5a27511c3`.
A autoria CREATE está verificada na revisão 1. Existe um único recibo para esse
manifesto, `3415e8f394524849f80eae9ab690147062c8714660e1c9eaffef2eac7d0e88ac`,
50 tKAS, observado CONFIRMED. A retoma após reload não duplicou o pagamento.

O teste revelou uma alternância incorreta em Pendentes durante a reconsulta do
RPC. A correção conserva a conclusão tanto de CREATE como de UPDATE quando
existem autoria aplicada e confirmação histórica suficiente do recibo exato.
RECHECK_REQUIRED/CHECK_UNAVAILABLE não voltam a pedir autoria ou pagamento;
a confirmação atual permanece separada no Histórico. Reorganizações continuam
a retirar a confirmação e mantêm acompanhamento. Sem autoria válida ou sem
confirmação anterior, a publicação continua pendente.

O utilizador concluiu também o ensaio `Teste cancelamento Kastle`. A consulta
ao laboratório confirmou autoria verificada na revisão 1 para o manifesto
`dba0032ca3c062b448cd9e89363fbe700ae3285dbeef60be3f4f1d0de8183d2e`
e um único recibo, transação
`2a6c5b9782edbc8a587dae3be6a47fed8440eb6c7aac8edfa17d335be76308c3`.
Estado observado: CONFIRMED, verificação fresca, 542 blocos, 50 tKAS
(2,5 tesouraria + 47,5 pool), taxa 0,004222 tKAS. Os dados repetidos na
mensagem do ensaio correspondem ao mesmo identificador, não a dois pagamentos.
Estes resultados concluem esta ronda manual de recusa/retoma nas duas carteiras;
não constituem auditoria independente nem aprovação de Mainnet.

O formulário apresenta destino e nome, por esta ordem, num cartão único. A primeira
visita usa inglês; escolhas posteriores PT/EN são conservadas neste navegador.
Links gerados ou copiados de Drive e Cofres levam `lang=pt` ou `lang=en` e mantêm a
seleção de idioma no gateway. Nos cofres, mudar o idioma não recarrega nem bloqueia
a sessão. Websites publicados conservam o seu URL e conteúdo: o idioma interno de
um site depende dos controlos implementados pelo seu autor, não é traduzido pelo gateway.

### Resumo de espaço por carteira

A Visão geral soma o tamanho lógico de cada manifesto próprio uma única vez,
com divisões por público/privado e versão atual/anterior/outros ou pendentes.
Não inclui a sobrecarga de paridade/réplicas nem representa uma quota disponível.
UPDATE acrescenta o tamanho do novo manifesto; rollback apenas reclassifica uma
versão que já estava guardada. Manifestos repetidos no histórico não duplicam
bytes. Tamanhos indisponíveis são sinalizados e excluídos do total. Biblioteca
mostra o tamanho atual e o resumo por aplicação; Cofres mostra bytes cifrados.

Registo manual do utilizador em 3 novembro 2026: os testes atuais com KasWare
foram reportados sem problemas; Deploy público e UPDATE Kastle também concluídos.
Confirmação posterior do utilizador: testes KasWare, UPDATE e Cofres, incluindo
palavra-passe errada e reabertura após atualizar a página, concluídos sem problemas.
Deploy público Kastle confirmado pelo utilizador. O Deploy privado Kastle falhou
a verificação de assinatura reproduzível antes do envio; a incompatibilidade é
agora indicada antes de pedir password/assinatura. Cofres usa a KasWare validada;
ver PRIVATE_VAULTS.md. UPDATE pago Kastle confirmado no fluxo atual, conforme abaixo.
Na primeira tentativa Kastle, a conta escolhida coincidiu com a tesouraria de teste; o
pagamento foi recusado antes de preparar a transação. Repetir com uma conta
testnet-10 distinta dos dois destinatários, criando o Deploy nessa conta para
manter a autoria correta. O frontend passa a explicar a coincidência sem mostrar
apenas `DISTINCT_PAYMENT_ADDRESSES_REQUIRED`; a regra financeira mantém-se.

UPDATE Kastle confirmado em 3 novembro para `onchainpos banner`: transação
`e4e9ab4274fbd23d33d964b758673851200ec3d4cf68fd78aa399fc7dd2b3856`,
10 tKAS (0,5 tesouraria e 9,5 pool), taxa de rede de 0,021053 tKAS.
O recibo foi observado CONFIRMED, com verificação fresca e 265 blocos. A autoria
da revisão 2 está verificada, manifesto
`0c4d19891b8ec24ed340c2f85e07106a06d119de0dbc7153ee1b3ad790e7075d`.
O endereço estável conservou a raiz `c69096b4…`; a leitura de `/og-image.jpg`
devolveu HTTP 200, 64916 bytes e SHA-256
`9c0062cbdd0286a481224330b0996f53cd27a01ef247dee3e23d0ccfbb87ce08`,
igual ao manifesto. Esta verificação não assinou nem reenviou pagamentos.

Rollback Kastle confirmado em 3 novembro: recibo
`c5f156aa67181714d147b5118d6012f31fa88a3cca6b9dc5a722a2e7b1b1e1c0`,
revisão 3 assinada e aplicada ao manifesto original `c69096b4…`, conservando o
endereço estável. O gateway devolveu os 1746823 bytes originais com hash correto.
A verificação posterior observou os recibos das revisões 2 e 3 como CONFIRMED.

Foi corrigido um falso Pendente após rollback: sair da versão atual não invalida
uma autorização já concluída. Um rascunho UPDATE é comparado com a revisão e o
antecessor exatos no histórico verificado, sem confundir um rollback futuro com
uma ocorrência antiga do mesmo manifesto. Uma operação já aplicada, com recibo
confirmado no histórico, também não volta a pedir autoria durante uma falha
temporária de consulta ao RPC. A confirmação atual do pagamento permanece
separada e indisponibilidade não autoriza operações novas; reorganizações
continuam sinalizadas. Revisões desatualizadas são recusadas antes de pedir
outra assinatura. Não se reenvia nem se duplica o pagamento existente.

UPDATE KasWare confirmado em 3 novembro: transação
`1cd91f0c52ae47cbb9ad73b007ac8b86a844e68522c92dbe30e61eaf756c8eed`,
10 tKAS, manifesto `8157696d4009aa24db2107e7b028e8ba8cf3af8fefa03a7e446c89c99e4adf5f`,
revisão 2 aplicada à publicação de animações, conservando o endereço estável.
O nome e o tipo do novo ficheiro não precisam de coincidir com os originais.
Um alias antigo com autoria mas sem pagamento inicial não pode usar a tarifa
UPDATE. A interface sinaliza essa condição antes do upload e permite rever o
pagamento PUBLISH do manifesto original, separado do UPDATE pendente. Recibos
existentes sem confirmação atual retomam acompanhamento, sem novo pagamento.

A Biblioteca, os pendentes e os contadores pessoais são filtrados pela chave
pública da carteira ligada em testnet-10; só aliases com autoria verificada são
listados como aplicações próprias. O histórico mostra os recibos da conta que
pagou. Desligar/trocar de carteira limpa a seleção e a revisão anterior. Os nós
continuam a mostrar o estado global do serviço. Publicações antigas sem autoria
não são atribuídas automaticamente a uma conta. Esta filtragem de interface não
é controlo de acesso à API e não torna privados os ficheiros públicos.

O resumo de Deploy apresenta uma fase de cada vez: rever e assinar, confirmar o
envio, acompanhar a rede, autorizar autoria e concluir. A primeira assinatura de
pagamento exige aprovação na revisão; não abre automaticamente ao terminar o
upload. Fechar ou guardar para mais tarde encaminha os pendentes públicos para a
Biblioteca e os privados para Cofres. Retomar reutiliza o manifesto e os recibos,
sem novo upload ou pagamento quando já existe um envio registado. A conclusão
permanece no mesmo popup até escolher o destino final.

Para ativar UPDATE pago apenas no laboratório testnet:

```powershell
node --env-file=.env.testnet.local scripts/dev-ownership.mjs --payments --updates
```

Não iniciar outra cópia enquanto 5191 estiver ocupado. Os dados permanecem em
`.local/ownership-lab`. Sem `--updates`, a cobrança UPDATE fica desativada.
Mainnet não é suportada neste percurso.

A navegação atual é Visão geral, Biblioteca, Cofres, Deploy, Histórico e Como
funciona. Deploy concentra nome, upload, resumo copiável, assinatura, envio
explícito, confirmação e autoria. A Biblioteca permite retomar Pendentes sem
outro upload/pagamento. Histórico é apenas consulta de recibos por nome.
Público · Biblioteca e Privado · Cofres são escolhas no mesmo formulário Deploy.
A criação privada não redireciona para Cofres: cifragem, pagamento e autoria
concluem em Deploy. Cofres apenas lista conteúdo privado já autorizado, após
desbloqueio. Escolher ficheiro/visibilidade não transmite os bytes; a previsão
ZIP é local e a inspeção pública no backend só ocorre ao confirmar Deploy.
O pagamento e a mensagem de autoria continuam a ser duas aprovações distintas.
O clique explícito em “Deploy/Update · assinar na carteira” prepara a revisão e
pede a assinatura à extensão ligada depois de guardar/verificar o ficheiro.
Não repete automaticamente uma assinatura recusada ou expirada e não envia a
transação automaticamente. Retomas/Pendentes exigem rever e assinar explicitamente.
O resumo apresenta o nome, a Merkle Root verificada e uma pré-visualização do
conteúdo guardado; isso não representa pagamento confirmado.

| Tamanho total considerado da nova versão | Preço UPDATE |
| --- | --- |
| Até 100 MiB inclusive | 10 tKAS |
| Acima de 100 até 500 MiB | 50 tKAS |

A taxa de rede é adicional, com outputs de 10% plataforma e 90% pool.
Considera-se o maior entre arquivo e conteúdo expandido, não o aumento de tamanho.
**O transporte local aceita agora até 500 MiB**, incluindo o tamanho total
expandido do ZIP. O ciclo UPDATE com extensão real ainda requer ensaio manual.
Os uploads grandes têm até 30 minutos para completar processamento/verificação;
esse prazo não altera a validade curta da revisão de pagamento, criada depois.
Verificação operacional: um ficheiro de 51 MiB foi enviado pela API do frontend,
classificado como Heavy e reconstruído no gateway com SHA-256 idêntico, sem
criar pagamentos. O envio de 500 MiB exatos com carteira fica para ensaio manual;
as fronteiras de 500 MiB e preço 250 tKAS são verificadas pelo código de limites.

Só o autor original pode pagar/aplicar UPDATE sobre uma publicação originalmente
paga. O pagamento vincula aplicação, raiz, autor, versão anterior, revisão e
manifesto candidato. Uma reserva persistente impede cobrar outra vez a mesma
revisão, mesmo com um candidato diferente. Aplicar autoria exige confirmação RPC
fresca do pagamento correspondente. Rollback também é UPDATE pago; não reutiliza
um recibo antigo. Em falhas, consultar o Pendente/recibo antes de outra tentativa.

Aplicações assinadas têm links `app-NOME-ID.localhost:6071`: nome normalizado e
sufixo da raiz original. UPDATE/rollback mantêm o endereço. Links antigos
`app-owned-…` continuam resolvidos. Links imutáveis conservam hashes. Isto não
regista DNS público; o túnel temporário ainda usa origens HTTPS próprias.

**Cofres experimental está disponível localmente em testnet-10**, para ficheiros
de teste e extensões que passem a verificação de assinatura reproduzível. Conteúdo
e metadados são cifrados antes do upload e exigem carteira + palavra-passe para
abrir. Antes do desbloqueio, não há lista/contagem/nomes. Ver
[instruções e limites criptográficos](PRIVATE_VAULTS.md). Ainda falta validar a
compatibilidade na extensão instalada; não houve auditoria independente. Não
existe migração de conteúdo público para privado nem UPDATE privado nesta fase.

O laboratório é a visão do operador, não um serviço público multiutilizador.
Os bytes ficam nos nós CellCloud. Nós RPC/mineiros Kaspa não passam a armazenar
ficheiros CellCloud automaticamente. A autoria existente permanece vinculada a
5191: o ciclo completo UPDATE/autoria deve ser ensaiado nessa origem local.

---

## Registo histórico anterior à reorganização (não usar como instruções atuais)

## Testes locais atuais

A ponte pública foi encerrada por preferência do utilizador. Os testes continuam
em 5191. O laboratório conserva as duas aplicações, oito publicações e seis provas
de autoria; existe um backup verificado anterior ao reinício.

Para ativar pagamentos testnet de forma explícita, usando a configuração privada:

    node --env-file=.env.testnet.local scripts/dev-ownership.mjs --payments

Sem `--payments`, o launcher mantém RPC/envio desativados. Com essa opção, exige
configuração RPC; o backend valida destinos e a rede testnet-10. Mainnet e UPDATE
pago continuam bloqueados. A ativação não assina nem envia pagamentos: o utilizador
tem de rever, assinar e confirmar o envio na interface. O RPC real foi verificado
sincronizado e na testnet-10 após o reinício.

A interface concentra a indicação TESTNET-10 no fundo da barra lateral, sem o
rótulo NAVEGAÇÃO, banner repetido ou etiquetas de piloto em cada página. A revisão
financeira mantém a rede, valores, destinos, taxa e consentimento. Os limites
continuam documentados e disponíveis em Como funciona.

O laboratório de autoria em http://127.0.0.1:5191/ usa agora esta navegação:

- **Visão geral:** conta ligada, consulta de saldo/rede e totais do laboratório.
- **Biblioteca:** publicações concluídas com nome, cartões expansíveis e versões.
- **Nova publicação:** nome, ficheiro, plano calculado, armazenamento e revisão de autoria.
- **Pagamentos de teste:** revisão financeira, assinatura, envio explícito e recibos.
- **Como funciona:** explicação do piloto.

O botão fixo do topo abre o seletor para ligar, trocar ou desligar a extensão sem
abandonar o formulário atual. Saldo e pagamentos dependem de RPC configurado;
o laboratório de autoria mantém RPC e envio desativados. Não é mostrado saldo fictício.

## Criar, retomar e gerir

Em Nova publicação, escolher um nome antes de guardar o ficheiro. O tamanho e o ZIP
expandido determinam o plano; Heavy acima do limite do piloto continua indisponível.
Depois do armazenamento verificado, a revisão e o consentimento de autoria ficam
na mesma página. Só uma resposta de autoria verificada conclui o endereço assinado.

Depois do upload, metadados mínimos do rascunho ficam no localStorage deste navegador,
separados pela identidade da instância. Permitem retomar sem reenviar bytes. Não são
guardados ficheiros, tokens, desafios ou assinaturas no rascunho. Não equivalem a prova
de autoria, não fazem parte do backup do serviço e não sincronizam entre navegadores.
Antes de concluir o upload, atualizar a página exige voltar a selecionar o ficheiro.

Ficheiros antigos com author_pubkey, ainda sem aplicação assinada, podem ser retomados
em Publicações avulsas / anteriores. Ficheiros sem chave não podem receber dono retroativo.
Retirar um rascunho remove só metadados locais; não apaga conteúdo do armazenamento.

Na Biblioteca, expandir o cartão para abrir, copiar o endereço/dados, verificar integridade,
carregar uma atualização ou escolher Restaurar esta versão. A gestão exige a carteira do
autor em testnet-10. Restaurar também requer revisão e uma nova assinatura; não executa
uma alteração automaticamente. Hashes completos e mensagem integral ficam nos detalhes.

UPDATE tem preço previsto de 10 KAS. O fluxo de atualização mostra essa taxa, em vez dos
escalões de criação, mas UPDATE pago continua bloqueado. A autorização desta fase não cobra
KAS. Pagamento testnet é um fluxo separado, com valores e destinatários revistos explicitamente.

## Verificação

### Prioridade do Deploy sobre a manutenção

A manutenção automática termina a publicação que está a verificar e cede o
armazenamento ao primeiro pedido em espera. O pedido reserva o acesso antes de
aguardar, impedindo que uma nova ronda de manutenção o ultrapasse. Outra escrita
simultânea recebe um conflito antes de executar a operação. A interface apresenta
uma mensagem legível e mantém o código técnico no objeto de erro. Pagamentos,
assinaturas e escritas com resultado incerto não são repetidos automaticamente.

Testes cobrem isolamento de rascunhos por instância, recuperação, remoção, metadados mínimos,
conclusão baseada em provas do serviço, versões históricas ainda por autorizar, recusa de
gestão pela conta errada/mainnet, nomes escapados e tradução. No navegador foram verificados
o seletor sem perda do nome, o rascunho após reload, a retoma sem novo upload e a remoção só
dos metadados de teste. As assinaturas nativas dos ciclos anteriores continuam no diário.
O fluxo reorganizado ainda deve ser repetido pelo utilizador com as extensões reais.

Os dados continuam a ser a visão do operador do piloto. Não existe filtragem autenticada
por utilizador nem privacidade de ficheiros. O laboratório antigo 5190 é preservado;
as novas alterações não foram publicadas no GitHub/Cloudflare.
