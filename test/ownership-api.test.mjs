import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fork} from 'node:child_process';
import {randomBytes} from 'node:crypto';
import {sdk} from '../lab/kaspa/payment.mjs';
test('experimental ownership API inherits authentication, binds creation/update and survives restart without enabling payment',async()=>{
  const parent=path.join(import.meta.dirname,'../lab/.local');await fs.mkdir(parent,{recursive:true});const dir=await fs.mkdtemp(path.join(parent,'ownership-api-')),token=randomBytes(32).toString('hex'),key=new sdk.PrivateKey('01'.repeat(32)),pub=key.toPublicKey().toString().slice(-64);
  const base='http://127.0.0.1:5980',headers={Authorization:'Bearer '+token};let child;
  const launch=async()=>{child=fork(new URL('./fixtures/ownership-maintenance-server.mjs',import.meta.url),[],{stdio:['ignore','pipe','pipe','ipc'],env:{...process.env,CELLCLOUD_DATA_DIR:dir,CELLCLOUD_API_PORT:'5980',CELLCLOUD_GATEWAY_PORT:'5981',CELLCLOUD_NODE_BASE_PORT:'5991',CELLCLOUD_GATEWAY_PUBLIC_PORT:'5981',CELLCLOUD_BIND_HOST:'127.0.0.1',CELLCLOUD_ACCESS_TOKEN:token,CELLCLOUD_ALLOWED_ORIGINS:base,CELLCLOUD_KASPA_RPC_URL:'',CELLCLOUD_ENABLE_TESTNET_BROADCAST:'false',CELLCLOUD_ENABLE_EXPERIMENTAL_OWNERSHIP:'true',CELLCLOUD_OWNERSHIP_DOMAIN:base,CELLCLOUD_REPAIR_INTERVAL_MS:'5000'}});let logs='';child.stdout.on('data',b=>logs+=b);child.stderr.on('data',b=>logs+=b);await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error(logs||'START_TIMEOUT')),15000);child.once('message',()=>{clearTimeout(timer);resolve();});child.once('exit',()=>{clearTimeout(timer);reject(Error(logs));});});};
  const maintenance=running=>new Promise(resolve=>{child.once('message',message=>{assert.equal(message.maintenanceRunning,running);resolve();});child.send({maintenanceRunning:running});});
  const stop=async()=>{if(child?.exitCode===null)await new Promise(resolve=>{child.once('exit',resolve);child.kill();});};
  const request=async(route,data)=>{const response=await fetch(base+'/api/'+route,{headers,method:data===undefined?'GET':'POST',body:data===undefined?undefined:JSON.stringify(data)});return {status:response.status,data:await response.json()};};
  const publish=async(content,author)=>{const response=await fetch(base+'/api/publish?name=index.html&tier=MICRO'+(author?'&author_pubkey='+author:''),{method:'POST',headers,body:content});const data=await response.json();assert.equal(response.status,200,JSON.stringify(data));return data.id;};
  const proof=challenge=>({challengeId:challenge.challengeId,author_pubkey:pub,signature:sdk.signMessage({message:challenge.message,privateKey:key})});
  try{
    await launch();assert.equal((await fetch(base+'/api/ownership/state')).status,401);
    const legacy=await publish('<h1>legacy</h1>');assert.equal((await request('ownership/challenge',{operation:'CREATE',manifestId:legacy,author_pubkey:pub})).status,400);
    const id=await publish('<h1>author</h1>',pub);await maintenance(true);
    assert.equal((await fetch(base+'/api/ownership/challenge',{method:'POST',body:'{}'})).status,401);
    const challenge=await request('ownership/challenge',{operation:'CREATE',manifestId:id,author_pubkey:pub});assert.equal(challenge.status,200);
    const created=await request('ownership/authorize',proof(challenge.data));assert.equal(created.status,200);assert.equal(created.data.cryptographicOwnershipVerified,true);assert.equal(created.data.stableAliasChanged,false);
    // A foreground request reserves the slot and waits instead of failing
    // because an automatic audit happens to be running. A second writer must
    // still be rejected before any operation is performed.
    const pendingInspect=request('inspect',{});let reserved=false;
    for(let attempt=0;attempt<100;attempt++){
      if((await request('status')).data.foregroundBusy){reserved=true;break;}
    }
    assert.equal(reserved,true);
    const contender=await request('inspect',{});assert.equal(contender.status,409);assert.equal(contender.data.error,'STORAGE_OPERATION_IN_PROGRESS');
    await maintenance(false);
    assert.equal((await pendingInspect).status,200);
    const next=await publish('<h1>updated</h1>',pub),update=await request('ownership/challenge',{operation:'UPDATE',rootManifestId:id,manifestId:next,author_pubkey:pub});
    assert.equal((await request('ownership/authorize',{...proof(update.data),signature:'00'.repeat(64)})).status,400);
    const accepted=await request('ownership/authorize',proof(update.data));assert.equal(accepted.status,200,JSON.stringify(accepted.data));assert.equal(accepted.data.revision,2);assert.equal(accepted.data.paymentEnabled,false);
    assert.equal((await request('ownership/authorize',proof(update.data))).status,400);
    await stop();await launch();const state=await request('ownership/state');assert.equal(state.data.records,2);assert.equal(state.data.roots[0].currentManifestId,next);
    const config=await request('kaspa/config');assert.equal(config.data.updatePaymentsEnabled,false);assert.equal(config.data.broadcastEnabled,false);
  }finally{await stop();}
});
