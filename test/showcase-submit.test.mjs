import assert from 'node:assert/strict';
import test from 'node:test';
import {showcaseIssueUrl} from '../src/showcase-submit.js';
import {viewerLink} from '../viewer/policy.js';

const record = {
  name: 'Agenda pública',
  state: 'CONFIRMED',
  network: 'testnet-10',
  id: 'aa'.repeat(32),
  application: {rootManifestId: 'bb'.repeat(32), author: 'cc'.repeat(32)},
};
const peers = [{url: 'wss://storage.example.org/peer', nodeId: 'dd'.repeat(32)}];
const link = viewerLink({...record, peers, appOrigin: 'https://cellcloud.example.org', base: 'https://{site}.viewer.example.org'});

test('opens a GitHub issue draft for the verified form of a public app link', () => {
  const draft = new URL(showcaseIssueUrl(record, link, 'pt'));
  assert.equal(draft.origin, 'https://github.com');
  assert.equal(draft.pathname, '/bananaishere/kaspacellcloud/issues/new');
  assert.equal(draft.searchParams.get('title'), '[Vitrine] Agenda pública');
  const entry = JSON.parse(draft.searchParams.get('body').match(/```json\n([\s\S]*?)\n```/)[1]);
  assert.equal(entry.url, link);
  assert.equal(entry.rootManifestId, record.application.rootManifestId);
  assert.equal(entry.manifestId, record.id);
});

test('rejects drafts, files, local nodes, and links for another public app', () => {
  const local = viewerLink({...record, peers, appOrigin: 'http://127.0.0.1:5544'});
  const privateNode = viewerLink({...record, peers:[{...peers[0], url:'wss://localhost/peer'}],
    appOrigin:'https://cellcloud.example.org',base:'https://{site}.viewer.example.org'});
  assert.equal(showcaseIssueUrl({...record, state: 'SIGNED'}, link), null);
  assert.equal(showcaseIssueUrl({...record, application: undefined}, link), null);
  assert.equal(showcaseIssueUrl(record, local), null);
  assert.equal(showcaseIssueUrl(record, privateNode), null);
  assert.equal(showcaseIssueUrl(record, link.replace('tn10-a-', 'tn10-')), null);
});
