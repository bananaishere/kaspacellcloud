# KaspaCell Pay API — checkout sessions

Checkout genérico para lojas que querem receber KAS. A KaspaCell não guarda
fundos: o pagamento vai diretamente para a carteira do comerciante.

Testnet-10. Mainnet desativada.

## 1. Criar uma sessão

O backend da loja chama a API com a chave de comerciante. A chave nunca vai para
o browser.

```bash
curl -X POST https://kaspacell.cloud/api/pay/sessions \
  -H "Authorization: Bearer $PAY_MERCHANT_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "amountSompi": "100000000",
    "reference": "ORDER-1042",
    "description": "Template 12",
    "delivery": {
      "type": "redirect",
      "value": "https://loja.example/obrigado"
    },
    "webhookUrl": "https://loja.example/webhooks/kaspacell",
    "expiresIn": 900
  }'
```

Resposta:

```json
{
  "id": "pay_...",
  "merchantAddress": "kaspatest:...",
  "amountSompi": "100000000",
  "amountTkas": "1 tKAS",
  "reference": "ORDER-1042",
  "description": "Template 12",
  "status": "pending",
  "deliveryUrl": null,
  "expiresAt": 1796845586792
}
```

O browser do comprador abre:

```text
https://kaspacell.cloud/pay/checkout/<id>
```

## 2. Entrega

- `redirect` — redireciona para a página de obrigado da loja.
- `link` — redireciona para um link externo.
- `text` — devolve texto simples.

A entrega só é servida depois de `confirmed`.

## 3. Estados

| Estado | Significado |
|---|---|
| `pending` | Sessão criada, sem TxID. |
| `submitted` | TxID recebido; ainda não aceite. |
| `accepted` | Aceite na cadeia; a aguardar confirmações. |
| `confirmed` | Pago; entrega disponível. |
| `invalid` | Payload, destino ou montante errado. |
| `expired` | Sessão expirou. |
| `reorged` | O bloco aceitante foi removido. |

A loja pode consultar:

```text
GET /api/pay/sessions/<id>
```

## 4. Webhook

Se `webhookUrl` for indicado, a KaspaCell envia um POST quando a sessão passa a
`confirmed`.

Cabeçalhos:

```text
Content-Type: application/json
X-KaspaCell-Signature: sha256=<hex>
```

Corpo:

```json
{
  "event": "payment.confirmed",
  "session": {
    "id": "pay_...",
    "amountSompi": "100000000",
    "amountTkas": "1 tKAS",
    "reference": "ORDER-1042",
    "txid": "...",
    "confirmations": 1,
    "status": "confirmed"
  }
}
```

Verificação do lado da loja:

```js
import {createHmac, timingSafeEqual} from 'node:crypto';

const expected = 'sha256=' + createHmac('sha256', process.env.KASPACELL_WEBHOOK_SECRET)
  .update(rawBody)
  .digest('hex');
const received = Buffer.from(request.headers['x-kaspacell-signature'] || '');
const valid = received.length === Buffer.byteLength(expected)
  && timingSafeEqual(Buffer.from(expected), received);
```

O segredo do webhook é configurado no Worker como `PAY_WEBHOOK_SECRET`.

## 5. Botão para o site

A loja cria a sessão no backend e coloca o ID no botão:

```html
<script src="https://kaspacell.cloud/pay.js" defer></script>
<button type="button" data-kaspacell-pay="pay_...">
  Pagar com Kaspa
</button>
```

O script abre o checkout. Também se pode usar um link direto:

```html
<a href="https://kaspacell.cloud/pay/checkout/pay_...">Pagar com Kaspa</a>
```

O SDK não cria sessões, não guarda chaves e não assina transações. Só abre a
página de checkout.

## 6. Segurança

- A chave de API do comerciante fica apenas no backend da loja.
- O endereço que recebe vem da configuração do Worker.
- O valor e a referência ficam presos na sessão.
- O TxID não pode ser reutilizado noutra sessão.
- A entrega só é libertada depois de `confirmed`.
- O webhook é assinado com HMAC-SHA256.
- Não expor a chave de API no browser, no HTML ou em logs.

## 7. Limites atuais

- Testnet-10 apenas.
- Watcher hosted usa a API pública `api-tn10.kaspa.org`.
- Chave de comerciante é uma chave de piloto; self-service por assinatura de
  carteira ainda não está implementado.
- Sem refunds, faturas ou IVA automáticos.
- Sem mainnet.
