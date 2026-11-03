# Cofre experimental — testnet-10

Esta implementação destina-se apenas a ensaios com ficheiros de teste. Não teve
auditoria criptográfica independente. Não considerar as duas aprovações da mesma
carteira como prova de compatibilidade permanente entre versões de extensões.
Mainnet continua desativada.

## Compatibilidade observada — 3 novembro 2026

O utilizador validou criação e abertura com KasWare, palavra-passe errada e
reabertura após atualizar a página. O Deploy público Kastle também foi reportado
como funcional, mas o ensaio privado devolveu duas assinaturas diferentes para
a mesma mensagem. A criação foi interrompida antes de ler/cifrar/enviar o
ficheiro e antes do pagamento.

Por isso, a integração atual recusa Kastle para criar/desbloquear cofres logo
no formulário e no conector, antes de pedir uma assinatura secreta. Deploy
público, pagamentos e autoria Kastle continuam suportados. Não há fallback para
proteção só por palavra-passe, nem gravação da assinatura para tentar contornar
a incompatibilidade. Um futuro suporte privado Kastle requer um método adequado
de derivação reproduzível e uma validação própria; não basta retirar o bloqueio.

## Criar e abrir

1. No Chrome, ligar a carteira em testnet-10 e abrir Deploy.
2. Dar um nome, escolher o ficheiro/ZIP e selecionar Privado · Cofres. Não há
   mudança de página nem envio de bytes nesta seleção.
3. Introduzir uma palavra-passe de pelo menos 12 caracteres, a confirmação e o
   consentimento da assinatura secreta. Usar Deploy privado · cifrar e assinar.
4. Aprovar dois pedidos da mesma mensagem de chave. Se as assinaturas diferirem,
   a criação é recusada antes de ler/cifrar/enviar o original. Não há cobrança
   nesses pedidos de mensagem.
5. Depois da cifragem, concluir pagamento testnet e autoria no resumo em Deploy.
   Só publicações com autoria concluída entram na página Cofres; esta página
   serve para desbloquear e abrir, não para criar. Retomas privadas ficam em Deploy.
6. Abrir Cofres, atualizar a página e testar o desbloqueio com a mesma carteira e
   palavra-passe. Testar também palavra-passe errada e outra carteira, sem voltar
   a pagar. Os nomes só aparecem após decifrar os metadados.

Os ficheiros podem ser abertos com Abrir aqui dentro da sessão desbloqueada dos Cofres, sem
nova assinatura. Abrir o gateway noutro separador inicia uma sessão independente
que exige os dois fatores novamente; não se transferem chaves entre origens.
Depois do desbloqueio, ZIPs abrem num explorador local com lista, tamanhos,
pré-visualização de imagens, texto e PDF, e download individual ou do arquivo
original. A descompactação ocorre apenas no browser, com limites de quantidade,
tamanho expandido e validação de caminhos. HTML/SVG aparecem como texto; não são
executados. Um download decifrado é uma cópia em claro no computador.
Gestão de UPDATE privado ainda não é disponibilizada nesta interface inicial;
o UPDATE público e os seus preços não foram alterados.

## Construção e limites

- Conteúdo e metadados privados são cifrados no browser com AES-256-GCM, tags de
  128 bits e IVs aleatórios distintos. O cabeçalho é autenticado.
- A palavra-passe passa por PBKDF2-SHA-256, 600000 iterações e salt derivado do
  proprietário/domínio de protocolo. HKDF-SHA-256 combina esse resultado com o
  hash de uma assinatura KIP-5, usando salt aleatório por ficheiro.
- A assinatura de chave é verificada no browser com Noble e o hash Kaspa
  PersonalMessageSigningHash. **Esta assinatura é um segredo de decifragem**:
  não é uma autorização normal e não pode ser copiada, publicada ou enviada.
  A aplicação não a envia ao backend, diário, recibos ou localStorage.
- O modo KasWare pede `noAuxRand:true` e compara duas assinaturas na criação.
  A API Kastle não documenta essa opção e o ensaio manual falhou a comparação;
  o conector atual recusa Kastle antes de pedir o fator privado. Uma KasWare
  incompatível também é recusada, sem fallback para proteção só por password.
- O fator da carteira é reutilizado apenas em memória durante a sessão de
  desbloqueio. Perder a capacidade de reproduzi-lo pode impedir a recuperação,
  mesmo com a palavra-passe. Verificar sempre reabertura após reload e após
  alterações à extensão. Não existe chave de recuperação que contorne os fatores.
- O formato público contém proprietário, salts/IVs e metadados cifrados. Tamanho,
  identidade da carteira, manifesto e existência do conteúdo não são ocultados
  à rede/operador; nomes, tipo original e bytes em claro ficam cifrados.
- Backend e recibos usam apenas o nome genérico Cofre privado/content.ccvault.
  A Biblioteca e os seus contadores excluem estas publicações. Cofres apresenta
  uma contagem e cartões da carteira ligada. Os nomes de identificação ficam só
  no localStorage deste navegador, separados por carteira e manifesto: são
  visíveis a quem aceder ao ecrã/perfil do browser, mas não vão para a rede.
  Noutro navegador, usa-se um identificador genérico até ao primeiro desbloqueio.
  Escolher outro cofre bloqueia o anterior e exige novamente os fatores; a sessão
  nunca desbloqueia todos os arquivos automaticamente.
- Novos manifestos conservam explicitamente `mode: vault`. Os primeiros cofres,
  que omitiram esse campo, são reconhecidos pelo ficheiro reservado único e pelo
  cabeçalho verificado, com proprietário igual a `author_pubkey`. Essa leitura não
  reescreve o manifesto, não muda o hash nem requer novo upload ou pagamento.
- Saída da página, alteração de carteira, ocultação do separador ou dois minutos
  de inatividade bloqueiam a sessão, removem referências às chaves, limpam buffers
  controlados pela aplicação e revogam URLs temporários. JavaScript e o browser
  não permitem garantir apagamento físico de todas as cópias em memória.
- Um frontend/extensão comprometido pode capturar os fatores durante o uso.
  Este modo não protege contra malware, captura de ecrã durante desbloqueio ou
  aprovação da mensagem secreta num site malicioso. Assinaturas são normalmente
  públicas; esta construção depende explicitamente de conservar esta em segredo.
- O limite de 500 MiB inclui o envelope cifrado; o original deve ser ligeiramente
  menor. O preço considera os bytes cifrados, incluindo esse overhead.

Fontes primárias para compatibilidade:
[KasWare provider](https://github.com/kasware-wallet/extension/blob/main/src/content-script/pageProvider/index.ts),
[Kastle API](https://docs.kastle.cc/readme/how-to-integrate/kastle-wallet-api),
[Kaspa message signing](https://github.com/kaspanet/rusty-kaspa/blob/master/wallet/core/src/message.rs).

Os testes cruzam a verificação browser com assinaturas do SDK Kaspa e verificam
recusa de password/carteira errada, corrupção e ausência de metadados em claro no
gateway. A aprovação na extensão instalada é obrigatoriamente um ensaio manual;
o êxito de fixtures não é homologação da KasWare/Kastle do utilizador.
