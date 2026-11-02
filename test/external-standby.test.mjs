import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {parseEnv} from 'node:util';
import {prepareExternalLab} from '../scripts/prepare-external-lab.mjs';
import {RemoteCluster} from '../lab/lib/remote-cluster.mjs';

test('external configurations stay isolated, use TLS and unique tokens, and map stage two to 15+15 positions',async()=>{
  const original=await fs.readFile('scripts/dev-ownership.mjs','utf8'),plan=await prepareExternalLab(),tokens=new Set();
  assert.equal(plan.local5191Unchanged,true);
  for(const stage of plan.stages){
    const local=path.join(stage.directory,'local'),remote=path.join(stage.directory,'remote'),coordinator=parseEnv(await fs.readFile(path.join(local,'.env.coordinator.local'),'utf8')),nodes=JSON.parse(await fs.readFile(path.join(local,'nodes.private.json'),'utf8'));
    new RemoteCluster(nodes);assert.equal(nodes.length,6);assert.equal(coordinator.CELLCLOUD_KASPA_RPC_URL,'');assert.equal(coordinator.CELLCLOUD_ENABLE_TESTNET_BROADCAST,'false');assert.equal(coordinator.CELLCLOUD_ALLOW_DEGRADED_WRITES,'false');assert.notEqual(coordinator.CELLCLOUD_FRONTEND_PORT,'5191');tokens.add(coordinator.CELLCLOUD_ACCESS_TOKEN);
    for(const node of nodes){assert.equal(tokens.has(node.token),false);assert.match(node.token,/^[a-f0-9]{64}$/);tokens.add(node.token);const isLocal=stage.localIds.includes(node.id),env=parseEnv(await fs.readFile(path.join(isLocal?local:remote,'.env.node-'+node.id+'.local'),'utf8'));assert.equal(env.CELLCLOUD_NODE_TOKEN,node.token);assert.equal(Number(env.CELLCLOUD_NODE_ID),node.id);assert.equal(env.CELLCLOUD_NODE_BIND_HOST,'127.0.0.1');
      if(!isLocal){assert.equal(new URL(node.url).protocol,'https:');assert.ok(new URL(node.url).hostname.endsWith('.invalid'));const proxy=await fs.readFile(path.join(remote,'nginx-node-'+node.id+'.conf'),'utf8');assert.ok(proxy.includes('proxy_set_header Authorization $http_authorization;'));assert.ok(proxy.includes('proxy_set_header Origin $http_origin;'));assert.equal(proxy.includes(node.token),false);}
    }
    assert.equal(stage.servicesStarted,false);assert.equal(stage.tlsValidated,false);
  }
  assert.deepEqual(plan.stages[1].localIds,[0,1,2]);assert.deepEqual(plan.stages[1].remoteIds,[3,4,5]);assert.deepEqual(plan.stages[1].positionsPerStripe,{local:15,remote:15,required:10});assert.equal(tokens.size,14);
  const metadata=await fs.readFile(path.join(plan.root,'plan.json'),'utf8');for(const token of tokens)assert.equal(metadata.includes(token),false);assert.equal(await fs.readFile('scripts/dev-ownership.mjs','utf8'),original);
});
