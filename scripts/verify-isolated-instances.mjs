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

export async function verifyIsolatedInstances({root,apiPort=6240,gatewayPort=6241,nodeBase=6251}={}){
  const project=path.resolve(import.meta.dirname,'..');
  root=root||path.join(project,'.local/isolated-instances',String(Date.now()));await fs.mkdir(root,{recursive:true});
  const directories=[path.join(root,'data_node_a'),path.join(root,'data_node_b')],data=path.join(directories[0],'coordinator');
  for(const directory of directories)await fs.mkdir(directory,{recursive:true});
  const nodes=Array.from({length:6},(_,id)=>({id,url:'http://127.0.0.1:'+(nodeBase+id),token:randomBytes(32).toString('hex')}));
  const nodeFile=path.join(root,'nodes.private.json'),apiToken=randomBytes(32).toString('hex'),base='http://127.0.0.1:'+apiPort;
  await fs.writeFile(nodeFile,JSON.stringify(nodes),{mode:0o600});const configs=[];
  for(let group=0;group<2;group++){
    const config={nodes:nodes.slice(group*3,group*3+3).map(node=>({...node,port:Number(new URL(node.url).port),directory:path.join(directories[group],'node-'+node.id)}))};
    if(group===0)config.coordinator={CELLCLOUD_API_PORT:String(apiPort),CELLCLOUD_GATEWAY_PORT:String(gatewayPort),CELLCLOUD_GATEWAY_PUBLIC_PORT:String(gatewayPort),CELLCLOUD_DATA_DIR:data,CELLCLOUD_NODES_FILE:nodeFile,CELLCLOUD_BIND_HOST:'127.0.0.1',CELLCLOUD_ALLOWED_ORIGINS:base,CELLCLOUD_ACCESS_TOKEN:apiToken,CELLCLOUD_GATEWAY_DOMAIN:'localhost',CELLCLOUD_GATEWAY_SCHEME:'http',CELLCLOUD_ENABLE_EXPERIMENTAL_OWNERSHIP:'true',CELLCLOUD_ENABLE_OWNED_ALIASES:'true',CELLCLOUD_OWNERSHIP_DOMAIN:base,CELLCLOUD_KASPA_RPC_URL:'',CELLCLOUD_ENABLE_TESTNET_BROADCAST:'false',CELLCLOUD_REPAIR_INTERVAL_MS:'0'};
    const file=path.join(directories[group],'instance.private.json');await fs.writeFile(file,JSON.stringify(config),{mode:0o600});configs.push(file);
  }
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
  const get=app=>new Promise((resolve,reject)=>{http.get('http://127.0.0.1:'+gatewayPort+'/',{headers:{Host:new URL(app.url).host}},response=>{const chunks=[];response.on('data',chunk=>chunks.push(chunk));response.on('end',()=>resolve({status:response.statusCode,bytes:Buffer.concat(chunks)}));}).on('error',reject);});
  // Public unfunded fixture keys, solely for cryptographic authorization tests.
  const key=new sdk.PrivateKey('01'.repeat(32)),wrongKey=new sdk.PrivateKey('02'.repeat(32)),publicKey=key.toPublicKey().toString().slice(-64);
  const sign=(challenge,signer=key)=>({challengeId:challenge.challengeId,author_pubkey:publicKey,signature:sdk.signMessage({message:challenge.message,privateKey:signer})});
  let evidence;
  try{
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
    const secondBytes=Buffer.concat([original,Buffer.from('\nupdated')]),second=await publish(secondBytes);
    const update=(await request('ownership/challenge',{operation:'UPDATE',rootManifestId:first.id,manifestId:second.id,author_pubkey:publicKey})).data;assert.equal((await request('ownership/authorize',sign(update))).status,200);
    app=(await request('status')).data.apps[0];assert.equal(app.revision,2);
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
    await stop(0);await assert.rejects(()=>get(app));assert.equal((await fetch(nodes[3].url+'/health',{headers:{Authorization:'Bearer '+nodes[3].token}})).status,200);
    await start(0);await coordinator();app=(await request('status')).data.apps[0];assert.equal(app.revision,2);assert.equal(hash((await get(app)).bytes),hash(secondBytes));
    const rollback=(await request('ownership/challenge',{operation:'UPDATE',rootManifestId:first.id,manifestId:first.id,author_pubkey:publicKey})).data;assert.equal((await request('ownership/authorize',sign(rollback))).status,200);
    app=(await request('status')).data.apps[0];assert.equal(app.revision,3);assert.equal(hash((await get(app)).bytes),hash(original));
    const book=new OwnershipRegistry({file:path.join(data,'ownership.json'),storage:new Storage({},path.join(data,'manifests')),domain:base,ownedAliases:true});await book.load();assert.equal(book.records.length,3);assert.equal(book.apps()[0].current,first.id);
    evidence={passed:true,root,instanceProcesses:2,logicalNodes:6,instanceMapping:directories.map((directory,group)=>({instance:group===0?'A':'B',directory,logicalNodes:configNodes(group),ports:nodes.slice(group*3,group*3+3).map(node=>Number(new URL(node.url).port)),log:logFiles[group]})),cellBytes:CELL,credentialsDistinct:true,unauthorizedAccessRejected:true,originalAuthorVerified:true,authorPublicKeyPreservedAfterBRestart:true,wrongAuthorRejected:true,processBStoppedDuringReconstruction:true,gatewayRecoveredWithOneInstanceOffline:true,gatewayUnavailableWhenHostingInstanceStops:true,otherInstanceRemainedOnline:true,repairVerified:true,proofsAfterRestart:book.records.length,revision:app.revision,transactionSubmissions:0,blockchainConnections:0};
    for(let group=0;group<2;group++)log(group,'PASS reconstruction, repair, ownership and restart checks completed');
    await fs.writeFile(path.join(root,'result.json'),JSON.stringify(evidence,null,2));return evidence;
  }finally{await Promise.all([stop(0),stop(1)]);}
}
if(process.argv[1]&&path.resolve(process.argv[1])===path.resolve(import.meta.filename))console.log(JSON.stringify(await verifyIsolatedInstances()));
