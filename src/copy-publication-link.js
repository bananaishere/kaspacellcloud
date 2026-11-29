async function shortPublicationLink(link) {
  try {
    const response = await fetch('/api/short-links', {
      method: 'POST',
      body: link,
      signal: AbortSignal.timeout(4500),
    });
    if (!response.ok) return link;
    const { url } = await response.json();
    if (typeof url === 'string' && /^https:\/\/kaspacell\.cloud\/[a-z0-9]+(?:-[a-z0-9]+)*\/[a-f0-9]{18}$/.test(url)) return url;
  } catch {}
  return link;
}

export function copyPublicationLink(link, kind) {
  if (!['app', 'files'].includes(kind) || window.CELLCLOUD_CONFIG?.shortLinks !== true ||
      location.origin !== 'https://kaspacell.cloud') return navigator.clipboard.writeText(link);
  const value = shortPublicationLink(link);
  if (typeof ClipboardItem !== 'undefined' && navigator.clipboard.write) {
    const text = value.then(url => new Blob([url], { type: 'text/plain' }));
    return navigator.clipboard.write([new ClipboardItem({ 'text/plain': text })]);
  }
  return value.then(url => navigator.clipboard.writeText(url));
}
