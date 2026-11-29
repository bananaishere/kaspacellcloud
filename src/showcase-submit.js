import {isDigest} from '../protocol/integrity.js';
import {parseViewerLink,verifyViewerOrigin} from '../viewer/policy.js';
import {fileViewerLink,parseFileViewerLink} from '../viewer/file-policy.js';
import {publicPeerUrl} from './public-testnet.js';

const REPO = 'https://github.com/bananaishere/kaspacellcloud';
const PUBLIC_ORIGIN = 'https://kaspacell.cloud';

export function showcaseEntry(record, url, language = 'pt') {
  const kind = record.kind ?? 'app';
  if (record.state !== 'CONFIRMED' || record.network !== 'testnet-10' ||
      !record.application || !isDigest(record.id) || !url ||
      (kind !== 'app' && kind !== 'files')) return null;
  let link;
  try {
    link = new URL(url);
    if (link.protocol !== 'https:' || link.username || link.password || link.search) return null;
    publicPeerUrl('wss://'+link.host+'/peer');
    const explorer = kind === 'files' && link.pathname === '/files.html';
    if (!explorer && link.pathname !== '/_viewer/') return null;
    const parsed = explorer ? parseFileViewerLink(link) : parseViewerLink(link);
    const {rootManifestId,author} = record.application;
    if (parsed.network !== record.network || parsed.path !== '/' ||
        parsed.application?.rootManifestId !== rootManifestId || parsed.application?.author !== author) return null;
    if (!explorer) verifyViewerOrigin(link.hostname,parsed.network,rootManifestId,true);
    for (const peer of parsed.peers) publicPeerUrl(peer.url);
    if (kind === 'files') {
      link = new URL(fileViewerLink({
        appOrigin: PUBLIC_ORIGIN, network: parsed.network, application: parsed.application,
        id: record.id, name: record.name, peers: parsed.peers, language,
      }));
    }
  } catch {return null;}
  return {
    name: record.name,
    url: link.href,
    kind,
    tags: kind === 'app' ? ['App'] : ['Ficheiros'],
    tagsEn: kind === 'app' ? ['App'] : ['Files'],
    network: record.network,
    rootManifestId: record.application.rootManifestId,
    manifestId: record.id,
    pt: '',
    en: '',
  };
}

export function showcaseIssueUrl(record, url, language = 'pt', consent) {
  const entry=showcaseEntry(record,url,language);
  if(!entry)return null;
  if(consent)entry.consent=consent;
  const title = `[Vitrine] ${record.name}`;
  const lines = [
    language === 'en'
      ? 'I want this publication listed in the CellCloud Showcase.'
      : 'Quero que esta publicação apareça na Vitrine da CellCloud.',
    '',
    language === 'en'
      ? 'The Showcase lists this publication after validating the wallet authorization and public link.'
      : 'A Vitrine lista esta publicação depois de validar a autorização da carteira e o link público.',
    '',
    '```json',
    JSON.stringify(entry, null, 2),
    '```',
  ];
  const params = new URLSearchParams({ title, body: lines.join('\n'), labels: 'showcase' });
  return `${REPO}/issues/new?${params}`;
}
