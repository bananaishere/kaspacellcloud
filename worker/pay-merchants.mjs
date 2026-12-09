import {schnorr} from '@noble/curves/secp256k1.js';
import {blake2b} from '@noble/hashes/blake2.js';
import {hexToBytes} from '@noble/hashes/utils.js';

const encoder = new TextEncoder();
const TESTNET_ADDRESS = /^kaspatest:[a-z0-9]{40,}$/i;
const PUBLIC_KEY = /^[a-f0-9]{64}$/;
const SIGNATURE = /^[a-f0-9]{128}$/;

export const MERCHANT_CHALLENGE_TTL_MS = 10 * 60 * 1000;
export const MERCHANT_SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
export const MERCHANT_NAME_MAX = 80;

function utf8(value) {
  return encoder.encode(String(value));
}

function hex(bytes) {
  return [...bytes].map(byte => byte.toString(16).padStart(2, '0')).join('');
}

export function randomHex(bytes = 32) {
  return hex(crypto.getRandomValues(new Uint8Array(bytes)));
}

export async function secretHash(value) {
  const digest = await crypto.subtle.digest('SHA-256', utf8(value));
  return hex(new Uint8Array(digest));
}

// Each merchant gets a stable webhook secret derived from the Worker secret.
// It is never stored in D1: the same merchant id always derives the same value.
export async function derivedWebhookSecret(master, merchantId) {
  const key = await crypto.subtle.importKey('raw', utf8(master), {name: 'HMAC', hash: 'SHA-256'}, false, ['sign']);
  const signature = await crypto.subtle.sign('HMAC', key, utf8('kaspacell-pay-webhook:' + merchantId));
  return hex(new Uint8Array(signature));
}

// Kaspa addresses commit to an x-only Schnorr public key. This is the same
// account-script check used by the rest of CellCloud, kept small so the Worker
// does not need to bundle the upload and payment modules.
export function accountScript(address) {
  if (typeof address !== 'string' || address !== address.toLowerCase()) return null;
  const [prefix, encoded, ...extra] = address.split(':');
  if (!['kaspatest', 'kaspa'].includes(prefix) || extra.length || encoded?.length !== 61) return null;
  const alphabet = 'qpzry9x8gf2tvdw0s3jn54khce6mua7l';
  const words = [...encoded].map(character => alphabet.indexOf(character));
  if (words.some(value => value < 0)) return null;
  let crc = 1n;
  const generators = [0x98f2bc8e61n, 0x79b76d99e2n, 0xf33e5fb3c4n, 0xae2eabe2a8n, 0x1e4f43e470n];
  for (const value of [...prefix].map(character => character.charCodeAt(0) & 31).concat(0, words)) {
    const top = crc >> 35n;
    crc = ((crc & 0x07ffffffffn) << 5n) ^ BigInt(value);
    for (let index = 0; index < 5; index++) if ((top >> BigInt(index)) & 1n) crc ^= generators[index];
  }
  if ((crc ^ 1n) !== 0n) return null;
  const bytes = [];
  let accumulator = 0;
  let bits = 0;
  for (const word of words.slice(0, -8)) {
    accumulator = ((accumulator << 5) | word) & 65535;
    bits += 5;
    while (bits >= 8) {
      bits -= 8;
      bytes.push((accumulator >> bits) & 255);
    }
  }
  if (bits >= 5 || ((accumulator << (8 - bits)) & 255) !== 0 || bytes.length !== 33 || bytes[0] !== 0) return null;
  return '000020' + bytes.slice(1).map(byte => byte.toString(16).padStart(2, '0')).join('') + 'ac';
}

export function merchantAddressPublicKey(address, publicKey) {
  if (!TESTNET_ADDRESS.test(address || '') || !PUBLIC_KEY.test(publicKey || '')) return false;
  return accountScript(address) === '000020' + publicKey + 'ac';
}

export function merchantLoginMessage({origin, address, publicKey, nonce, issuedAt, expiresAt}) {
  return [
    'KaspaCell Pay merchant login',
    'origin: ' + origin,
    'address: ' + address,
    'publicKey: ' + publicKey,
    'nonce: ' + nonce,
    'issuedAt: ' + issuedAt,
    'expiresAt: ' + expiresAt,
  ].join('\n');
}

export function verifyMerchantSignature({message, signature, publicKey}) {
  if (typeof message !== 'string' || !message || message.length > 2048) return false;
  if (!SIGNATURE.test(signature || '') || !PUBLIC_KEY.test(publicKey || '')) return false;
  try {
    const digest = blake2b(utf8(message), {dkLen: 32, key: utf8('PersonalMessageSigningHash')});
    return schnorr.verify(hexToBytes(signature), digest, hexToBytes(publicKey));
  } catch {
    return false;
  }
}

export function merchantName(value, fallback = '') {
  const name = String(value ?? '').trim().replace(/\s+/g, ' ');
  if (!name) return fallback || 'Comerciante';
  if (name.length > MERCHANT_NAME_MAX) throw Error('INVALID_MERCHANT_NAME');
  return name;
}

export function publicMerchant(row) {
  return {
    id: row.id,
    address: row.address,
    name: row.name,
    apiKeyHint: row.api_key_hint || null,
    createdAt: row.created_at,
    lastSeenAt: row.last_seen_at,
  };
}
