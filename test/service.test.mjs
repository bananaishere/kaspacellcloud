import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fork } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import http from 'node:http';
import { randomBytes } from 'node:crypto';
import AdmZip from 'adm-zip';
test('private backend: authorization, CORS, publish, stable update/rollback and immutable versions',async()=>{
  const parent=path.join(import.meta.dirname,'../lab/.local');await fs.mkdir(parent,{recursive:true});
  const dir=await fs.mkdtemp(path.join(parent,'api-test-')),token=randomBytes(32).toString('hex');
  const launch=()=>fork(new URL('../lab/server.mjs',import.meta.url),[],{stdio:['ignore','pipe','pipe','ipc'],env:{...process.env,CELLCLOUD_DATA_DIR:dir,CELLCLOUD_API_PORT:'5440',CELLCLOUD_GATEWAY_PORT:'5441',CELLCLOUD_NODE_BASE_PORT:'5451',CELLCLOUD_GATEWAY_PUBLIC_PORT:'5441',CELLCLOUD_BIND_HOST:'127.0.0.1',CELLCLOUD_ACCESS_TOKEN:token,CELLCLOUD_ALLOWED_ORIGINS:'https://cellcloud.example'}});
  let child=launch(),logs='';
  const capture=()=>{child.stdout.on('data',b=>{logs+=b;});child.stderr.on('data',b=>{logs+=b;});};capture();
  const base='http://127.0.0.1:5440',headers={Authorization:'Bearer '+token};
  const post=async(route,data)=>{const r=await fetch(base+'/api/'+route,{method:'POST',headers,body:typeof data==='string'?data:JSON.stringify(data)});const result=await r.json();assert.equal(r.status,200,JSON.stringify(result));return result;};
  const getSite=deployment=>new Promise((resolve,reject)=>{http.get('http://127.0.0.1:5441/',{headers:{Host:new URL(deployment.url).host}},r=>{const chunks=[];r.on('data',b=>chunks.push(b));r.on('end',()=>resolve({status:r.statusCode,text:Buffer.concat(chunks).toString()}));}).on('error',reject);});
  try{
    for(let i=0;i<100&&!logs.includes('CellCloud backend:');i++){if(child.exitCode!==null)throw Error(logs);await new Promise(r=>setTimeout(r,50));}
    assert.match(logs,/CellCloud backend:/);
    let r=await fetch(base+'/api/status');assert.equal(r.status,401);
    r=await fetch(base+'/api/status',{headers:{Authorization:'Bearer wrong'}});assert.equal(r.status,401);
    r=await fetch(base+'/api/status',{headers});assert.equal((await r.json()).paymentsEnabled,false);
    r=await fetch(base+'/api/kaspa/config',{headers});const kaspaConfig=await r.json();assert.equal(kaspaConfig.rpcConfigured,false);assert.equal(kaspaConfig.broadcastEnabled,false);
    r=await fetch(base+'/api/kaspa/broadcast',{method:'POST',headers,body:'{}'});assert.equal(r.status,404);
    r=await fetch(base+'/api/status',{headers:{...headers,Origin:'https://attacker.example'}});assert.equal(r.status,403);
    r=await fetch(base+'/api/publish',{method:'OPTIONS',headers:{Origin:'https://cellcloud.example','Access-Control-Request-Headers':'authorization,content-type'}});assert.equal(r.status,204);assert.equal(r.headers.get('access-control-allow-origin'),'https://cellcloud.example');
    const inspectionZip=new AdmZip();inspectionZip.addFile('index.html',Buffer.alloc(6*1024*1024,32));const inspectionBytes=inspectionZip.toBuffer();
    r=await fetch(base+'/api/inspect?name=app.zip',{method:'POST',headers,body:inspectionBytes});assert.equal(r.status,200);const inspection=await r.json();assert.equal(inspection.recommendedTier,'STANDARD');assert.equal(inspection.sizeBytes,6*1024*1024);
    assert.equal((await (await fetch(base+'/api/status',{headers})).json()).deployments.length,0);
    r=await fetch(base+'/api/publish?name=app.zip&tier=MICRO',{method:'POST',headers,body:inspectionBytes});assert.equal(r.status,400);assert.equal((await r.json()).error,'PLAN_SIZE_EXCEEDED');
    const v1=await post('publish?name=index.html&tier=MICRO','<!doctype html><title>v1</title>ONE');
    assert.equal(v1.verified,true);assert.equal(v1.merkleRoots[0].length,64);
    const app=await post('version',{name:'Arcade',deploymentId:v1.id});assert.match((await getSite(app)).text,/ONE/);
    const v2=await post('publish?name=index.html&tier=MICRO','<!doctype html><title>v2</title>TWO');
    await post('version',{appId:app.id,deploymentId:v2.id});assert.match((await getSite(app)).text,/TWO/);assert.match((await getSite(v1)).text,/ONE/);
    await post('version',{appId:app.id,deploymentId:v1.id});assert.match((await getSite(app)).text,/ONE/);assert.match((await getSite(v2)).text,/TWO/);
    r=await fetch(base+'/api/version',{method:'POST',body:JSON.stringify({appId:app.id,deploymentId:v2.id})});assert.equal(r.status,401);
    r=await fetch(base+'/api/publish?name=index.html&tier=INVALID',{method:'POST',headers,body:'x'});assert.equal(r.status,400);
    r=await fetch(base+'/api/publish?name=index.html&tier=MICRO',{method:'POST',headers,body:Buffer.alloc(5*1024*1024+1,1)});assert.equal(r.status,400);assert.equal((await r.json()).error,'PLAN_SIZE_EXCEEDED');
    const saved=JSON.parse(await fs.readFile(path.join(dir,'versions.json'),'utf8'));assert.equal(saved[0].current,v1.id);assert.equal(saved[0].history.length,3);
    await new Promise(resolve=>{child.once('exit',resolve);child.kill();});
    logs='';child=launch();capture();
    for(let i=0;i<100&&!logs.includes('CellCloud backend:');i++){if(child.exitCode!==null)throw Error(logs);await new Promise(r=>setTimeout(r,50));}
    assert.match(logs,/CellCloud backend:/);
    r=await fetch(base+'/api/status',{headers});const restarted=await r.json();
    assert.equal(restarted.apps[0].current,v1.id);assert.equal(restarted.deployments.length,2);
    assert.match((await getSite(app)).text,/ONE/);assert.match((await getSite(v2)).text,/TWO/);
  }finally{if(child.exitCode===null)await new Promise(resolve=>{child.once('exit',resolve);child.kill();});}
});
