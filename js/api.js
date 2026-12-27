// Client for the small KaspaCell catalog/archive + subscription API (same origin, /api/*).
async function request(url, options = {}) {
  const response = await fetch(url, {headers: {Accept: 'application/json', ...(options.body ? {'Content-Type': 'application/json'} : {})}, ...options});
  let payload = null;
  try { payload = await response.json(); } catch {}
  if (!response.ok) {
    const error = new Error(payload?.error || `API ${response.status}`);
    error.code = payload?.code || `API_${response.status}`;
    error.status = response.status;
    throw error;
  }
  return payload;
}

export const catalog = {
  async health() {
    try { return await request('/api/health'); } catch { return null; }
  },
  async register(record) {
    return request('/api/cells', {method: 'POST', body: JSON.stringify(record)});
  },
  async list(owner) {
    return request('/api/cells?owner=' + encodeURIComponent(owner));
  },
  async archived(txid) {
    try { return await request('/api/archive/' + encodeURIComponent(txid)); } catch (error) { if (error.status === 404) return null; throw error; }
  },
  async subscription(owner) {
    return request('/api/subscription?owner=' + encodeURIComponent(owner));
  },
  async activateSubscription({owner, txid}) {
    return request('/api/subscription', {method: 'POST', body: JSON.stringify({owner, txid})});
  },
};
