# Recuperação de recibos

O recibo persistente identifica a tentativa pelo `transactionId` (tx_hash),
`manifestId` (manifest_hash), carteira e inputs reservados. A confirmação atual
é uma observação da rede, separada desse registo. Reiniciar, perder a ligação ou
reabrir a página nunca cria um novo pagamento.

## Funcionamento

- A reserva é guardada antes de transmitir. Um resultado incerto continua reservado.
- Com RPC configurado, o backend retoma consultas dos recibos existentes sem
  precisar do navegador aberto, de drafts ou da carteira ligada.
- Uma confirmação exige a prova de aceitação e profundidade do adapter RPC.
  Após reinício ou 30 segundos sem verificação válida, aparece como por rever.
- `lastConfirmed` conserva a última confirmação observada, incluindo bloco,
  data e profundidade. Não constitui confirmação atual durante uma falha.
- Falhas usam espera crescente de 5 segundos até 5 minutos, persistida no disco.
  O botão **Voltar a verificar na rede** força apenas uma consulta de leitura.
- A janela antiga de 15 minutos deixa de interromper o acompanhamento. Recibos
  antigos são migrados automaticamente, sem apagar reservas ou mudar hashes.
- As últimas 64 transições de estado ficam guardadas, com sequência monotónica
  e contador de transições anteriores. Não é um arquivo ilimitado de auditoria.
- Uma falha ao guardar a confirmação não a publica em memória como concluída.
  Escrita atómica e fila serial aplicam-se a um escritor por diretório.

Não há reenvio automático, libertação automática dos inputs nem pedido de nova
assinatura neste percurso. Reorganizações retiram a confirmação atual quando
a rede deixa de observar a aceitação anterior.

## Limites

O adapter consulta a cadeia desde o ponto guardado, com limite de 20 000 blocos.
Um nó podado, indisponível ou incapaz de devolver esse percurso pode impedir a
verificação de um recibo antigo. Nesse caso conserva-se o histórico e mostra-se
indisponibilidade; não se inventa uma confirmação. Uma fonte histórica adequada,
verificação independente e acompanhamento em escala continuam pendentes.
O ficheiro suporta até 1000 recibos; a interface apresenta os últimos 100.

## Testes

`node --test test/submissions.test.mjs test/receipt-process-recovery.test.mjs`

Inclui falha após submit, disco indisponível, concorrência, migração, backoff,
reorganizações, histórico limitado e terminação forçada de um processo com
restauro do mesmo ficheiro após uma indisponibilidade simulada de sete dias.
O teste de processo proíbe chamadas a preparar, assinar ou enviar pagamentos.
