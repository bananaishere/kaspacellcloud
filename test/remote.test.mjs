import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fork} from 'node:child_process';
import {randomBytes} from 'node:crypto';
import {RemoteCluster} from '../lab/lib/remote-cluster.mjs';
import {Storage} from '../lab/lib/storage.mjs';
import {Maintenance} from '../lab/lib/maintenance.mjs';
import {hash} from '../lab/lib/integrity.mjs';
import {boundedBytes} from '../lab/lib/transport.mjs';
test('independent authenticated nodes: replication, cache loss, 4 failures and automatic repair on return',async()=>{
  const parent=path.join(import.meta.dirname,'../lab/.local');await fs.mkdir(parent,{recursive:true});const root=await fs.mkdtemp(path.join(parent,'remote-'));
  const nodes=Array.from({length:6},(_,id)=>({id,url:'http://127.0.0.1:'+(5531+id),token:randomBytes(32).toString('hex')}));
  const children=new Map();
  async function start(id){const child=fork(new URL('../lab/node.mjs',import.meta.url),[],{stdio:['ignore','ignore','pipe','ipc'],env:{...process.env,CELLCLOUD_NODE_ID:String(id),CELLCLOUD_NODE_DATA_DIR:path.join(root,'node-'+id),CELLCLOUD_NODE_PORT:String(5531+id),CELLCLOUD_NODE_TOKEN:nodes[id].token,CELLCLOUD_NODE_BIND_HOST:'127.0.0.1'}});children.set(id,child);await new Promise((resolve,reject)=>{const t=setTimeout(()=>reject(Error('NODE_TIMEOUT')),5000);child.once('message',()=>{clearTimeout(t);resolve();});child.once('error',reject);child.once('exit',()=>{clearTimeout(t);reject(Error('NODE_EXIT'));});});}
  async function stop(id){const child=children.get(id);if(child){await new Promise(resolve=>{child.once('exit',resolve);child.kill();});children.delete(id);}}
  const cluster=new RemoteCluster(nodes),storage=new Storage(cluster,path.join(root,'cache'));
  try{
    for(let id=0;id<6;id++)await start(id);await cluster.startAll();assert.equal((await cluster.status()).filter(n=>n.online).length,6);
    let r=await fetch(nodes[0].url+'/health');assert.equal(r.status,401);
    r=await fetch(nodes[0].url+'/health',{headers:{Authorization:'Bearer invalid'}});assert.equal(r.status,401);
    let original=await fs.readFile(new URL('../lab/fixtures/banana_arcade_pwa.html',import.meta.url));const expected=hash(original);
    const {id,manifest}=await storage.publish({'index.html':original});original=null;
    for(let n=0;n<6;n++)assert.equal(hash(await cluster.getManifest(n,id)),id);
    assert.ok((await cluster.listManifests()).includes(id));
    await fs.unlink(path.join(storage.root,id+'.json'));
    for(let n=0;n<4;n++)await stop(n);
    assert.equal(hash(await storage.read(id,'index.html')),expected);
    await stop(4);await assert.rejects(()=>storage.read(id,'index.html'),/INSUFFICIENT_SHARDS/);
    await start(4);for(let n=0;n<4;n++)await start(n);
    // Remove one shard and one manifest replica while their owner is offline.
    await stop(0);const digest=manifest.files[0].stripes[0].digests[0];
    await fs.unlink(path.join(root,'node-0',digest));await fs.unlink(path.join(root,'node-0/manifests',id));await start(0);
    const maintenance=new Maintenance({cluster,storage,deployments:()=>[{id}],isBusy:()=>false,intervalMs:10});
    maintenance.start();
    try{for(let i=0;i<100&&maintenance.totals.shardsRepaired===0;i++)await new Promise(resolve=>setTimeout(resolve,20));}
    finally{maintenance.stop();while(maintenance.running)await new Promise(resolve=>setTimeout(resolve,10));}
    assert.equal(hash(await cluster.get(0,digest)),digest);assert.equal(hash(await cluster.getManifest(0,id)),id);
    assert.ok(maintenance.totals.shardsRepaired>0&&maintenance.totals.manifestsRepaired>0);
    assert.equal(hash(await storage.read(id,'index.html')),expected);
    // A second coordinator recovers inventory and content without its own manifest cache.
    const recovered=new Storage(new RemoteCluster(nodes),path.join(root,'second-cache'));await recovered.cluster.startAll();
    assert.ok((await recovered.cluster.listManifests()).includes(id));assert.equal(hash(await recovered.read(id,'index.html')),expected);
    await cluster.close();assert.equal(children.size,6,'coordinator close must not stop external nodes');
  }finally{await Promise.all([...children.keys()].map(stop));}
});
test('node config, quotas and bounded responses reject unsafe values',async()=>{
  const nodes=Array.from({length:6},(_,id)=>({id,url:'https://node'+id+'.example.com',token:'x'.repeat(32)}));
  assert.throws(()=>new RemoteCluster(nodes.slice(0,5)),/SIX_STORAGE/);
  assert.throws(()=>new RemoteCluster(nodes.map((n,i)=>({...n,url:i===0?'http://node.example.com':n.url}))),/HTTPS/);
  assert.throws(()=>new RemoteCluster(nodes.map(n=>({...n,url:nodes[0].url}))),/DUPLICATE/);
  await assert.rejects(()=>boundedBytes(new Response(Buffer.alloc(100)),10),/TOO_LARGE/);
  const root=await fs.mkdtemp(path.join(import.meta.dirname,'../lab/.local/quota-')),token=randomBytes(32).toString('hex');
  const child=fork(new URL('../lab/node.mjs',import.meta.url),[],{stdio:['ignore','ignore','pipe','ipc'],env:{...process.env,CELLCLOUD_NODE_DATA_DIR:root,CELLCLOUD_NODE_PORT:'5571',CELLCLOUD_NODE_TOKEN:token,CELLCLOUD_NODE_ID:'0',CELLCLOUD_NODE_QUOTA_BYTES:'131072',CELLCLOUD_NODE_BIND_HOST:'127.0.0.1'}});
  try{await new Promise((resolve,reject)=>{child.once('message',resolve);child.once('error',reject);});
    const bytes=randomBytes(131072),headers={Authorization:'Bearer '+token},url='http://127.0.0.1:5571/';
    let r=await fetch(url+hash(bytes),{method:'PUT',headers,body:bytes});assert.equal(r.status,200);
    r=await fetch(url+hash(bytes),{method:'PUT',headers,body:bytes});assert.equal(r.status,200);
    const more=randomBytes(131072);r=await fetch(url+hash(more),{method:'PUT',headers,body:more});assert.equal(r.status,507);
    r=await fetch(url+'health',{headers});const health=await r.json();assert.equal(health.bytes,131072);assert.equal(health.files,1);
  }finally{if(child.exitCode===null)await new Promise(resolve=>{child.once('exit',resolve);child.kill();});}
});
