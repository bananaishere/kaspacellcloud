import fs from 'node:fs/promises';
import {appendFileSync} from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
import {fork} from 'node:child_process';
import {randomBytes} from 'node:crypto';
import {sdk} from '../lab/kaspa/payment.mjs';
import {OwnershipRegistry} from '../lab/lib/ownership.mjs';
import {Storage} from '../lab/lib/storage.mjs';
import {hash} from '../lab/lib/integrity.mjs';
import {CELL} from '../lab/lib/codec.mjs';
import {manifestEntries} from '../lab/lib/manifest-entries.mjs';
import {createGatewayFailover} from '../lab/lib/gateway-failover.mjs';
import {verifyGatewaySnapshot} from '../lab/lib/read-gateway.mjs';
import {OwnershipReplica} from '../lab/lib/ownership-sync.mjs';
import {RemoteCluster} from '../lab/lib/remote-cluster.mjs';
import {resolvePublicationHost} from '../lab/lib/publication-link.mjs';

export async function verifyIsolatedInstances({root,apiPort=6240,gatewayPort=8001,replicaGatewayPort=8002,routerPort=8000,nodeBase=6251,relayBase=6261}={}){
  const project=path.resolve(import.meta.dirname,'..');
  root=root||path.join(project,'.local/isolated-instances',String(Date.now()));await fs.mkdir(root,{recursive:true});
  const directories=[path.join(root,'data_node_a'),path.join(root,'data_node_b')],data=path.join(directories[0],'coordinator');
  for(const directory of directories)await fs.mkdir(directory,{recursive:true});
  const nodes=Array.from({length:6},(_,id)=>({id,url:'http://127.0.0.1:'+(nodeBase+id),token:randomBytes(32).toString('hex')}));
  const nodeFile=path.join(root,'nodes.private.json'),apiToken=randomBytes(32).toString('hex'),base='http://127.0.0.1:'+apiPort;
  await fs.writeFile(nodeFile,JSON.stringify(nodes),{mode:0o600});const configs=[];
  let partitioned=false;const relays=[],relaySockets=new Set();
  const nodeFiles=[path.join(root,'nodes-a.private.json'),path.join(root,'nodes-b.private.json')];
  for(let group=0;group<2;group++)await fs.writeFile(nodeFiles[group],JSON.stringify(nodes.map(node=>({...node,url:Math.floor(node.id/3)===group?node.url:'http://127.0.0.1:'+(relayBase+node.id)}))),{mode:0o600});
  async function startRelays(){for(const node of nodes){const server=http.createServer((req,res)=>{
    if(partitioned){res.writeHead(503).end('SIMULATED_NETWORK_PARTITION');return;}
    const upstream=http.request(node.url+req.url,{method:req.method,headers:req.headers},response=>{res.writeHead(response.statusCode,response.headers);response.pipe(res);});upstream.on('error',()=>{if(!res.headersSent)res.writeHead(503);res.end();});req.on('error',()=>upstream.destroy());req.pipe(upstream);
  });server.on('connection',socket=>{relaySockets.add(socket);socket.once('close',()=>relaySockets.delete(socket));});relays.push(server);await new Promise((resolve,reject)=>server.once('error',reject).listen(relayBase+node.id,'127.0.0.1',resolve));}}
  for(let group=0;group<2;group++){
    const config={nodes:nodes.slice(group*3,group*3+3).map(node=>({...node,port:Number(new URL(node.url).port),directory:path.join(directories[group],'node-'+node.id)}))};
    if(group===0)config.coordinator={CELLCLOUD_API_PORT:String(apiPort),CELLCLOUD_GATEWAY_PORT:String(gatewayPort),CELLCLOUD_GATEWAY_PUBLIC_PORT:String(gatewayPort),CELLCLOUD_DATA_DIR:data,CELLCLOUD_NODES_FILE:nodeFile,CELLCLOUD_BIND_HOST:'127.0.0.1',CELLCLOUD_ALLOWED_ORIGINS:base,CELLCLOUD_ACCESS_TOKEN:apiToken,CELLCLOUD_GATEWAY_DOMAIN:'localhost',CELLCLOUD_GATEWAY_SCHEME:'http',CELLCLOUD_ENABLE_EXPERIMENTAL_OWNERSHIP:'true',CELLCLOUD_ENABLE_OWNED_ALIASES:'true',CELLCLOUD_ENABLE_OWNERSHIP_SYNC:'true',CELLCLOUD_OWNERSHIP_DOMAIN:base,CELLCLOUD_KASPA_RPC_URL:'',CELLCLOUD_ENABLE_TESTNET_BROADCAST:'false',CELLCLOUD_REPAIR_INTERVAL_MS:'0'};
    const file=path.join(directories[group],'instance.private.json');await fs.writeFile(file,JSON.stringify(config),{mode:0o600});configs.push(file);
  }
  const coordinatorConfig=JSON.parse(await fs.readFile(configs[0],'utf8'));coordinatorConfig.coordinator.CELLCLOUD_NODES_FILE=nodeFiles[0];await fs.writeFile(configs[0],JSON.stringify(coordinatorConfig),{mode:0o600});
  const children=new Map(),logs=new Map();
  const logFiles=directories.map(directory=>path.join(directory,'process.log'));
  const redact=value=>[apiToken,...nodes.map(node=>node.token)].reduce((text,token)=>text.replaceAll(token,'[REDACTED]'),String(value));
  function log(group,text){appendFileSync(logFiles[group],new Date().toISOString()+' '+redact(text)+'\n');}
  async function message(child,field){return new Promise((resolve,reject)=>{const timer=setTimeout(()=>{cleanup();reject(Error('INSTANCE_START_TIMEOUT: '+(logs.get(child)||'')));},15000);const receive=value=>{if(value?.[field]){cleanup();resolve();}};const exit=()=>{cleanup();reject(Error('INSTANCE_EXIT: '+(logs.get(child)||'')));};function cleanup(){clearTimeout(timer);child.off('message',receive);child.off('exit',exit);}child.on('message',receive);child.once('exit',exit);});}
  async function start(group){const child=fork(path.join(project,'lab/isolated-instance.mjs'),[configs[group]],{stdio:['ignore','pipe','pipe','ipc'],windowsHide:true});children.set(group,child);logs.set(child,'');log(group,'START pid='+child.pid+' logicalNodes='+configNodes(group));const output=stream=>bytes=>{const text=redact(bytes);logs.set(child,(logs.get(child)+text).slice(-4000));log(group,stream+' pid='+child.pid+' '+text.trimEnd());};child.stdout.on('data',output('stdout'));child.stderr.on('data',output('stderr'));child.once('exit',(code,signal)=>log(group,'EXIT pid='+child.pid+' code='+code+' signal='+signal));await message(child,'nodesReady');log(group,'READY storage ports='+nodes.slice(group*3,group*3+3).map(node=>new URL(node.url).port).join(','));return child;}
  function configNodes(group){return group===0?'01,02,03':'04,05,06';}
  async function coordinator(){const child=children.get(0),ready=message(child,'ready');child.send({startCoordinator:true});await ready;}
  async function stop(group){const child=children.get(group);if(child&&child.exitCode===null)await new Promise(resolve=>{child.once('exit',resolve);log(group,'STOP requested pid='+child.pid);child.kill();});children.delete(group);}
  async function request(route,body){const response=await fetch(base+'/api/'+route,{method:body?'POST':'GET',headers:{Authorization:'Bearer '+apiToken,...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined});return {status:response.status,data:await response.json()};}
  async function publish(bytes){const response=await fetch(base+'/api/publish?name=index.html&tier=MICRO&author_pubkey='+publicKey,{method:'POST',headers:{Authorization:'Bearer '+apiToken},body:bytes});assert.equal(response.status,200,await response.clone().text());return response.json();}
  const get=(app,port=gatewayPort)=>new Promise((resolve,reject)=>{http.get('http://127.0.0.1:'+port+'/',{headers:{Host:new URL(app.url).host}},response=>{const chunks=[];response.on('data',chunk=>chunks.push(chunk));response.on('end',()=>resolve({status:response.statusCode,headers:response.headers,bytes:Buffer.concat(chunks)}));}).on('error',reject);});
  // Public unfunded fixture keys, solely for cryptographic authorization tests.
  const key=new sdk.PrivateKey('01'.repeat(32)),wrongKey=new sdk.PrivateKey('02'.repeat(32)),publicKey=key.toPublicKey().toString().slice(-64);
  const sign=(challenge,signer=key)=>({challengeId:challenge.challengeId,author_pubkey:publicKey,signature:sdk.signMessage({message:challenge.message,privateKey:signer})});
  let evidence,router,bootstrap,routerState;const routerEvents=[];
  async function waitReplica(revision,manifestId){
    for(let attempt=0;attempt<100;attempt++){
      const snapshot=await fs.readFile(path.join(directories[1],'gateway/ownership-active.json'),'utf8').then(JSON.parse).catch(()=>null);
      if(snapshot?.records.length===revision&&snapshot.records.at(-1).body.manifestId===manifestId){log(1,'BACKGROUND state updated revision='+revision+' manifest='+manifestId+' BEFORE failover');return;}
      await new Promise(resolve=>setTimeout(resolve,50));
    }throw Error('AUTOMATIC_OWNERSHIP_SYNC_TIMEOUT');
  }
  async function startReplica(){
    const ownershipFile=path.join(directories[1],'gateway/ownership.json');await fs.mkdir(path.dirname(ownershipFile),{recursive:true});
    if(!bootstrap){const bytes=await fs.readFile(path.join(data,'ownership.json'));bootstrap=JSON.parse(bytes);await fs.writeFile(ownershipFile,bytes);}
    const bytes=await fs.readFile(ownershipFile);
    const child=children.get(1),ready=message(child,'readGatewayReady');
    child.send({startReadGateway:{port:replicaGatewayPort,nodeFile:nodeFiles[1],directory:path.join(directories[1],'gateway'),ownershipFile,ownershipSha256:hash(bytes),ownershipSync:true}});await ready;
    log(1,'GATEWAY ready port='+replicaGatewayPort+' ownership snapshot SHA256='+hash(bytes));
  }
  try{
    await startRelays();
    const a=await start(0),b=await start(1);assert.notEqual(a.pid,b.pid);await coordinator();
    assert.equal(new Set(nodes.map(node=>node.token)).size,6);
    assert.equal((await fetch(nodes[0].url+'/health')).status,401);
    assert.equal((await fetch(nodes[0].url+'/health',{headers:{Authorization:'Bearer '+nodes[3].token}})).status,401);
    assert.equal((await request('status')).data.nodes.filter(node=>node.online).length,6);
    const original=Buffer.concat([Buffer.from('<!doctype html><title>CellCloud isolated test</title>'),randomBytes(CELL*10+100)]),first=await publish(original);
    const creation=(await request('ownership/challenge',{operation:'CREATE',manifestId:first.id,author_pubkey:publicKey,name:'Isolated instance test'})).data;
    assert.equal((await request('ownership/authorize',sign(creation,wrongKey))).status,400);
    assert.equal((await request('ownership/authorize',sign(creation))).status,200);
    let app=(await request('status')).data.apps[0];assert.equal(hash((await get(app)).bytes),hash(original));
    await startReplica();
    let secondBytes=Buffer.concat([original,Buffer.from('\nupdated')]),second=await publish(secondBytes);
    const update=(await request('ownership/challenge',{operation:'UPDATE',rootManifestId:first.id,manifestId:second.id,author_pubkey:publicKey})).data,authorization=await request('ownership/authorize',sign(update));assert.equal(authorization.status,200);assert.equal(authorization.data.replication.acknowledged,6);
    await waitReplica(2,second.id);
    const stateCluster=await RemoteCluster.fromFile(nodeFile);
    for(let node=0;node<6;node++){const received=await stateCluster.getOwnership(node,bootstrap.instanceId);assert.equal(received.records.length,2);const altered=structuredClone(received);altered.records[1].signature='00'.repeat(64);await assert.rejects(()=>stateCluster.putOwnership(node,bootstrap.instanceId,altered),/NODE_HTTP_400/);assert.equal((await stateCluster.getOwnership(node,bootstrap.instanceId)).records.length,2);}
    const replay=await stateCluster.getOwnership(3,bootstrap.instanceId);await stateCluster.putOwnership(3,bootstrap.instanceId,replay);
    await assert.rejects(()=>stateCluster.putOwnership(3,bootstrap.instanceId,bootstrap),/NODE_HTTP_400/);assert.equal((await stateCluster.getOwnership(3,bootstrap.instanceId)).records.length,2);
    assert.equal(hash((await get(app,replicaGatewayPort)).bytes),hash(secondBytes));
    // Prepare immutable v1.2 while connected. Its activation is signed during
    // the partition; degraded upload is deliberately outside this test.
    const v12Bytes=Buffer.concat([secondBytes,Buffer.from('\nv1.2')]),v12=await publish(v12Bytes);
    const oldManifest=JSON.parse(await fs.readFile(path.join(data,'manifests',second.id+'.json'),'utf8')),v12Manifest=JSON.parse(await fs.readFile(path.join(data,'manifests',v12.id+'.json'),'utf8'));
    const oldDigests=new Set(manifestEntries(oldManifest).flatMap(file=>file.stripes.flatMap(stripe=>stripe.digests))),missing=[];
    for(let node=3;node<6;node++){
      for(const file of manifestEntries(v12Manifest))for(const stripe of file.stripes)for(let index=node;index<stripe.digests.length;index+=6){const digest=stripe.digests[index];if(!oldDigests.has(digest)){const target=path.join(directories[1],'node-'+node,digest);if(await fs.stat(target).catch(()=>null)){await fs.unlink(target);missing.push({target,digest});}}}
      await fs.unlink(path.join(directories[1],'node-'+node,'manifests',v12.id));
    }
    assert.ok(missing.length>0);partitioned=true;for(const socket of relaySockets)socket.destroy();log(1,'PARTITION cross-instance HTTP links blocked; both processes remain alive; missing v1.2 cells='+missing.length);
    const activation=(await request('ownership/challenge',{operation:'UPDATE',rootManifestId:first.id,manifestId:v12.id,author_pubkey:publicKey})).data,activated=await request('ownership/authorize',sign(activation));assert.equal(activated.status,200);assert.equal(activated.data.replication.acknowledged,3);assert.equal(activated.data.replication.pending,true);
    assert.equal(JSON.parse(await fs.readFile(path.join(directories[1],'gateway/ownership-active.json'),'utf8')).records.length,2);
    assert.equal(hash((await get(app,replicaGatewayPort)).bytes),hash(secondBytes));log(1,'PARTITION B retains verified revision 2; A signed v1.2 revision 3');
    partitioned=false;log(1,'RECONNECT cross-instance links restored; no manual state copy or repair');await waitReplica(3,v12.id);
    for(const {target,digest} of missing)assert.equal(hash(await fs.readFile(target)),digest);
    for(let node=3;node<6;node++){assert.equal(hash(await fs.readFile(path.join(directories[1],'node-'+node,'manifests',v12.id))),v12.id);assert.equal((await stateCluster.getOwnership(node,bootstrap.instanceId)).records.length,3);}
    secondBytes=v12Bytes;second=v12;assert.equal(hash((await get(app,replicaGatewayPort)).bytes),hash(secondBytes));log(1,'RECONCILED v1.2 signed sequence, timestamps, manifests and missing cells verified');
    app=(await request('status')).data.apps[0];assert.equal(app.revision,3);
    await fs.unlink(path.join(data,'manifests',second.id+'.json'));
    const armed=message(a,'pauseArmed');a.send({armCellReadPause:true});await armed;
    const cellRead=message(a,'cellReadPaused'),reconstruction=get(app);reconstruction.catch(()=>{});await cellRead;
    log(0,'RECONSTRUCTION in flight; remote cell reads paused before transport');
    await stop(1);log(0,'INSTANCE_B stopped during reconstruction; resuming actual reads');a.send({releaseCellReads:true});
    const recovered=await reconstruction;assert.equal(recovered.status,200);assert.equal(hash(recovered.bytes),hash(secondBytes));
    assert.equal((await request('status')).data.nodes.filter(node=>node.online).length,3);log(0,'RECONSTRUCTION verified SHA256='+hash(secondBytes)+' using instance A');
    const manifest=JSON.parse(await fs.readFile(path.join(data,'manifests',second.id+'.json'),'utf8')),digest=manifest.files[0].stripes[0].digests[3],damaged=path.join(directories[1],'node-3',digest);
    assert.equal((await fs.stat(damaged)).size,CELL);await fs.unlink(damaged);await fs.unlink(path.join(directories[1],'node-3/manifests',second.id));
    await start(1);assert.equal((await request('status')).data.nodes.filter(node=>node.online).length,6);
    assert.equal((await request('status')).data.apps[0].author_pubkey,publicKey);
    const restoredManifest=JSON.parse(await fs.readFile(path.join(directories[1],'node-4/manifests',second.id),'utf8'));assert.equal(restoredManifest.author_pubkey,publicKey);log(1,'RESTART author_pubkey preserved='+publicKey);
    const repair=await request('repair',{id:second.id});assert.equal(repair.status,200);assert.ok(repair.data.repaired>0&&repair.data.manifestReplicasRepaired>0);assert.equal(hash(await fs.readFile(damaged)),digest);
    await startReplica();
    routerState=new OwnershipReplica({cluster:stateCluster,storage:new Storage(stateCluster,path.join(root,'router/manifests')),file:path.join(root,'router/state.json'),bootstrap});await routerState.load();
    router=createGatewayFailover({upstreams:['http://127.0.0.1:'+gatewayPort,'http://127.0.0.1:'+replicaGatewayPort],expectedManifest:async host=>{await routerState.refresh();return resolvePublicationHost(routerState.apps(),host,'localhost')?.current;},onAttempt:event=>{routerEvents.push(event);log(1,'ROUTER '+JSON.stringify(event));}});
    await new Promise((resolve,reject)=>router.once('error',reject).listen(routerPort,'127.0.0.1',resolve));
    assert.equal((await get(app,routerPort)).headers['x-cellcloud-gateway'],'A');
    await stop(0);await assert.rejects(()=>get(app));assert.equal((await fetch(nodes[3].url+'/health',{headers:{Authorization:'Bearer '+nodes[3].token}})).status,200);
    // Remove B's gateway cache so autonomous recovery must use its own nodes.
    for(const file of await fs.readdir(path.join(directories[1],'gateway/manifests')))await fs.unlink(path.join(directories[1],'gateway/manifests',file));
    const autonomous=await get(app,replicaGatewayPort);assert.equal(autonomous.status,200);assert.equal(hash(autonomous.bytes),hash(secondBytes));
    const failover=await get(app,routerPort);assert.equal(failover.status,200);assert.equal(failover.headers['x-cellcloud-gateway'],'B');assert.equal(hash(failover.bytes),hash(secondBytes));
    assert.ok(routerEvents.some(event=>event.index===0&&event.event==='unavailable'));log(1,'FAILOVER verified with A stopped and B cache removed');
    await start(0);await coordinator();app=(await request('status')).data.apps[0];assert.equal(app.revision,3);assert.equal(hash((await get(app)).bytes),hash(secondBytes));
    assert.equal((await get(app,routerPort)).headers['x-cellcloud-gateway'],'A');
    const rollback=(await request('ownership/challenge',{operation:'UPDATE',rootManifestId:first.id,manifestId:first.id,author_pubkey:publicKey})).data;assert.equal((await request('ownership/authorize',sign(rollback))).status,200);
    app=(await request('status')).data.apps[0];assert.equal(app.revision,4);assert.equal(hash((await get(app)).bytes),hash(original));
    await waitReplica(4,first.id);assert.equal(hash((await get(app,routerPort)).bytes),hash(original));
    await stop(0);
    routerState=new OwnershipReplica({cluster:stateCluster,storage:new Storage(stateCluster,path.join(root,'fresh-router/manifests')),file:path.join(root,'fresh-router/state.json'),bootstrap});await routerState.load();
    const afterRollback=await get(app,routerPort);assert.equal(afterRollback.status,200);assert.equal(afterRollback.headers['x-cellcloud-gateway'],'B');assert.equal(hash(afterRollback.bytes),hash(original));log(1,'FRESH ROUTER recovered latest signed revision from B nodes without router history');
    const book=new OwnershipRegistry({file:path.join(data,'ownership.json'),storage:new Storage({},path.join(data,'manifests')),domain:base,ownedAliases:true});await book.load();assert.equal(book.records.length,4);assert.equal(book.apps()[0].current,first.id);
    evidence={passed:true,root,instanceProcesses:2,logicalNodes:6,partitionReconciledAutomatically:true,missingCellsRecovered:missing.length,v12ActivatedWhilePartitioned:true,gatewayPorts:{A:gatewayPort,B:replicaGatewayPort,router:routerPort},automaticGatewayFailover:true,replicaReconstructedWithoutACache:true,statePropagatedBeforeFailover:true,independentNodeSignatureChecks:6,freshRouterRecoveredLatestState:true,rollbackPropagatedAutomatically:true,instanceMapping:directories.map((directory,group)=>({instance:group===0?'A':'B',directory,logicalNodes:configNodes(group),ports:nodes.slice(group*3,group*3+3).map(node=>Number(new URL(node.url).port)),log:logFiles[group]})),cellBytes:CELL,credentialsDistinct:true,unauthorizedAccessRejected:true,originalAuthorVerified:true,authorPublicKeyPreservedAfterBRestart:true,wrongAuthorRejected:true,processBStoppedDuringReconstruction:true,gatewayRecoveredWithOneInstanceOffline:true,otherInstanceRemainedOnline:true,repairVerified:true,proofsAfterRestart:book.records.length,revision:app.revision,transactionSubmissions:0,blockchainConnections:0};
    for(let group=0;group<2;group++)log(group,'PASS reconstruction, repair, ownership and restart checks completed');
    await fs.writeFile(path.join(root,'result.json'),JSON.stringify(evidence,null,2));return evidence;
  }finally{if(router){router.closeAllConnections();await new Promise(resolve=>router.close(resolve));}await Promise.all([stop(0),stop(1)]);for(const server of relays){server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}}
}
if(process.argv[1]&&path.resolve(process.argv[1])===path.resolve(import.meta.filename))console.log(JSON.stringify(await verifyIsolatedInstances()));
