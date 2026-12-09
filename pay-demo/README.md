# KaspaCell Pay — demo local

Protótipo local de checkout **não-custodial** em Testnet-10. Não está na
sidebar, não faz parte do build público e não usa KAS real.

O comprador paga diretamente para a carteira do comerciante. O servidor local
só cria a encomenda, guarda o `orderId` e verifica a transação na cadeia. Nunca
recebe, guarda ou reencaminha fundos.

## Correr

```powershell
cd kaspa-cellcloud-preview
pnpm pay-demo
```

Abrir:

```text
http://127.0.0.1:5196
```

O comando compila a UI (`pay-demo/public/main.js`) e arranca o servidor local.
O servidor liga-se apenas a `127.0.0.1` por defeito.

### Configuração do comerciante

Editar `pay-demo/merchant.json`:

- `merchantAddress`: endereço `kaspatest:` que vai receber o pagamento.
  **Substituir o endereço de demonstração pelo endereço da carteira do comerciante.**
- `priceSompi`: preço em sompi. `100000000` = 1 tKAS.
- `productName` / `description`: produto digital.
- `deliveryFile`: ficheiro entregue depois da confirmação.
- `requiredConfirmations`: profundidade mínima. Para a demo, `1`.

Também é possível usar variáveis de ambiente:

```powershell
$env:PAY_MERCHANT_ADDRESS='kaspatest:...'
$env:PAY_PORT='5196'
$env:PAY_REQUIRED_CONFIRMATIONS='1'
$env:PAY_RPC_URL='wss://rpc.kaspacell.cloud/kaspa/testnet-10/wrpc/borsh'
pnpm pay-demo
```

## Loja hospedada (MVP local)

A app tem duas páginas Pay:

```text
http://127.0.0.1:5188/pay          → configurar loja e ver encomendas
http://127.0.0.1:5188/pay/<loja>   → loja pública e checkout
```

A loja demo inicial é:

```text
http://127.0.0.1:5188/pay/loja-demo
```

Em `/pay`, o comerciante cria uma loja com nome, endereço, carteira que recebe,
produto, preço e entrega. A loja fica guardada em
`.local/pay-demo/stores.json` e aparece na lista com o link público.

O link público mostra o produto e o checkout. O comprador paga diretamente à
carteira daquela loja.

Este MVP local ainda não tem autenticação de comerciante. Não o expor na
Internet sem login por assinatura de carteira e isolamento por conta.

## Fluxo

1. O comerciante abre a página e vê o produto e o endereço de recebimento.
2. O comprador liga KasWare, Kastle ou Kaspire em Testnet-10.
3. **Criar encomenda** gera um `orderId` e um payload determinístico:
   `cellcloud-pay:<orderId>`.
4. **Pagar com a carteira**:
   - KasWare e Kastle chamam `sendKaspa` diretamente para o comerciante com o
     payload.
   - Kaspire assina um PSKT revisto com o payload; a demo valida a assinatura e
     transmite a transação pelo RPC. A Kaspire nunca transmite PSKT genérico.
   A carteira mostra sempre a confirmação.
5. A app entrega o TxID ao servidor local.
6. O watcher usa o RPC Kaspa (`getVirtualChainFromBlockV2`, `Full`) e verifica:
   - transação aceite e bloco aceitante;
   - payload exato da encomenda;
   - output para o endereço do comerciante com montante igual ou superior;
   - profundidade na cadeia;
   - reorg, se o bloco aceitante for removido.
   Se o RPC falhar, usa a API pública `api-tn10.kaspa.org` como fallback.
7. Só depois de `confirmed` é que `/delivery/<orderId>` entrega o ficheiro.

O comprador também pode pagar numa carteira móvel e colar o TxID em
**Já paguei noutra carteira**. O watcher verifica da mesma forma.

## Painel do comerciante

Abrir:

```text
http://127.0.0.1:5196/merchant.html
```

Mostra todas as encomendas, estados, confirmações, TxID, motivo de invalidação
e links de entrega. Atualiza a cada 5 segundos. Não precisa de carteira.

## Estados

| Estado | Significado |
|---|---|
| `pending` | Encomenda criada, sem TxID. |
| `submitted` | TxID recebido; ainda não aceite ou ainda não encontrado. |
| `accepted` | Aceite na cadeia; a aguardar confirmações. |
| `confirmed` | Pagamento confirmado; entrega disponível. |
| `invalid` | Payload, destino ou montante não corresponde. |
| `expired` | Encomenda expirou sem pagamento. |
| `reorged` | Uma confirmação anterior deixou de ser observada. |

## O que esta demo prova

- Checkout com valor, destino e `orderId` visíveis.
- Pagamento direto comprador → comerciante.
- Payload on-chain para reconciliar a encomenda.
- Verificação independente do resultado da carteira.
- Entrega de produto digital apenas após confirmação.
- Idempotência: um TxID não pode ser usado em duas encomendas.

## O que ainda não faz

- O caminho Kaspire está implementado (PSKT assinado + broadcast), mas ainda
  não foi testado com uma carteira Kaspire real e fundos de teste.
- Não tem refunds, faturas, IVA, multilíngua, base de dados, autenticação de
  comerciante nem painel de encomendas público.
- Usa o relay RPC `rpc.kaspacell.cloud` por defeito, com a API pública como
  fallback. Para produção, cada operador deve usar o seu próprio RPC/indexer.
- Não tem custódia, escrow, subscrições nem mainnet.
- O `merchant.json` de demonstração usa o endereço da tesouraria do piloto.
  Substituir antes de testar com um comerciante real.

## Teste de 10 transações

Para cada transação, registar:

1. valor pago;
2. TxID;
3. tempo até `submitted`;
4. tempo até `accepted`;
5. tempo até `confirmed`;
6. confirmações observadas;
7. se a entrega foi libertada exatamente uma vez;
8. se o payload foi reconhecido;
9. se o comerciante consegue reconciliar pelo endereço + payload;
10. comportamento com TxID errado, valor errado e transação repetida.

Critério de sucesso do protótipo: 10/10 pagamentos reconciliados, nenhuma
entrega duplicada, nenhuma entrega antes da confirmação, e o comerciante
consegue identificar a encomenda pelo payload.

## Segurança

- Não colar seeds ou chaves privadas nesta página.
- A carteira assina e envia; a app não guarda chaves.
- O servidor local não expõe `merchant.json` nem o histórico privado.
- O watcher valida payload e output; não confia apenas no TxID devolvido pela
  carteira.
- Mainnet permanece desativada.
