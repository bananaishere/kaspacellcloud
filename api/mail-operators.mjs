import { createHash, createPublicKey, randomUUID, verify } from 'node:crypto';

const previousOrigin = 'https://kasmail-cellcloud-nodes-bananalab360.vercel.app';
const currentOrigin = 'https://kasmail.ramalholab.workers.dev';

// Reviewed public operator profiles from issues #2, #4, #6 and #13 in kaspa-cellcloud-node.
const operators = [
  { name: 'Banana', host: 'cellcloud-banana.duckdns.org', origin: currentOrigin, publicKey: 'MCowBQYDK2VwAyEAz9HFN5elc0tehd1JN/sNxewxIuJB/F8rIfzEd99IhF4=' },
  { name: 'Kakaroto', host: 'kaspanode.duckdns.org', publicKey: 'MCowBQYDK2VwAyEA7GLdQWdC6EM2Jx9F/j5+eHU+ocgNo2Y/U8z2NjE6GY0=' },
  { name: 'Blockzero', host: 'node.kaspacamp.org', publicKey: 'MCowBQYDK2VwAyEA5aLjvcrg0OBZY8GmKT7Lpqb5r60gWjIBjFYCyDED2XM=' },
  { name: 'Banana', host: 'cellcloud-banana.duckdns.org', publicKey: 'MCowBQYDK2VwAyEAwy3u0Yb99/OyklD/vFV1CktLkvmB47hQcWMQKO/6ksI=' },
];

async function checkOperator({ name, host, origin = previousOrigin, publicKey }) {
  const nonce = randomUUID();
  const url = new URL('https://' + host + '/kasmail/v1/hello');
  url.searchParams.set('nonce', nonce);
  const response = await fetch(url, {
    headers: { Origin: origin },
    redirect: 'error',
    signal: AbortSignal.timeout(4500),
  });
  if (!response.ok || response.headers.get('Access-Control-Allow-Origin') !== origin || !response.body) {
    await response.body?.cancel();
    return null;
  }
  const reader = response.body.getReader();
  const parts = [];
  let size = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > 8192) {
      await reader.cancel();
      return null;
    }
    parts.push(value);
  }
  const { data, signature } = JSON.parse(Buffer.concat(parts).toString('utf8'));
  const nodeId = createHash('sha256').update('Kasmail node identity\n' + publicKey).digest('hex');
  if (data?.nodeId !== nodeId || data.protocol !== 'kasmail-node-v1' || data.kind !== 'public-mail' ||
      data.network !== 'testnet-10' || data.origin !== origin || data.nonce !== nonce ||
      !Number.isSafeInteger(data.issuedAt) || Math.abs(Date.now() - data.issuedAt) > 60000 ||
      typeof signature !== 'string' || !/^[A-Za-z0-9+/]{86}==$/.test(signature)) return null;
  const keys = Object.keys(data).sort();
  if (keys.join(',') !== 'issuedAt,kind,network,nodeId,nonce,origin,protocol') return null;
  const signedData = JSON.stringify(Object.fromEntries(keys.map(key => [key, data[key]])));
  const key = createPublicKey({ key: Buffer.from(publicKey, 'base64'), format: 'der', type: 'spki' });
  return verify(null, Buffer.from(signedData), key, Buffer.from(signature, 'base64')) ? { name, host } : null;
}

export default async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    res.statusCode = 405;
    return res.end('{}');
  }
  const checked = await Promise.allSettled(operators.map(checkOperator));
  const operatorsOnline = new Map();
  for (const result of checked) {
    if (result.status === 'fulfilled' && result.value && !operatorsOnline.has(result.value.host)) {
      operatorsOnline.set(result.value.host, result.value.name);
    }
  }
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Vercel-CDN-Cache-Control', 'public, s-maxage=25');
  return res.end(JSON.stringify({
    network: 'testnet-10',
    verified: [...operatorsOnline.values()],
    verifiedHosts: [...operatorsOnline.keys()],
  }));
}
