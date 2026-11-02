import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {createTestBridge} from '../lab/lib/test-bridge.mjs';
test('temporary bridge requires a code, restricts origins/routes, rewrites gateway URLs and disables all broadcasts',async()=>{
  const token='test-fixture-'.repeat(4),origin='https://kaspacellcloud.vercel.app';let calls=0;
  const server=http.createServer(createTestBridge({token,origins:[origin],expiresAt:Date.now()+60000,expose:async()=> 'https://site-fixture.trycloudflare.com/',fetcher:async()=>{calls++;return Response.json({deployments:[{url:'http://abc.localhost:5581/'}],apps:[{url:'http://app-abc.localhost:5581/'}],testnetBroadcastEnabled:true,broadcastEnabled:true});}}));
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const base='http://127.0.0.1:'+server.address().port,headers={Origin:origin,Authorization:'Bearer '+token};
  try{
    assert.equal((await fetch(base+'/api/status')).status,401);
    assert.equal((await fetch(base+'/api/status',{headers:{...headers,Origin:'https://evil.example'}})).status,403);
    for(const route of ['node','repair','kaspa/broadcast','../private'])assert.equal((await fetch(base+'/api/'+route,{method:'POST',headers,body:'{}'})).status,403);
    assert.equal(calls,0);
    const preflight=await fetch(base+'/api/publish',{method:'OPTIONS',headers:{Origin:origin}});assert.equal(preflight.status,204);assert.equal(preflight.headers.get('access-control-allow-origin'),origin);
    const response=await fetch(base+'/api/status',{headers}),status=await response.json();assert.equal(status.apps[0].url,'https://site-fixture.trycloudflare.com/');assert.equal(status.deployments[0].url,status.apps[0].url);
    const config=await fetch(base+'/api/kaspa/config',{headers}).then(r=>r.json());assert.equal(config.broadcastEnabled,false);assert.equal(config.testnetBroadcastEnabled,false);assert.equal(config.updatePaymentsEnabled,false);
    assert.equal((await fetch(base+'/api/ownership/publication?id='+('ab'.repeat(32)),{headers})).status,200);
    assert.equal((await fetch(base+'/api/ownership/publication',{method:'POST',headers,body:'{}'})).status,403);
  }finally{await new Promise(resolve=>server.close(resolve));}
});

test('ownership manifests cross the bridge unchanged for independent browser hashing',async()=>{
  const manifest={files:[{name:'notas.txt',length:3,stripes:[]}],author_pubkey:'ab'.repeat(32),url:'not a gateway URL'},token='fixture-token-'.repeat(4),origin='https://kaspacellcloud.vercel.app';let exposed=0;
  const server=http.createServer(createTestBridge({token,origins:[origin],expiresAt:Date.now()+60000,upstream:'http://127.0.0.1:6170',expose:async()=>{exposed++;throw Error('MUST_NOT_REWRITE_MANIFEST');},fetcher:async url=>{assert.match(url,/6170\/api\/ownership\/publication\?id=/);return Response.json(manifest);}}));
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  try{const response=await fetch('http://127.0.0.1:'+server.address().port+'/api/ownership/publication?id='+('cd'.repeat(32)),{headers:{Origin:origin,Authorization:'Bearer '+token}});assert.equal(response.status,200);assert.deepEqual(await response.json(),manifest);assert.equal(exposed,0);}finally{await new Promise(resolve=>server.close(resolve));}
});
