import {isDigest} from '../protocol/integrity.js';
import {parseViewerLink,verifyViewerOrigin} from '../viewer/policy.js';
import {publicPeerUrl} from './public-testnet.js';

const REPO = 'https://github.com/bananaishere/kaspacellcloud';

export function showcaseIssueUrl(record, url, language = 'pt') {
  if (record.state !== 'CONFIRMED' || record.network !== 'testnet-10' ||
      !record.application || !isDigest(record.id) || !url) return null;
  let link;
  try {
    link = new URL(url);
    if (link.protocol !== 'https:' || link.username || link.password || link.search ||
        link.pathname !== '/_viewer/') return null;
    const parsed = parseViewerLink(link);
    const {rootManifestId,author} = record.application;
    if (parsed.network !== record.network || parsed.path !== '/' ||
        parsed.application?.rootManifestId !== rootManifestId || parsed.application?.author !== author) return null;
    verifyViewerOrigin(link.hostname,parsed.network,rootManifestId,true);
    publicPeerUrl('wss://'+link.host+'/peer');
    for (const peer of parsed.peers) publicPeerUrl(peer.url);
  } catch {return null;}
  const title = `[Vitrine] ${record.name}`;
  const entry = {
    name: record.name,
    url: link.href,
    kind: 'app',
    tags: ['app'],
    network: record.network,
    rootManifestId: record.application.rootManifestId,
    manifestId: record.id,
    pt: '',
    en: '',
  };
  const lines = [
    language === 'en'
      ? 'I want this publication listed in the CellCloud Showcase.'
      : 'Quero que esta publicação apareça na Vitrine da CellCloud.',
    '',
    language === 'en'
      ? 'Please review the app and add an entry to public/showcase.json.'
      : 'Revê a app e adiciona uma entrada a public/showcase.json.',
    '',
    '```json',
    JSON.stringify(entry, null, 2),
    '```',
  ];
  const params = new URLSearchParams({ title, body: lines.join('\n'), labels: 'showcase' });
  return `${REPO}/issues/new?${params}`;
}
