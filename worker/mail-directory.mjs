export const MAIL_ORIGIN = 'https://kasmail.ramalholab.workers.dev';
export const MAIL_REGISTRATIONS_URL = 'https://api.github.com/repos/bananaishere/Kaspa-CellCloud-Storage-Node/issues?state=open&per_page=100&sort=updated&direction=desc';
export const MAIL_DIRECTORY_API = 'https://api.github.com/repos/bananaishere/Kaspa-CellCloud-Storage-Node/contents/mail-directory.json?ref=mail-directory';
export const MAIL_DIRECTORY_GITHUB = 'https://github.com/bananaishere/Kaspa-CellCloud-Storage-Node/raw/refs/heads/mail-directory/mail-directory.json';
export const MAIL_DIRECTORY_STATICALLY = 'https://cdn.statically.io/gh/bananaishere/Kaspa-CellCloud-Storage-Node/mail-directory/mail-directory.json';
export const MAIL_DIRECTORY_RAW = 'https://raw.githubusercontent.com/bananaishere/Kaspa-CellCloud-Storage-Node/mail-directory/mail-directory.json';
export const MAIL_DIRECTORY_JSDELIVR = 'https://cdn.jsdelivr.net/gh/bananaishere/Kaspa-CellCloud-Storage-Node@mail-directory/mail-directory.json';

const bootstrap = [
  { name: 'Banana', alias: 'banana', host: 'cellcloud-banana.duckdns.org', url: 'https://cellcloud-banana.duckdns.org/kasmail/v1/',
    id: '9727b18dfa344e588697f1e403290a6543fe31e14c44e48a62f8de3df9002566',
    publicKey: 'MCowBQYDK2VwAyEA/AQAQjgFgzQeV0+3pnLqKi5nTMMWUz7Advcyy5OYjVw=' },
];

const encoder = new TextEncoder();
const localHost = /\.(?:localhost|local|internal|lan|home|invalid|test)$/;
const hostname = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;
const mailPublicKey = /^MCowBQYDK2VwAyEA[A-Za-z0-9+/]{43}=$/;
const signatureShape = /^[A-Za-z0-9+/]{86}==$/;
const digest = /^[a-f0-9]{64}$/;

function bytes(value) {
  const binary = atob(value);
  return Uint8Array.from(binary, character => character.charCodeAt(0));
}

async function sha256(value) {
  const hash = await crypto.subtle.digest('SHA-256', encoder.encode(value));
  return [...new Uint8Array(hash)].map(byte => byte.toString(16).padStart(2, '0')).join('');
}

function jsonBlock(body) {
  if (typeof body !== 'string' || body.length > 16384) return null;
  const blocks = [...body.matchAll(/^```json[ \t]*\r?\n([\s\S]*?)^```[ \t]*$/gm)];
  if (blocks.length !== 1 || blocks[0][1].length > 4096) return null;
  try { return JSON.parse(blocks[0][1]); } catch { return null; }
}

// A mail profile is accepted only when the same GitHub account also registered
// a public Testnet node on the same hostname. This prevents mail-only claims.
export async function discoverMailProfiles(issues) {
  if (!Array.isArray(issues) || issues.length > 100) throw Error('INVALID_MAIL_REGISTRATIONS');
  const owners = new Set();
  for (const issue of issues) {
    if (issue?.state !== 'open' || issue?.pull_request || !Number.isSafeInteger(issue?.user?.id) ||
        typeof issue.title !== 'string' || !issue.title.startsWith('[Testnet node] ')) continue;
    const profile = jsonBlock(issue.body);
    if (!profile || Object.keys(profile).sort().join(',') !== 'name,networkId,nodeId,url,version' ||
        profile.version !== 1 || profile.networkId !== 'testnet-10' ||
        typeof profile.name !== 'string' || !profile.name.trim() || profile.name.length > 60 ||
        typeof profile.nodeId !== 'string' || !digest.test(profile.nodeId) || typeof profile.url !== 'string') continue;
    try {
      const url = new URL(profile.url);
      if (url.protocol !== 'wss:' || url.pathname !== '/peer' || url.search || url.hash || url.username || url.password) continue;
      if (!hostname.test(url.hostname) || localHost.test(url.hostname)) continue;
      owners.add(issue.user.id + '|' + url.hostname);
    } catch {}
  }
  const profiles = new Map(), conflicts = new Set();
  for (const issue of issues) {
    if (issue?.state !== 'open' || issue?.pull_request || !Number.isSafeInteger(issue?.user?.id) ||
        typeof issue.title !== 'string' || !issue.title.startsWith('[Testnet mail] ')) continue;
    const profile = jsonBlock(issue.body);
    if (!profile) continue;
    const { version, network, name, url, id, publicKey } = profile;
    if (Object.keys(profile).sort().join(',') !== 'id,name,network,publicKey,url,version' ||
        version !== 1 || network !== 'testnet-10' || typeof name !== 'string' ||
        name.trim() !== name || !name || name.length > 60 ||
        typeof url !== 'string' || typeof id !== 'string' || !digest.test(id) ||
        typeof publicKey !== 'string' || !mailPublicKey.test(publicKey) ||
        await sha256('Kasmail node identity\n' + publicKey) !== id) continue;
    let endpoint;
    try { endpoint = new URL(url); } catch { continue; }
    const host = endpoint.hostname;
    if (endpoint.href !== 'https://' + host + '/kasmail/v1/' || url !== endpoint.href ||
        !hostname.test(host) || localHost.test(host) || !owners.has(issue.user.id + '|' + host)) continue;
    if (profiles.has(id) && profiles.get(id).url !== url) conflicts.add(id);
    if (!profiles.has(id)) profiles.set(id, { id, publicKey, name, url, host });
  }
  return [...profiles.values()].filter(profile => !conflicts.has(profile.id)).slice(0, 32);
}

export async function verifyMailProfile(profile, { fetcher = fetch, now = Date.now, origin = MAIL_ORIGIN } = {}) {
  const clock = typeof now === 'function' ? now : () => now;
  const nonce = crypto.randomUUID();
  const url = new URL('https://' + profile.host + '/kasmail/v1/hello');
  url.searchParams.set('nonce', nonce);
  let response;
  try {
    response = await fetcher(url.href, {
      headers: { Origin: origin, Accept: 'application/json' },
      redirect: 'manual',
      signal: AbortSignal.timeout(4200),
    });
  } catch { return false; }
  if (!response.ok || response.headers.get('access-control-allow-origin') !== origin) return false;
  let body;
  try { body = await response.json(); } catch { return false; }
  const data = body?.data, signature = body?.signature;
  if (!data || typeof data !== 'object' || Array.isArray(data)) return false;
  const keys = Object.keys(data).sort();
  if (keys.join(',') !== 'issuedAt,kind,network,nodeId,nonce,origin,protocol') return false;
  if (data.nodeId !== await sha256('Kasmail node identity\n' + profile.publicKey) ||
      data.protocol !== 'kasmail-node-v1' || data.kind !== 'public-mail' || data.network !== 'testnet-10' ||
      data.origin !== origin || data.nonce !== nonce || !Number.isSafeInteger(data.issuedAt) ||
      Math.abs(clock() - data.issuedAt) > 60000 || typeof signature !== 'string' || !signatureShape.test(signature)) return false;
  const signed = JSON.stringify(Object.fromEntries(keys.map(key => [key, data[key]])));
  try {
    const key = await crypto.subtle.importKey('spki', bytes(profile.publicKey), { name: 'Ed25519' }, false, ['verify']);
    return await crypto.subtle.verify({ name: 'Ed25519' }, key, bytes(signature), encoder.encode(signed));
  } catch { return false; }
}

async function liveProfiles(profiles, { fetcher, now }) {
  const checked = await Promise.allSettled(profiles.map(async profile => ({
    profile, verified: await verifyMailProfile(profile, { fetcher, now }),
  })));
  return checked.flatMap(result => result.status === 'fulfilled' && result.value.verified ? [result.value.profile] : []);
}

async function directoryFromProfiles(profiles, { fetcher, now, seeds, registryFresh }) {
  const clock = typeof now === 'function' ? now : () => now;
  const current = new Map([...profiles, ...seeds].map(profile => [profile.id, profile]));
  const live = await liveProfiles([...current.values()], { fetcher, now: clock });
  const verified = new Map(live.map(profile => [profile.host, profile.name]));
  return {
    network: 'testnet-10',
    origin: MAIL_ORIGIN,
    operators: [...new Map([...profiles, ...seeds].map(profile => [profile.id, profile])).values()]
      .map(({ name, id, url, publicKey, alias }) => ({ name, id, url, publicKey, ...(alias ? { alias } : {}) })),
    currentVerifiedHosts: [...verified.keys()],
    verified: [...verified.values()],
    verifiedHosts: [...verified.keys()],
    registryFresh,
    announced: profiles.map(({ id, url }) => ({ id, url })),
    checkedAt: clock(),
  };
}

export async function buildMailDirectoryFromIssues(issues, { fetcher = fetch, now = Date.now, seeds = bootstrap, registryFresh = true } = {}) {
  const profiles = await discoverMailProfiles(issues);
  return directoryFromProfiles(profiles, { fetcher, now, seeds, registryFresh });
}

export async function buildMailDirectory({ fetcher = fetch, now = Date.now, seeds = bootstrap } = {}) {
  const response = await fetcher(MAIL_REGISTRATIONS_URL, {
    headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'CellCloud mail directory' },
    redirect: 'manual',
    signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) throw Error('MAIL_REGISTRY_UNAVAILABLE');
  return buildMailDirectoryFromIssues(await response.json(), { fetcher, now, seeds });
}

export async function refreshMailDirectory(payload, { fetcher = fetch, now = Date.now } = {}) {
  if (payload?.network !== 'testnet-10' || payload?.origin !== MAIL_ORIGIN || !Array.isArray(payload?.operators)) {
    throw Error('INVALID_MAIL_DIRECTORY');
  }
  const profiles = [];
  for (const operator of payload.operators) {
    try {
      if (!digest.test(operator.id) || !mailPublicKey.test(operator.publicKey) || typeof operator.name !== 'string') continue;
      const url = new URL(operator.url), host = url.hostname;
      if (url.href !== 'https://' + host + '/kasmail/v1/' || !hostname.test(host) || localHost.test(host)) continue;
      profiles.push({ id: operator.id, publicKey: operator.publicKey, name: operator.name, url: operator.url, host, ...(operator.alias ? { alias: operator.alias } : {}) });
    } catch {}
  }
  return directoryFromProfiles(profiles, { fetcher, now, seeds: [], registryFresh: false });
}
