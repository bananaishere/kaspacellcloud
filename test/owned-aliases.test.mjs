import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import http from 'node:http';
import {fork} from 'node:child_process';
import {randomBytes} from 'node:crypto';
import {sdk} from '../lab/kaspa/payment.mjs';
import {createBackup,restoreBackup} from '../lab/lib/backup.mjs';

test('owned stable URLs require owner signatures, keep legacy URLs read-only, support rollback and survive a restored backup',async()=>{
  const parent=path.join(import.meta.dirname,'../lab/.local');await fs.mkdir(parent,{recursive:true});const temporary=await fs.mkdtemp(path.join(parent,'owned-alias-'));let dataDir=path.join(temporary,'live'),child;
  const base='http://127.0.0.1:6050',token=randomBytes(32).toString('hex'),headers={Authorization:'Bearer '+token},key=new sdk.PrivateKey('01'.repeat(32)),other=new sdk.PrivateKey('02'.repeat(32)),pub=key.toPublicKey().toString().slice(-64);
  async function launch(enabled){
    child=fork(new URL('../lab/server.mjs',import.meta.url),[],{stdio:['ignore','pipe','pipe','ipc'],env:{...process.env,CELLCLOUD_DATA_DIR:dataDir,CELLCLOUD_API_PORT:'6050',CELLCLOUD_GATEWAY_PORT:'6051',CELLCLOUD_NODE_BASE_PORT:'6061',CELLCLOUD_GATEWAY_PUBLIC_PORT:'6051',CELLCLOUD_BIND_HOST:'127.0.0.1',CELLCLOUD_ACCESS_TOKEN:token,CELLCLOUD_ALLOWED_ORIGINS:base,CELLCLOUD_KASPA_RPC_URL:'',CELLCLOUD_ENABLE_TESTNET_BROADCAST:'false',CELLCLOUD_REPAIR_INTERVAL_MS:'0',CELLCLOUD_ENABLE_EXPERIMENTAL_OWNERSHIP:'true',CELLCLOUD_ENABLE_OWNED_ALIASES:String(enabled),CELLCLOUD_OWNERSHIP_DOMAIN:base}});
    let logs='';child.stdout.on('data',b=>logs+=b);child.stderr.on('data',b=>logs+=b);
    await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error(logs||'START_TIMEOUT')),15000);child.once('message',()=>{clearTimeout(timer);resolve();});child.once('exit',()=>{clearTimeout(timer);reject(Error(logs));});});
  }
  async function stop(){if(child?.exitCode===null)await new Promise(resolve=>{child.once('exit',resolve);child.kill();});}
  async function request(route,body){const r=await fetch(base+'/api/'+route,{headers,method:body===undefined?'GET':'POST',body:body===undefined?undefined:JSON.stringify(body)});return {status:r.status,data:await r.json()};}
  async function publish(content,author){const r=await fetch(base+'/api/publish?name=index.html&tier=MICRO'+(author?'&author_pubkey='+author:''),{method:'POST',headers,body:content});const result=await r.json();assert.equal(r.status,200,JSON.stringify(result));return result.id;}
  const proof=(challenge,signer=key)=>({challengeId:challenge.challengeId,author_pubkey:pub,signature:sdk.signMessage({message:challenge.message,privateKey:signer})});
  const read=app=>new Promise((resolve,reject)=>{http.get('http://127.0.0.1:6051/',{headers:{Host:new URL(app.url).host}},response=>{let text='';response.on('data',b=>text+=b);response.on('end',()=>resolve({status:response.statusCode,text}));}).on('error',reject);});
  try{
    await launch(false);const legacy=await publish('<h1>legacy</h1>');const old=(await request('version',{deploymentId:legacy,name:'Legacy app'})).data;await stop();
    await launch(true);assert.equal((await request('version',{appId:old.id,deploymentId:legacy})).status,400);assert.equal((await read(old)).text,'<h1>legacy</h1>');
    const first=await publish('<h1>owner v1</h1>',pub),next=await publish('<h1>owner v2</h1>',pub);
    assert.equal((await request('ownership/challenge',{operation:'CREATE',manifestId:first,author_pubkey:pub})).status,400);
    const create=(await request('ownership/challenge',{operation:'CREATE',manifestId:first,author_pubkey:pub,name:'Signed app'})).data;
    assert.equal(create.version,2);assert.equal(create.appId,'owned-'+first.slice(0,48));assert.equal(create.name,'Signed app');
    assert.equal((await request('ownership/authorize',proof(create,other))).status,400);
    const created=await request('ownership/authorize',proof(create));assert.equal(created.status,200);assert.equal(created.data.stableAliasChanged,true);assert.equal(created.data.paymentEnabled,false);
    let status=(await request('status')).data,app=status.apps.find(a=>a.id===create.appId);assert.equal(app.ownershipVerified,true);assert.equal(status.apps.find(a=>a.id===old.id).legacyReadOnly,true);assert.equal((await read(app)).text,'<h1>owner v1</h1>');
    assert.equal((await request('version',{appId:app.id,deploymentId:next})).status,400);
    const updateArgs={operation:'UPDATE',rootManifestId:first,manifestId:next,author_pubkey:pub};
    assert.equal((await request('ownership/challenge',{...updateArgs,name:'Hijacked name'})).status,400);
    const a=(await request('ownership/challenge',updateArgs)).data,b=(await request('ownership/challenge',updateArgs)).data;
    assert.equal((await request('ownership/authorize',proof(a))).status,200);assert.equal((await request('ownership/authorize',proof(b))).status,400);assert.equal((await read(app)).text,'<h1>owner v2</h1>');
    const rollback=(await request('ownership/challenge',{...updateArgs,manifestId:first})).data;assert.equal((await request('ownership/authorize',proof(rollback))).status,200);assert.equal((await read(app)).text,'<h1>owner v1</h1>');
    await stop();const backup=path.join(temporary,'backup');await createBackup(dataDir,backup);dataDir=path.join(temporary,'restored');await restoreBackup(backup,dataDir);await launch(true);
    status=(await request('status')).data;const restored=status.apps.find(item=>item.id===app.id);assert.equal(restored.current,first);assert.equal(restored.revision,3);assert.equal(restored.url,app.url);assert.equal((await read(restored)).text,'<h1>owner v1</h1>');assert.equal((await read(old)).text,'<h1>legacy</h1>');assert.equal((await request('ownership/authorize',proof(rollback))).status,400);
    const config=(await request('kaspa/config')).data;assert.equal(config.broadcastEnabled,false);assert.equal(config.updatePaymentsEnabled,false);
  }finally{await stop();}
});
