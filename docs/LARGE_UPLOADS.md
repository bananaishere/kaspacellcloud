# Uploads públicos até 5 GiB — laboratório testnet

Os tamanhos usam unidades binárias: 1 GiB = 1 073 741 824 bytes. O limite é
5 368 709 120 bytes, tanto para o arquivo enviado como para a soma dos conteúdos
descomprimidos. A cobrança usa o maior destes valores.

| Plano | Capacidade máxima | Deploy em tKAS |
|---|---:|---:|
| Micro | 5 MiB | 50 |
| Standard | 50 MiB | 100 |
| Heavy | 500 MiB | 250 |
| Super Heavy | 1 GiB | 500 |
| Enterprise | 2 GiB | 800 |
| Enterprise Plus | 5 GiB | 800 + 200 por GiB adicional, arredondado para cima |

Exemplos: 3 GiB custa 1000; 4 GiB custa 1200; 5 GiB custa 1400 tKAS.
A divisão continua 90% pool e 10% plataforma, além da taxa da rede.

O UPDATE mantém o endereço e as regras existentes para ficheiros menores:
10 tKAS até 100 MiB, 50 até 500 MiB. Para os novos tamanhos: 100 até 1 GiB,
150 até 2 GiB e mais 50 por GiB adicional arredondado para cima. Exemplos:
3 GiB = 200 e 5 GiB = 300 tKAS. A revisão independente verifica estes valores.
Mainnet continua desativada. Os cofres AES v1 mantêm o máximo de 500 MiB;
esta alteração não implementa cifragem privada por blocos.

## Percurso de memória limitada

O browser lê blocos de 16 MiB num Web Worker e calcula SHA-256 antes do envio.
O proxy recebe apenas um bloco por pedido. O motor guarda os blocos em disco,
persiste os hashes e rejeita uma repetição com conteúdo diferente. O identificador
de retoma considera nome, tamanho, data e hashes do primeiro/último MiB; cada
bloco é novamente verificado antes de ser reaproveitado.

Após o envio, o motor inspeciona o diretório ZIP/ZIP64 sem carregar o arquivo
inteiro, descomprime em fluxo e verifica comprimentos e CRC. Aceita STORE e
DEFLATE; recusa ZIP cifrado, múltiplos discos, caminhos inseguros, symlinks,
mais de 1000 entradas e diretório central superior a 4 MiB.

Um worker do motor cria as células de 128 KiB, RS 10/30 e raízes Merkle por
stripe. A publicação só é confirmada depois de reconstruir e verificar o SHA-256
de todos os recursos e do ZIP original. O gateway transmite recursos grandes por
streaming, incluindo HEAD e Range; verifica os hashes das células e o hash total
numa leitura completa. Um index.html na raiz continua a abrir como website.

O armazenamento por blocos exige os seis nós disponíveis. O modo degradado
anterior continua no percurso legado até 500 MiB; não foi estendido a estes
uploads grandes. A manutenção cede entre stripes quando há trabalho em primeiro
plano. Os recibos e a autorização de autoria mantêm o percurso existente.

## Retoma e espaço local

“Pausar e retomar mais tarde” interrompe o envio/acompanhamento no browser.
Se o motor já começou a verificar, esse trabalho continua. Selecionar o mesmo
ficheiro e continuar reutiliza os blocos confirmados e o resultado concluído.
Após reinício durante processamento, a verificação recomeça a partir dos blocos
em disco; o transporte já recebido não precisa de ser repetido.

Existem no máximo duas sessões incompletas por motor. Sessões e ficheiros
temporários ficam em `<data-dir>/uploads`, fora do Git. Os blocos da origem são
removidos depois de concluir; sessões incompletas ficam disponíveis para retoma.
O laboratório define 8 GiB de quota por nó, configurável com
`CELLCLOUD_NODE_QUOTA_BYTES`. A paridade pode consumir cerca de três vezes o
conteúdo; preservar também o ZIP original pode duplicar este custo. O início
recusa espaço livre inferior a sete vezes o tamanho enviado mais 1 GiB.
Isto é uma estimativa conservadora, não uma reserva física de disco.

## Reproduzir os ensaios reais

```powershell
pnpm build
node scripts/verify-large-upload.mjs
```

Gera um ficheiro aleatório real de 5 GiB e um ZIP de 3 GiB com index.html e
um recurso grande. Usa API 6340, gateway 6341, proxy 6342 e seis processos
6351–6356, com dados separados em `.local/large-file-validation/<data>`.
Não executar em simultâneo com `verify-degraded-writes.mjs`, que usa estas portas.
Verifica retoma após reinício, repetição idempotente, conflito de blocos,
reconstrução completa, download do ZIP original e leitura parcial com Range.
Não liga ao RPC, não usa carteira e não solicita pagamentos.

O relatório fica em `.local/review/large-upload-results.json`; logs e ficheiros
gerados permanecem no diretório do ensaio para revisão. Não são dados do utilizador.

Para verificar o Web Worker no navegador:

```powershell
node scripts/verify-browser-large.mjs
```

Abrir http://127.0.0.1:6343, selecionar o ficheiro de 5 GiB gerado e iniciar a
leitura. O resultado fica em `.local/review/browser-large-upload-results.json`.
Este ensaio usa o worker de produção e não envia os bytes do ficheiro.

O teste completo com extensão e pagamento real do novo escalão requer revisão
e assinatura manual do utilizador em testnet-10. Os testes de armazenamento e
do worker não substituem esse ensaio da carteira.

## Resultado medido em 3 novembro 2026

Os ensaios reais passaram. Registo resumido, sem tokens nem caminhos privados:
[LARGE_UPLOAD_RESULTS.json](LARGE_UPLOAD_RESULTS.json).

| Ensaio | Resultado |
|---|---|
| ZIP de 3 GiB com index.html | Publicado e reconstruído em 411 s |
| Recurso interno do ZIP | 3 221 221 376 bytes, SHA-256 igual ao original |
| Download do ZIP original | 3 221 225 472 bytes, SHA-256 igual ao original |
| Ficheiro público de 5 GiB | Publicado e reconstruído em 408 s |
| Download do ficheiro de 5 GiB | 5 368 709 120 bytes, SHA-256 igual ao original |
| Range a atravessar uma fronteira de stripe | 2001 bytes exatos |
| Reinício após quatro blocos recebidos | Retoma sem reenviar os blocos |
| Repetição / alteração de um bloco | Repetição aceite; bytes diferentes recusados |
| Web Worker no navegador | 5 GiB em 320 blocos, 22,27 s; 222 atualizações da UI |

Pico RSS amostrado a cada 500 ms: motor 458 MiB (inclui worker), proxy frontend
173 MiB, cliente do ensaio 233 MiB. Estes valores pertencem a este computador;
não representam um limite garantido de RAM nem um benchmark de rede externa.
O teste usou dados aleatórios reais, não ficheiros esparsos nem conteúdo repetido.
O ZIP real testado tinha 3 GiB; o ficheiro avulso tinha 5 GiB.
Não foi efetuado pagamento para estes dois ensaios.
