import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import {createGatewayFailover} from '../lab/lib/gateway-failover.mjs';
import {startReadGateway} from '../lab/lib/read-gateway.mjs';

const digest='ab'.repeat(32),old='cd'.repeat(32);
const listen=server=>new Promise(resolve=>server.listen(0,'127.0.0.1',()=>resolve('http://127.0.0.1:'+server.address().port)));
const close=server=>new Promise(resolve=>{server.closeAllConnections();server.close(resolve);});
const request=(origin,{method='GET',target='/',range}={})=>new Promise((resolve,reject)=>{const req=http.request(origin+target,{method,headers:{Host:'app-owned-test.localhost',...(range?{Range:range}:{})}},res=>{const chunks=[];res.on('data',b=>chunks.push(b));res.on('end',()=>resolve({status:res.statusCode,headers:res.headers,body:Buffer.concat(chunks).toString()}));});req.on('error',reject);req.end();});

test('gateway router preserves host, HEAD and range, retries failures only for reads, and rejects stale replicas',async()=>{
  let mode='healthy',bHash=digest,bCalls=0;const events=[];
  const a=http.createServer((req,res)=>{assert.equal(req.headers.host,'app-owned-test.localhost');if(mode==='timeout')return;if(mode==='offline'){res.writeHead(503).end();return;}res.writeHead(200,{'X-CellCloud-Manifest':digest});res.end(req.method==='HEAD'?undefined:'current');});
  const b=http.createServer((req,res)=>{bCalls++;assert.equal(req.headers.host,'app-owned-test.localhost');res.writeHead(req.headers.range?206:200,{'X-CellCloud-Manifest':bHash,...(req.headers.range?{'Content-Range':'bytes 0-2/7'}:{})});res.end(req.method==='HEAD'?undefined:req.headers.range?'cur':'current');});
  const upstreams=[await listen(a),await listen(b)],router=createGatewayFailover({upstreams,expectedManifest:host=>host==='app-owned-test.localhost'?digest:null,timeoutMs:100,onAttempt:e=>events.push(e)}),origin=await listen(router);
  try{
    assert.equal((await request(origin)).headers['x-cellcloud-gateway'],'A');assert.equal(bCalls,0);
    mode='offline';let r=await request(origin);assert.equal(r.status,200);assert.equal(r.body,'current');assert.equal(r.headers['x-cellcloud-gateway'],'B');
    assert.equal((await request(origin,{method:'HEAD'})).body,'');r=await request(origin,{range:'bytes=0-2'});assert.equal(r.status,206);assert.equal(r.body,'cur');assert.equal(r.headers['content-range'],'bytes 0-2/7');
    const calls=bCalls;assert.equal((await request(origin,{method:'POST'})).status,405);assert.equal(bCalls,calls);
    mode='timeout';assert.equal((await request(origin)).headers['x-cellcloud-gateway'],'B');
    bHash=old;r=await request(origin);assert.equal(r.status,503);assert.equal(r.headers['x-cellcloud-error'],'VERSION_CONSISTENCY_ERROR');assert.ok(events.some(e=>e.error==='STALE_GATEWAY_VERSION'));
    await close(b);r=await request(origin);assert.equal(r.status,503);assert.equal(r.headers['x-cellcloud-error'],'NO_VERIFIED_GATEWAY');
  }finally{await Promise.all([close(router),close(a),b.listening?close(b):undefined]);}
});

test('read gateway rejects an untrusted snapshot before starting HTTP or contacting nodes',async()=>{
  const parent=path.resolve('lab/.local');await fs.mkdir(parent,{recursive:true});const directory=await fs.mkdtemp(path.join(parent,'gateway-snapshot-')),ownershipFile=path.join(directory,'ownership.json');await fs.writeFile(ownershipFile,'{}');
  await assert.rejects(()=>startReadGateway({port:8002,directory,nodeFile:'missing',ownershipFile,ownershipSha256:digest}),/SNAPSHOT_HASH_MISMATCH/);
  assert.throws(()=>createGatewayFailover({upstreams:['https://example.com','http://127.0.0.1:8002'],expectedManifest:()=>digest}),/LOCAL_GATEWAY/);
});
