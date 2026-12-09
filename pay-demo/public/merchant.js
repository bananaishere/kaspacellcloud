const $ = id => document.getElementById(id);
const labels = {
  pending: 'À espera de pagamento',
  submitted: 'Transação enviada',
  accepted: 'Aceite na cadeia',
  confirmed: 'Confirmado',
  invalid: 'Inválido',
  expired: 'Expirada',
  reorged: 'Reorg',
};
const reasons = {
  PAYLOAD_MISMATCH: 'Payload errado',
  OUTPUT_MISMATCH: 'Destino/montante errado',
  TX_NOT_FOUND: 'Tx não encontrada',
  NOT_ACCEPTED: 'Ainda não aceite',
  WATCHER_UNAVAILABLE: 'Watcher indisponível',
};

function sompiText(value) {
  const n = BigInt(String(value));
  const whole = n / 100000000n;
  const fraction = (n % 100000000n).toString().padStart(8, '0').replace(/0+$/, '');
  return whole + (fraction ? '.' + fraction : '') + ' tKAS';
}

function short(value, head = 12, tail = 8) {
  const text = String(value || '');
  return text.length > head + tail + 1 ? text.slice(0, head) + '…' + text.slice(-tail) : text;
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function render(orders) {
  const list = $('orders');
  list.replaceChildren();
  $('empty').hidden = orders.length > 0;
  $('metric-total').textContent = String(orders.length);
  $('metric-confirmed').textContent = String(orders.filter(order => order.status === 'confirmed').length);
  $('metric-pending').textContent = String(orders.filter(order => ['pending', 'submitted', 'accepted'].includes(order.status)).length);
  $('metric-invalid').textContent = String(orders.filter(order => ['invalid', 'reorged'].includes(order.status)).length);
  $('count').textContent = orders.length + (orders.length === 1 ? ' encomenda' : ' encomendas');
  $('refreshed').textContent = 'Atualizado ' + new Date().toLocaleTimeString();
  for (const order of orders) {
    const article = el('article', 'order-row');
    const head = el('div', 'order-row-head');
    head.append(el('strong', '', order.id));
    const badge = el('span', 'status-pill', labels[order.status] || order.status);
    badge.dataset.status = order.status;
    head.append(badge);
    article.append(head);

    const facts = el('dl', 'facts compact');
    const add = (term, value, title) => {
      const row = el('div');
      row.append(el('dt', '', term));
      const dd = el('dd', '', value || '—');
      if (title) dd.title = title;
      row.append(dd);
      facts.append(row);
    };
    add('Montante', sompiText(order.amountSompi));
    add('Pago', order.paidSompi ? sompiText(order.paidSompi) : null);
    add('Confirmações', String(order.confirmations || 0));
    add('Criada', new Date(order.createdAt).toLocaleString());
    add('TxID', order.txid ? short(order.txid, 16, 10) : null, order.txid || '');
    add('Payload', short(order.payload, 22, 8), order.payload);
    add('Watcher', order.watcher ? order.watcher.toUpperCase() : null);
    if (order.reason) add('Motivo', reasons[order.reason] || order.reason);
    article.append(facts);

    const actions = el('div', 'order-row-actions');
    if (order.deliveryUrl) {
      const link = el('a', 'text-link', 'Abrir entrega →');
      link.href = order.deliveryUrl;
      actions.append(link);
    } else {
      actions.append(el('span', 'muted', order.status === 'confirmed' ? 'Entrega disponível' : 'Entrega bloqueada até confirmação'));
    }
    article.append(actions);
    list.append(article);
  }
}

async function refresh() {
  try {
    const response = await fetch('/api/orders', {cache: 'no-store'});
    const value = await response.json();
    if (!response.ok) throw Error(value.error || 'REQUEST_FAILED');
    render(value.orders || []);
    $('message').textContent = '';
  } catch (error) {
    $('message').textContent = 'Não foi possível atualizar: ' + error.message;
  }
}

$('refresh').addEventListener('click', refresh);
refresh();
setInterval(refresh, 5000);
