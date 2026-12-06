import test from 'node:test';
import assert from 'node:assert/strict';
import {serveNodeRelay} from '../cloudflare-worker.mjs';

const target = 'https://cellcloud-banana.duckdns.org/peer';

test('node relay requires a WebSocket upgrade', async () => {
 const response = await serveNodeRelay(new Request('https://banana.kaspacell.cloud/peer'), target);
 assert.equal(response.status, 426);
 assert.equal(response.headers.get('allow'), 'GET');
});

test('node relay connects to the node with the app origin', async () => {
 let captured;
 const fetcher = async (url, init) => {
  captured = {url, init};
  return {status: 403, webSocket: null};
 };
 const response = await serveNodeRelay(new Request('https://banana.kaspacell.cloud/peer', {
  headers: {Upgrade: 'websocket'},
 }), target, fetcher);
 assert.equal(response.status, 502);
 assert.equal(captured.url, target);
 assert.equal(captured.init.headers.Upgrade, 'websocket');
 assert.equal(captured.init.headers.Connection, 'Upgrade');
 assert.equal(captured.init.headers.Origin, 'https://kaspacell.cloud');
});

test('node relay reports an unreachable node as 502', async () => {
 const response = await serveNodeRelay(new Request('https://banana.kaspacell.cloud/peer', {
  headers: {Upgrade: 'websocket'},
 }), target, async () => { throw Error('DNS'); });
 assert.equal(response.status, 502);
});
