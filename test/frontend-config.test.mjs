import test from 'node:test';
import assert from 'node:assert/strict';
import {frontendConfig} from '../scripts/frontend-config.mjs';
test('public frontend URL variables accept HTTPS origins, preserve local defaults and reject unsafe deployment settings',()=>{
  assert.deepEqual(frontendConfig({}),{apiBase:'',gatewayBase:''});
  assert.deepEqual(frontendConfig({VITE_API_URL:'https://api.example/',VITE_GATEWAY_URL:'https://api.example'}),{apiBase:'https://api.example',gatewayBase:'https://api.example'});
  assert.equal(frontendConfig({CELLCLOUD_PUBLIC_API_URL:'http://127.0.0.1:6070/'}).apiBase,'http://127.0.0.1:6070');
  assert.throws(()=>frontendConfig({VITE_API_URL:'https://a.example',CELLCLOUD_PUBLIC_API_URL:'https://b.example'}),/Conflicting/);
  for(const field of ['VITE_API_URL','VITE_GATEWAY_URL'])for(const value of ['https://a.example/path','https://user:secret@a.example','https://a.example/?token=private'])assert.throws(()=>frontendConfig({[field]:value}));
  assert.deepEqual(frontendConfig({WORKERS_CI:'1'}),{apiBase:'',gatewayBase:'',viewerBase:'https://{site}.kaspacell.cloud',shortLinks:true,publicTestnet:true,payCheckout:true});
  assert.equal(frontendConfig({WORKERS_CI:'1',VITE_VIEWER_URL:'https://{site}.viewer.example'}).viewerBase,'https://{site}.viewer.example');
  for(const value of ['http://{site}.viewer.localhost:5192','https://{site}.viewer.localhost','https://viewer.example','https://{site}.viewer.example/path','https://user:secret@{site}.viewer.example'])assert.throws(()=>frontendConfig({WORKERS_CI:'1',VITE_VIEWER_URL:value}));
});
