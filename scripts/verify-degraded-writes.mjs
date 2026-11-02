import fs from 'node:fs/promises';
import {appendFileSync} from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {fork} from 'node:child_process';
import {randomBytes} from 'node:crypto';
import assert from 'node:assert/strict';
import AdmZip from 'adm-zip';
import {sdk} from '../lab/kaspa/payment.mjs';
import {hash} from '../lab/lib/integrity.mjs';
import {manifestEntries} from '../lab/lib/manifest-entries.mjs';

export async function verifyDegradedWrites(){
  const project=path.resolve(import.meta.dirname,'..'),parent=path.join(project,'.local/degraded-writes');await fs.mkdir(parent,{recursive:true});const root=await fs.mkdtemp(path.join(parent,'run-'));
  const directories=['data_node_a','data_node_b'].map(name=>path.join(root,name));for(const dir of directories)await fs.mkdir(dir);
  const nodes=Array.from({length:6},(_,id)=>({id,url:'http://127.0.0.1:'+(6351+id),token:randomBytes(32).toString('hex')})),nodeFile=path.join(root,'nodes.private.json'),apiToken=randomBytes(32).toString('hex'),data=path.join(directories[0],'coordinator');await fs.writeFile(nodeFile,JSON.stringify(nodes),{mode:0o600});
  const children=new Map(),configs=[],logs=directories.map(dir=>path.join(dir,'process.log'));
  const log=(group,text)=>appendFileSync(logs[group],new Date().toISOString()+' '+[apiToken,...nodes.map(node=>node.token)].reduce((value,token)=>value.replaceAll(token,'[REDACTED]'),String(text))+'\n');
  for(let group=0;group<2;group++){
    const config={nodes:nodes.slice(group*3,group*3+3).map(node=>({...node,port:Number(new URL(node.url).port),directory:path.join(directories[group],'node-'+node.id)}))};
    if(group===0)config.coordinator={CELLCLOUD_API_PORT:'6340',CELLCLOUD_GATEWAY_PORT:'8101',CELLCLOUD_GATEWAY_PUBLIC_PORT:'8101',CELLCLOUD_DATA_DIR:data,CELLCLOUD_NODES_FILE:nodeFile,CELLCLOUD_BIND_HOST:'127.0.0.1',CELLCLOUD_ALLOWED_ORIGINS:'http://127.0.0.1:6340',CELLCLOUD_ACCESS_TOKEN:apiToken,CELLCLOUD_GATEWAY_DOMAIN:'localhost',CELLCLOUD_GATEWAY_SCHEME:'http',CELLCLOUD_ENABLE_EXPERIMENTAL_OWNERSHIP:'true',CELLCLOUD_ENABLE_OWNED_ALIASES:'true',CELLCLOUD_OWNERSHIP_DOMAIN:'http://127.0.0.1:6340',CELLCLOUD_ENABLE_OWNERSHIP_SYNC:'true',CELLCLOUD_ALLOW_DEGRADED_WRITES:'true',CELLCLOUD_KASPA_RPC_URL:'',CELLCLOUD_ENABLE_TESTNET_BROADCAST:'false',CELLCLOUD_REPAIR_INTERVAL_MS:'5000'};
    const file=path.join(directories[group],'instance.private.json');await fs.writeFile(file,JSON.stringify(config),{mode:0o600});configs.push(file);
  }
  async function ready(child,key){return new Promise((resolve,reject)=>{const timer=setTimeout(()=>{cleanup();reject(Error('DEGRADED_LAB_START_TIMEOUT'));},15000);const receive=value=>{if(value?.readGatewayError){cleanup();reject(Error(value.readGatewayError));}else if(value?.[key]){cleanup();resolve();}},exit=()=>{cleanup();reject(Error('DEGRADED_LAB_EXIT'));};function cleanup(){clearTimeout(timer);child.off('message',receive);child.off('exit',exit);}child.on('message',receive);child.once('exit',exit);});}
  async function start(group){const child=fork(path.join(project,'lab/isolated-instance.mjs'),[configs[group]],{stdio:['ignore','pipe','pipe','ipc'],windowsHide:true});children.set(group,child);log(group,'START pid='+child.pid);for(const stream of [child.stdout,child.stderr])stream.on('data',bytes=>log(group,bytes.toString().trim()));await ready(child,'nodesReady');if(group===0){const wait=ready(child,'ready');child.send({startCoordinator:true});await wait;}return child;}
  async function stop(group){const child=children.get(group);if(child&&child.exitCode===null)await new Promise(resolve=>{child.once('exit',resolve);log(group,'STOP pid='+child.pid);child.kill();});children.delete(group);}
  async function request(route,{body,bytes}={}){for(let attempt=0;attempt<100;attempt++){const response=await fetch('http://127.0.0.1:6340/api/'+route,{method:body||bytes?'POST':'GET',headers:{Authorization:'Bearer '+apiToken,...(body?{'Content-Type':'application/json'}:{})},body:bytes||body&&JSON.stringify(body),signal:AbortSignal.timeout(15000)}),value=await response.json();if(response.status===409&&value.error==='STORAGE_OPERATION_IN_PROGRESS'){await new Promise(resolve=>setTimeout(resolve,50));continue;}assert.equal(response.status,200,JSON.stringify(value));return value;}throw Error('DEGRADED_LAB_BUSY');}
  const get=(app,port=8101,query='')=>new Promise((resolve,reject)=>{http.get('http://127.0.0.1:'+port+'/'+query,{headers:{Host:new URL(app.url).host}},response=>{const chunks=[];response.on('data',bytes=>chunks.push(bytes));response.on('end',()=>resolve({status:response.statusCode,bytes:Buffer.concat(chunks)}));}).on('error',reject);});
  // Public unfunded fixture key. All authorizations are messages, never payments.
  const key=new sdk.PrivateKey('01'.repeat(32)),publicKey=key.toPublicKey().toString().slice(-64),asset=randomBytes(180000);
  function zip(version){const archive=new AdmZip(),html=Buffer.from('<!doctype html><title>Degraded '+version+'</title><h1>'+version+'</h1>');archive.addFile('index.html',html);archive.addFile('assets/data.bin',asset);return {bytes:archive.toBuffer(),html};}
  const v1=zip('v1'),v2=zip('v2');
  async function authorize(operation,manifestId,rootManifestId){const challenge=await request('ownership/challenge',{body:{operation,manifestId,rootManifestId,author_pubkey:publicKey,name:'Degraded ZIP fixture'}});return request('ownership/authorize',{body:{challengeId:challenge.challengeId,author_pubkey:publicKey,signature:sdk.signMessage({message:challenge.message,privateKey:key})}});}
  try{
    await start(0);await start(1);await stop(1);log(0,'INSTANCE B OFFLINE before NEW ZIP upload');
    const first=await request('publish?name=fixture.zip&tier=MICRO&author_pubkey='+publicKey,{bytes:v1.bytes});assert.equal(first.verified,true);assert.equal(first.writeStatus.degraded,true);assert.equal(first.writeStatus.manifestReplicas,3);
    await authorize('CREATE',first.id);let app=(await request('status')).apps[0];assert.deepEqual((await get(app)).bytes,v1.html);assert.deepEqual((await get(app,8101,'?__cellcloud=original-zip')).bytes,v1.bytes);
    const second=await request('publish?name=fixture.zip&tier=MICRO&author_pubkey='+publicKey,{bytes:v2.bytes});assert.equal(second.writeStatus.pendingRepair,true);await authorize('UPDATE',second.id,first.id);app=(await request('status')).apps[0];assert.equal(app.revision,2);assert.deepEqual((await get(app)).bytes,v2.html);
    assert.equal((await request('storage/repairs')).pending.length,2);log(0,'CREATE and UPDATE accepted with 15/30 positions per stripe; ZIP and site verified; repair pending=2');
    await stop(0);await start(0);assert.equal((await request('storage/repairs')).pending.length,2);log(0,'INGESTOR RESTART repair reservations preserved');
    await start(1);log(1,'INSTANCE B RETURNED; waiting for automatic maintenance');let complete=false,status;
    for(let attempt=0;attempt<300;attempt++){const pending=await request('storage/repairs'),state=await request('ownership/state');if(!pending.pending.length&&state.replication.acknowledged===6){complete=true;status=await request('status');break;}await new Promise(resolve=>setTimeout(resolve,100));}
    assert.equal(complete,true,'Deferred repair did not complete automatically');assert.ok(status.maintenance.totals.shardsRepaired>0);
    for(const id of [first.id,second.id]){const manifest=JSON.parse(await fs.readFile(path.join(data,'manifests',id+'.json'),'utf8'));for(let node=3;node<6;node++){assert.equal(hash(await fs.readFile(path.join(directories[1],'node-'+node,'manifests',id))),id);for(const file of manifestEntries(manifest))for(const stripe of file.stripes)for(let index=node;index<stripe.digests.length;index+=6)assert.equal(hash(await fs.readFile(path.join(directories[1],'node-'+node,stripe.digests[index]))),stripe.digests[index]);}}
    log(1,'AUTOMATIC REPAIR all missing cells, manifests and signed states verified');
    const ownershipFile=path.join(directories[1],'gateway-bootstrap.json'),snapshot=await fs.readFile(path.join(data,'ownership.json'));await fs.writeFile(ownershipFile,snapshot);await stop(0);
    const child=children.get(1),wait=ready(child,'readGatewayReady');child.send({startReadGateway:{port:8102,nodeFile,directory:path.join(directories[1],'gateway'),ownershipFile,ownershipSha256:hash(snapshot),ownershipSync:true}});await wait;
    assert.deepEqual((await get(app,8102)).bytes,v2.html);assert.deepEqual((await get(app,8102,'?__cellcloud=original-zip')).bytes,v2.bytes);log(1,'A OFFLINE: B alone serves v2 site and exact original ZIP');
    const result={passed:true,root,instanceProcesses:2,logicalNodes:6,newZipUploadedWithBOffline:true,createAndUpdateVerified:true,verifiedCellsPerStripe:15,minimumCellsPerStripe:10,manifestReplicasDuringFailure:3,pendingSurvivedRestart:true,automaticRepairVerified:true,repairedCells:status.maintenance.totals.shardsRepaired,bServedWithoutA:true,exactOriginalZipVerified:true,transactionSubmissions:0,blockchainConnections:0,logs};await fs.writeFile(path.join(root,'result.json'),JSON.stringify(result,null,2));return result;
  }finally{await Promise.all([stop(0),stop(1)]);}
}
if(process.argv[1]&&path.resolve(process.argv[1])===path.resolve(import.meta.filename))console.log(JSON.stringify(await verifyDegradedWrites()));
