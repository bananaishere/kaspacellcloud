// Shared pricing + subscription rules (browser, local server, Cloudflare Worker, tests).
// Testnet-10 only: values are tKAS with no real monetary value.
export const NETWORK = 'testnet-10';
export const CURRENCY = 'tKAS';
export const SOMPI_PER_KAS = 100000000n;
export const PER_PUBLICATION_SOMPI = 70000000n; // 0.70 KAS, charged once on the first transaction of a publication
export const MONTHLY_SOMPI = 1990000000n; // 19.90 KAS launch promo, prepaid 30 days
export const MONTHLY_DAYS = 30;
export const MONTHLY_PROMO = true;
export const TREASURY_ADDRESS = 'kaspatest:qrjaeuueqrv4tle97pt2l0f3lpvz0sk6hx00h505g2xhdjr9l7e67y9a2qc30';

export const OWNER_RE = /^kaspatest:[qpzry9x8gf2tvdw0s3jn54khce6mua7l]{40,80}$/;
const encoder = new TextEncoder();
const decoder = new TextDecoder();

export function sompiToKas(value) {
  const sompi = BigInt(value || 0);
  const whole = sompi / SOMPI_PER_KAS;
  const fraction = (sompi % SOMPI_PER_KAS).toString().padStart(8, '0').replace(/0+$/, '');
  return fraction ? `${whole}.${fraction}` : `${whole}`;
}

export function formatKasFixed(sompi, decimals = 2) {
  const text = sompiToKas(sompi);
  const [whole, fraction = ''] = text.split('.');
  const needed = Math.max(0, Number(decimals) || 0);
  return needed ? `${whole}.${(fraction + '0'.repeat(needed)).slice(0, needed)}` : whole;
}

export function pricingConfig() {
  return {
    network: NETWORK,
    currency: CURRENCY,
    perPublicationSompi: PER_PUBLICATION_SOMPI.toString(),
    monthlySompi: MONTHLY_SOMPI.toString(),
    monthlyDays: MONTHLY_DAYS,
    monthlyPromo: MONTHLY_PROMO,
    treasury: TREASURY_ADDRESS,
  };
}

// Payment payload for the monthly plan: "KCP1|monthly|<owner>|<days>|<priceSompi>|<nonce>".
// It is not a KCL1 cell; it binds a treasury payment to the wallet that bought the plan.
export function encodeSubscriptionPayload({owner, days = MONTHLY_DAYS, priceSompi = MONTHLY_SOMPI.toString(), nonce = ''} = {}) {
  if (!OWNER_RE.test(String(owner || ''))) throw new Error('INVALID_OWNER');
  const cleanNonce = String(nonce || '').toLowerCase().replace(/[^a-f0-9]/g, '').slice(0, 32) || 'kaspacell';
  return encoder.encode(`KCP1|monthly|${owner}|${Number(days)}|${String(priceSompi)}|${cleanNonce}`);
}

export function parseSubscriptionPayload(bytes) {
  try {
    const text = bytes instanceof Uint8Array ? decoder.decode(bytes) : String(bytes || '');
    const match = /^KCP1\|monthly\|(kaspatest:[qpzry9x8gf2tvdw0s3jn54khce6mua7l]{40,80})\|(\d{1,3})\|(\d+)\|([a-z0-9]{1,32})$/.exec(text);
    if (!match) return null;
    return {kind: 'monthly', owner: match[1], days: Number(match[2]), priceSompi: match[3], nonce: match[4]};
  } catch {
    return null;
  }
}

export function hexToBytes(value) {
  const text = String(value ?? '').replace(/^0x/i, '');
  if (text.length % 2 || !/^[a-f0-9]*$/i.test(text)) return null;
  const bytes = new Uint8Array(text.length / 2);
  for (let i = 0; i < bytes.length; i++) bytes[i] = parseInt(text.slice(i * 2, i * 2 + 2), 16);
  return bytes;
}

export function isSubscriptionActive(subscription, now = Date.now()) {
  if (!subscription || typeof subscription !== 'object') return false;
  return Number(subscription.expiresAt || 0) > now && subscription.active !== false;
}

export function subscriptionState(owner, subscription, now = Date.now()) {
  const expiresAt = Number(subscription?.expiresAt || 0);
  const active = expiresAt > now;
  return {
    owner,
    active,
    expiresAt,
    plan: active ? 'monthly' : null,
    lastTxid: subscription?.lastTxid || null,
    ...pricingConfig(),
  };
}
