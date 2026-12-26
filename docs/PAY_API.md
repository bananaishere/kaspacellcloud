# KaspaCell Pay API — checkout sessions

Checkout genérico para qualquer loja que queira receber KAS. A KaspaCell não
guarda fundos e não cobra comissão: o pagamento vai diretamente para a carteira
do comerciante. A KaspaCell cria a sessão, verifica a transação e liberta a
entrega.

Testnet-10. Mainnet desativada.

## Duas formas de usar

- **Loja online ou app:** integras a API uma vez. O servidor da loja cria uma
  sessão por cada encomenda, redireciona o comprador para o checkout e recebe um
  webhook quando o pagamento confirma. Não é preciso criar links à mão.
- **Venda pontual:** crias um link manual no painel `/merchant` para WhatsApp,
  email ou uma venda única. O link expira ao fim de 30 minutos.

O painel serve para configurar, testar e acompanhar. Numa loja com muitos
pedidos, o fluxo normal é automático pela API.

## Começar sem código

1. Abre `https://kaspacell.cloud/merchant`.
2. Liga a carteira de teste que vai receber os pagamentos.
3. Assina a mensagem de login. É grátis e não move fundos.
4. Cria um link de pagamento e copia o link ou o botão para a tua loja.

O painel mostra também a chave de API e o segredo do webhook. Estes valores dão
acesso ao comerciante e nunca devem ser colocados no HTML da loja.

## 1. Criar uma sessão pela API

O backend da loja chama a API com a chave de API do comerciante. A chave fica no
servidor da loja, nunca no browser do comprador.

```bash
curl -X POST https://kaspacell.cloud/api/pay/sessions \
  -H "Authorization: Bearer $KASPACELL_PAY_API_KEY" \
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

Campos:

| Campo | Obrigatório | Regra |
|---|---|---|
| `amountSompi` | sim* | Inteiro positivo em sompi. `1 tKAS = 100000000`. Obrigatório quando não há `items`; se houver `items`, é validado contra o total. |
| `items` | não | Até 20 linhas `{name, quantity, unitAmountSompi}`. O total é calculado pela API e devolvido em `amountSompi`. |
| `description` | sim | 1 a 200 caracteres. Aparece no checkout. |
| `reference` | não | Até 100 caracteres. Útil para ligar à encomenda da loja. |
| `delivery` | sim | `text`, `link` ou `redirect`, com `value` até 4096 caracteres. |
| `webhookUrl` | não | URL HTTPS que recebe o evento `payment.confirmed`. |
| `expiresIn` | não | Segundos, entre 60 e 3600. Por defeito 900. |

Resposta:

```json
{
  "id": "pay_...",
  "merchantAddress": "kaspatest:...",
  "merchantName": "A minha loja",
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
https://kaspacell.cloud/checkout/<id>
```

O pagamento tem de incluir o payload `cellcloud-pay:<id>`. O checkout e o
`pay.js` já fazem isso. Se a loja construir a transação manualmente, tem de
incluir este payload e pagar exatamente o montante à `merchantAddress`.

## Carrinho / múltiplos itens

Uma sessão pode ter várias linhas com quantidade e preço unitário. O total é
calculado pela API; `amountSompi` é opcional quando `items` é enviado.

```json
{
  "merchantAddress": "kaspatest:...",
  "reference": "ORDER-1042",
  "description": "Carrinho Banana Arcade",
  "items": [
    { "name": "Neon Racer", "quantity": 1, "unitAmountSompi": "100000000" },
    { "name": "Supporter Pass", "quantity": 2, "unitAmountSompi": "50000000" }
  ],
  "delivery": { "type": "redirect", "value": "https://loja.example/obrigado" },
  "webhookUrl": "https://loja.example/webhooks/kaspacell",
  "expiresIn": 900
}
```

A resposta inclui `items` com `unitAmountTkas` e `amountTkas` por linha. O
checkout mostra as linhas e o total. `quantity` tem de ser um inteiro entre 1 e
999; `name` até 120 caracteres; até 20 linhas por sessão. Se `amountSompi` for
enviado com `items`, tem de ser igual ao total ou a API devolve
`AMOUNT_ITEMS_MISMATCH`.

## 2. Entrega

- `redirect` — redireciona para a página de obrigado da loja.
- `link` — redireciona para um link externo.
- `text` — devolve texto simples.

A entrega só é servida depois de `confirmed`:

```text
GET /api/pay/delivery/<id>
```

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

Consultar uma sessão:

```text
GET /api/pay/sessions/<id>
```

Esta rota é pública e devolve apenas os dados do checkout. Não devolve a entrega
antes da confirmação.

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

Cada comerciante tem um segredo próprio, derivado no Worker e mostrado no painel
`/merchant`. Verificação do lado da loja:

```js
import {createHmac, timingSafeEqual} from 'node:crypto';

const expected = 'sha256=' + createHmac('sha256', process.env.KASPACELL_PAY_WEBHOOK_SECRET)
  .update(rawBody)
  .digest('hex');
const received = Buffer.from(request.headers['x-kaspacell-signature'] || '');
const valid = received.length === Buffer.byteLength(expected)
  && timingSafeEqual(Buffer.from(expected), received);
```

Compara sempre o corpo em bruto, antes de fazer `JSON.parse`.

## 5. Botão para o site

A loja cria a sessão no backend e coloca o ID no botão:

```html
<script src="https://kaspacell.cloud/pay.js" defer></script>
<button type="button" data-kaspacell-pay="pay_...">
  Pagar com Kaspa
</button>
```

O script abre o checkout num popup. Também se pode usar um link direto:

```html
<a href="https://kaspacell.cloud/checkout/pay_...">Pagar com Kaspa</a>
```

O SDK não cria sessões, não guarda chaves e não assina transações. Só abre a
página de checkout.

Quando o pagamento fica `confirmed`, o checkout avisa a página que o abriu. A
loja pode ouvir o evento ou definir um callback:

```js
window.KaspaCellPay.onConfirmed = ({sessionId, session}) => {
  console.log('Pago:', sessionId, session.txid);
};

document.addEventListener('kaspacell-pay:confirmed', event => {
  console.log('Pago:', event.detail.sessionId);
});
```

O evento serve para atualizar a interface. O webhook continua a ser a forma
fiável de confirmar no servidor. Uma página que só use o evento no browser não
deve libertar bens sem uma verificação própria.

## 6. Segurança

- A chave de API e o segredo do webhook ficam apenas no backend da loja.
- O endereço que recebe vem da carteira que iniciou sessão no painel.
- O valor e a referência ficam presos na sessão.
- O TxID não pode ser reutilizado noutra sessão.
- A entrega só é libertada depois de `confirmed`.
- O webhook é assinado com HMAC-SHA256 e um segredo por comerciante.
- Não expor a chave de API no browser, no HTML ou em logs.

## 7. Limites atuais

- Testnet-10 apenas.
- Watcher hosted usa a API pública `api-tn10.kaspa.org`.
- A chave de API é criada no painel e pode ser rodada; ainda não há equipas,
  permissões por função ou faturação.
- Sem refunds, faturas ou IVA automáticos.
- Sem mainnet.
