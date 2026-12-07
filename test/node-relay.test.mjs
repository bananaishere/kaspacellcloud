import test from 'node:test';
import assert from 'node:assert/strict';
import {serveNodeRelay,serveNodeRegistrations} from '../cloudflare-worker.mjs';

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

test('rpc relay can omit the browser origin', async () => {
 let captured;
 const fetcher = async (url, init) => {
  captured = {url, init};
  return {status: 403, webSocket: null};
 };
 const response = await serveNodeRelay(new Request('https://rpc.kaspacell.cloud/kaspa/testnet-10/wrpc/borsh', {
  headers: {Upgrade: 'websocket'},
 }), 'https://vector-10.kaspa.green/kaspa/testnet-10/wrpc/borsh', fetcher, undefined, '');
 assert.equal(response.status, 502);
 assert.equal(captured.init.headers.Origin, undefined);
});

test('node directory proxy fetches GitHub server-side and forwards the token', async () => {
 let captured;
 const issues = [{title: '[Testnet node] Banana'}];
 const response = await serveNodeRegistrations(new Request('https://kaspacell.cloud/api/testnet-nodes'), async (url, init) => {
  captured = {url, init};
  return new Response(JSON.stringify(issues), {status: 200, headers: {'content-type': 'application/json'}});
 }, null, 'secret');
 assert.equal(response.status, 200);
 assert.deepEqual(await response.json(), issues);
 assert.match(captured.url, /^https:\/\/api\.github\.com\//);
 assert.equal(captured.init.headers.Authorization, 'Bearer secret');
 assert.equal(captured.init.headers['User-Agent'], 'CellCloud node directory');
});

test('node directory proxy only accepts GET and reports upstream failure', async () => {
 const notAllowed = await serveNodeRegistrations(new Request('https://kaspacell.cloud/api/testnet-nodes', {method: 'POST'}), async () => new Response('', {status: 500}), null);
 assert.equal(notAllowed.status, 405);
 const failed = await serveNodeRegistrations(new Request('https://kaspacell.cloud/api/testnet-nodes'), async () => new Response('', {status: 500}), null);
 assert.equal(failed.status, 502);
});
