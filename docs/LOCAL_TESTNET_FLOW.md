# Ensaio real local com carteira testnet-10

Preparação de VPS/Oracle/certificados cancelada pelo utilizador. Não foi criada
VM, aberto endpoint WAN ou emitido certificado. Os planos anteriores ficam como
referência histórica; não são necessários para este ensaio. O instalador Ubuntu
iniciado e ainda não publicado foi retirado.

## O que este ensaio valida

Carteira real KasWare/Kastle e transação real na testnet-10, com armazenamento e
gateway locais. Os ficheiros são fatiados em células de 128 KiB e guardados pelos
seis nós locais. A transação compromete o hash do manifesto, que contém as raízes
Merkle; não armazena o ZIP completo na blockchain nem contrata automaticamente
mineradores para guardar ficheiros. O envio de 95% para a pool não implementa a
distribuição de recompensas ou retenção contratada aos operadores.

Uma rede comunitária precisa de participantes a executar nós CellCloud e de
uma forma de descobrir/autenticar esses participantes. Essa operação pública
não foi criada por ligar uma carteira. O teste local não demonstra disponibilidade
com o computador desligado nem uma rede pública de armazenamento.

## Preparar sem gastar tKAS

    node scripts/prepare-local-testnet.mjs

O comando consulta apenas configuração, estado, recibos e RPC de leitura no
laboratório 6070. Cria um ZIP novo com `index.html`, identificador único e hashes
em `.local/local-testnet/<data>/`, além de `readiness.json`. Não publica ficheiros,
prepara transações, solicita assinaturas ou transmite pagamentos.

Abrir `http://127.0.0.1:5191/#deploy` no Chrome que tem a extensão. O navegador
integrado pode não disponibilizar KasWare/Kastle. Começar com KasWare, selecionar
testnet-10 e ligar a conta que vai pagar, diferente dos dois destinos. Não partilhar
seed ou chave privada. Repetir com Kastle usando outro fixture novo, se necessário.

## Percurso no formulário

1. Dar um nome e escolher o ZIP gerado. A seleção automática deve mostrar MICRO,
   50 KAS de teste: 47,5 para pool e 2,5 para tesouraria, mais a taxa apresentada
   na revisão. O tamanho do ZIP e dos recursos expandidos continuam validados.
2. Manter **Preparar pagamento testnet após guardar** e clicar
   **Deploy · assinar na carteira**. O conteúdo é guardado/reconstruído e o
   resumo abre na mesma página Deploy. A revisão é preparada em leitura;
   a assinatura exige aprovação no resumo e o envio tem confirmação separada.
3. Conferir rede, ficheiro/manifesto, preço, destinos, taxa e troco. Marcar a
   confirmação e clicar **Assinar e verificar (sem envio)**. Aprovar na extensão.
4. A app verifica criptograficamente a assinatura e revê os UTXOs. Isto ainda
   não é pagamento confirmado. Para testar inclusão na rede, rever novamente,
   marcar o consentimento de envio e usar **Enviar na testnet-10**.
5. Aguardar a confirmação RPC (política local de dez blocos posteriores). O
   recibo conserva o ID da transação e o manifesto. Surge **Abrir conteúdo no
   gateway local** apenas para confirmação atual e publicação correspondente.
6. Abrir o link, conferir o identificador do ensaio e comparar o hash do
   `index.html` reconstruído com `readiness.json`. O ZIP original também pode
   ser descarregado pelo gateway e comparado. Não repetir o pagamento se uma
   resposta se perder: consultar/reverificar o mesmo recibo.

O gateway reconstrói bytes e verifica hashes/Merkle roots. ZIP com `index.html`
na raiz abre como site; sem ele abre em Drive. A pré-visualização local antes do
pagamento continua disponível e é identificada como tal: esta alteração liga a
experiência de teste ao recibo, não cria uma barreira de pagamento no gateway.

## Autoria e limites

A assinatura de autoria CREATE/UPDATE é uma mensagem separada do pagamento.
Preparar autoria no upload vincula a chave pública ao manifesto; terminar a
autorização é necessário para gerir um endereço estável na Biblioteca. O link
imutável do ensaio não depende de autorizar um alias. UPDATE pago fica ativo no
laboratório com `--payments --updates` e exige publicação inicialmente paga,
conta do autor e recibo confirmado da revisão exata antes da autorização.
Preços e resultados manuais atuais: PUBLICATION_WORKFLOW.md e LARGE_UPLOADS.md.
Cofres é experimental e foi validado com KasWare; a integração Kastle atual não
suporta a chave reproduzível necessária ao formato privado.

Os testes automatizados continuam a usar fixtures sem fundos. A assinatura da
extensão e a aprovação de envio deste novo ensaio têm de ser feitas pelo
utilizador. Registar apenas o ID, manifesto, resultado e hashes no relatório,
sem credenciais. Falha/reorganização retira a confirmação atual; o histórico
anterior não a substitui.
