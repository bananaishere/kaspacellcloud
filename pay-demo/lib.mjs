import {randomBytes} from 'node:crypto';

export const PAYLOAD_PREFIX = 'cellcloud-pay:';
export const ORDER_TTL_MS = 20 * 60 * 1000;

export function newOrderId() {
  return 'pay_' + randomBytes(12).toString('hex');
}

export function orderPayload(orderId) {
  return PAYLOAD_PREFIX + orderId;
}

export function isTxid(value) {
  return typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
}

export function hexPayload(text) {
  return Buffer.from(String(text), 'utf8').toString('hex');
}

export function tkas(sompi) {
  const value = BigInt(sompi);
  const whole = value / 100000000n;
  const fraction = (value % 100000000n).toString().padStart(8, '0').replace(/0+$/, '');
  return whole + (fraction ? '.' + fraction : '') + ' tKAS';
}

export function verifyTransaction({transaction, order, currentBlueScore, requiredConfirmations = 1, confirmations}) {
  if (!transaction || transaction.transaction_id !== order.txid) {
    return {state: 'submitted', reason: 'TX_NOT_FOUND', confirmations: 0};
  }
  if (transaction.is_accepted !== true) {
    return {state: 'submitted', reason: 'NOT_ACCEPTED', confirmations: 0};
  }
  const payload = Buffer.from(String(transaction.payload || ''), 'hex').toString('utf8');
  if (payload !== order.payload) {
    return {state: 'invalid', reason: 'PAYLOAD_MISMATCH', confirmations: 0};
  }
  const amount = BigInt(order.amountSompi);
  const output = (Array.isArray(transaction.outputs) ? transaction.outputs : []).find(item =>
    item?.script_public_key_address === order.merchantAddress && BigInt(String(item.amount)) >= amount
  );
  if (!output) {
    return {state: 'invalid', reason: 'OUTPUT_MISMATCH', confirmations: 0};
  }
  const accepting = transaction.accepting_block_blue_score;
  const depth = Number.isSafeInteger(confirmations)
    ? Math.max(0, confirmations)
    : accepting === null || accepting === undefined
      ? 0
      : Math.max(0, Number(BigInt(currentBlueScore) - BigInt(accepting)));
  return {
    state: depth >= requiredConfirmations ? 'confirmed' : 'accepted',
    confirmations: depth,
    paidSompi: String(output.amount),
  };
}

export function publicOrder(order) {
  return {
    id: order.id,
    storeSlug: order.storeSlug || null,
    storeName: order.storeName || null,
    productId: order.productId,
    productName: order.productName,
    amountSompi: order.amountSompi,
    merchantAddress: order.merchantAddress,
    payload: order.payload,
    status: order.status,
    txid: order.txid,
    confirmations: order.confirmations || 0,
    paidSompi: order.paidSompi || null,
    reason: order.reason || null,
    watcher: order.watcher || null,
    createdAt: order.createdAt,
    expiresAt: order.expiresAt,
    confirmedAt: order.confirmedAt || null,
    deliveryUrl: order.status === 'confirmed' ? `/delivery/${order.id}` : null,
  };
}
