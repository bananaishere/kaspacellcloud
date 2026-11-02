# Escrita degradada local

## Configuração

O modo estrito mantém-se por defeito. Para o ensaio de escrita degradada:

    node scripts/verify-degraded-writes.mjs

Cria duas instâncias descartáveis com três nós lógicos cada, diretórios privados
e logs separados. API 6340, gateway A 8101, gateway B 8102 e nós 6351–6356.
Não altera a aplicação em 5191. Os processos terminam no fim do ensaio.

Para ativação explícita num laboratório configurado, definir no coordenador:

    CELLCLOUD_ALLOW_DEGRADED_WRITES=true
    CELLCLOUD_REPAIR_INTERVAL_MS=5000

A manutenção automática é obrigatória; intervalo zero impede o arranque com
escrita degradada. A configuração de autoria/peers continua separada. O modo
não habilita cobrança UPDATE, assinaturas automáticas ou pagamentos mainnet.

## Critério de sucesso

- Mantém células de 128 KiB, Reed–Solomon 10+20 e distribuição por seis nós.
- Para **cada stripe**, escreve as 30 posições e relê as posições confirmadas.
  Exige pelo menos 10 posições distintas com tamanho e SHA-256 corretos.
- Reconstrói a stripe e compara os bytes com a entrada. Não soma posições de
  stripes diferentes para atingir o limiar.
- Exige pelo menos duas cópias verificadas do manifesto em nós distintos.
- Verifica todos os recursos e os bytes exatos do ZIP original antes de concluir.
- Guarda atomicamente a reparação pendente antes de confirmar o upload. Uma
  falha de persistência ou de quórum não devolve sucesso.

O manifesto e os hashes não incluem o estado transitório da replicação: o mesmo
conteúdo conserva o ID em modo estrito ou degradado. A resposta HTTP acrescenta
`writeStatus`, com modo degradado, posições em falta, cópias de manifesto e
reparação pendente. CREATE/UPDATE de aliases continuam a exigir autorização do
autor; um upload só por si não altera o índice ativo de autoria.

## Sincronização diferida

`storage-repairs.json` fica no diretório do coordenador. Guarda o ID e contagens
de posições/cópias em falta; os digests e destinos concretos são derivados do
manifesto (`posição % 6`). Não duplica bytes dos ficheiros nem guarda chaves.
Há uma fila serial de escrita e até 10 000 IDs pendentes.

A manutenção verifica os nós, percorre publicações e IDs pendentes, reconstrói
as células e repõe as cópias em falta. Relê os resultados e só remove a reserva
quando todas as posições e os seis manifestos estão presentes. Falhas parciais
mantêm o trabalho pendente, com estado de manutenção degradado. Reiniciar o
ingestor recarrega a fila; não é necessário repetir upload, assinatura ou pagamento.

O endpoint privado `GET /api/storage/repairs` apresenta o modo e a fila. Os
controlos de Host, origem e Bearer do backend também protegem esta consulta.

## Ensaio realizado

1. Desligar B **antes** do primeiro upload, deixando os três nós de A disponíveis.
2. Carregar um ZIP novo com `index.html` e recurso binário; autorizar CREATE.
   Confirmar 15/30 posições por stripe, três manifestos, leitura do site e ZIP exato.
3. Carregar outro ZIP e autorizar UPDATE enquanto B continua desligado.
4. Reiniciar A; confirmar as duas reservas pendentes e a versão assinada.
5. Voltar a ligar B e esperar pela manutenção automática, sem chamar repair.
   Verificar todas as células e manifestos de ambos os ZIPs nos três nós de B.
6. Desligar A e confirmar que B serve sozinho o site atualizado e o ZIP original.

Testes negativos cobrem um só nó lógico disponível (cinco posições),
ACKs sem bytes válidos, menos de duas cópias de manifesto, segunda stripe com
apenas nove posições e falha ao guardar a reserva. Um teste de limiar confirma
sucesso com exatamente dez posições. Nenhum teste liga à blockchain.

## Limites

O limiar de reconstrução não é um quórum de consenso nem promete tolerância a
novas falhas: com exatamente dez posições não existe margem adicional. Cópias
em diretórios/processos do mesmo computador não representam hardware independente.
Até à reparação, perder os nós que receberam a escrita pode tornar o conteúdo
indisponível. O ensaio verifica reinícios de processos, não perda de energia ou
durabilidade física do disco. Operação entre máquinas e políticas de retenção
continuam pendentes antes de avaliar mainnet.
