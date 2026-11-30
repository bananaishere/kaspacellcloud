# Descoberta e disponibilidade de nós — Testnet-10

A página **Nós** verifica automaticamente os contactos conhecidos e os vizinhos
que estes anunciam no handshake assinado. Não existe inscrição global automática
de qualquer programa que seja iniciado na Internet.

## Como funciona

1. Liga a um contacto conhecido em **Nós**, conferindo a identidade pública.
2. O browser lê os vizinhos anunciados no `hello.replicas` assinado e verifica
   cada vizinho com um novo handshake, preso à sua identidade e à Testnet-10.
3. O painel mostra os nós que responderam. Repete a consulta a cada 30 segundos
   enquanto a página estiver visível; um estado sem atualização expira em 90 segundos.

As consultas são apenas de leitura (`hello` e `replicaStatus`). Não pedem assinatura
à carteira, não enviam pagamentos e não concedem autorização de upload.
Há um limite de 16 contactos por consulta e duas verificações em simultâneo.
Conflitos entre endereço e identidade são ignorados; não substituem contactos conhecidos.

## Dois contextos

- **Rede ligada:** parte do nó selecionado. Permite os contactos locais já
  autorizados pela política do laboratório, sem os apresentar como nós públicos.
- **Nós da comunidade:** parte do diretório `public/testnet-peers.json` e dos
  perfis públicos guardados no browser. Só aceita endpoints WSS compatíveis.
  Os vizinhos descobertos são identificados separadamente do diretório revisto.

Os contactos descobertos durante a sessão continuam a ser verificados mesmo que
o primeiro contacto deixe de responder. Recarregar a página volta a exigir um
contacto inicial no diretório, num perfil guardado ou na ligação selecionada.

## O que um novo operador precisa de fazer

Executar um daemon isolado não o torna visível aos restantes utilizadores.
O operador precisa de um endpoint alcançável, identidade pública, origem da app
autorizada e um primeiro contacto com a rede. Os vizinhos de replicação continuam
a ser configurados e autenticados pelos operadores; esta interface não altera
essas permissões. O formulário GitHub prepara o registo público do perfil. A app recolhe automaticamente os registos abertos, sem exigir um novo commit por operador.

O diretório inicial pode estar vazio. A app consulta também os registos públicos no GitHub, aproximadamente a cada dois minutos, sem credenciais. Cada perfil continua a exigir um handshake independente antes de contar como ativo. Uma falha do feed mantém os contactos conhecidos e é apresentada separadamente da disponibilidade.

## Verificação local

No laboratório, ligar apenas a A (`6091`) permitiu descobrir B (`6092`) e mostrar
**2/2 ligados**, com verificação independente das identidades, sem token de upload
nem uso da carteira. Os testes automatizados cobrem também paragem e regresso de B,
persistência da identidade, anúncios inválidos, conflitos, cancelamento e limites.

Este resultado confirma disponibilidade observada neste computador. Não prova
máquinas independentes, retenção futura, remuneração dos operadores ou alcance WAN.
Mainnet permanece desativada.

## Versão pública

O build Production da Cloudflare ativa o modo `publicTestnet`. Não consulta a API do laboratório, não usa o gateway local e não permite ligações a nós loopback/LAN. O frontend completo mantém a carteira nativa e o percurso P2P; não é a página restrita de operadores. A página Nós e a Visão geral mostram a disponibilidade verificada. Sem registos disponíveis, mostram zero, sem inventar nós.

A configuração e o guia dos operadores estão em [PUBLIC_TESTNET.md](PUBLIC_TESTNET.md). O GitHub é um canal inicial de descoberta, não o armazenamento dos ficheiros. Publicar um perfil não atribui confiança de replicação nem autorização de upload.
