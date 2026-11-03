// Real disk + HTTP + six storage processes; no wallet, RPC or payments.
import fs from 'node:fs/promises';
import {createReadStream,createWriteStream} from 'node:fs';
import path from 'node:path';
import {fork} from 'node:child_process';
import {createHash,randomFillSync,randomBytes} from 'node:crypto';
import {crc32} from 'node:zlib';
import http from 'node:http';
import assert from 'node:assert/strict';
import {once} from 'node:events';
const root=path.resolve(import.meta.dirname,'..'),G=1024**3,C=16*1024**2;
const run=path.join(root,'.local/large-file-validation',new Date().toISOString().replace(/[:.]/g,'-'));
await fs.mkdir(run,{recursive:true});
const report={startedAt:new Date().toISOString(),directory:run,tests:[],peakRss:{backend:0,frontend:0,client:0}},children=[];
const env={...process.env,CELLCLOUD_API_PORT:'6340',CELLCLOUD_GATEWAY_PORT:'6341',CELLCLOUD_GATEWAY_PUBLIC_PORT:'6341',CELLCLOUD_FRONTEND_PORT:'6342',CELLCLOUD_NODE_BASE_PORT:'6351',CELLCLOUD_DATA_DIR:path.join(run,'data'),CELLCLOUD_NODES_FILE:'',CELLCLOUD_BIND_HOST:'127.0.0.1',CELLCLOUD_GATEWAY_DOMAIN:'localhost',CELLCLOUD_GATEWAY_SCHEME:'http',CELLCLOUD_ALLOWED_ORIGINS:'http://127.0.0.1:6342',CELLCLOUD_KASPA_RPC_URL:'',CELLCLOUD_ENABLE_TESTNET_BROADCAST:'false',CELLCLOUD_ENABLE_PAID_UPDATES:'false',CELLCLOUD_ENABLE_EXPERIMENTAL_OWNERSHIP:'false',CELLCLOUD_ENABLE_OWNED_ALIASES:'false',CELLCLOUD_ALLOW_DEGRADED_WRITES:'false',CELLCLOUD_NODE_QUOTA_BYTES:String(8*G),CELLCLOUD_REPAIR_INTERVAL_MS:'0',CELLCLOUD_ACCESS_TOKEN:randomBytes(32).toString('hex'),CELLCLOUD_MEMORY_DIAGNOSTICS:'true'};
const log=(...values)=>console.log(new Date().toISOString(),...values);
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const sampler=setInterval(()=>{report.peakRss.client=Math.max(report.peakRss.client,process.memoryUsage().rss);},500).unref();
let backend,frontend;
function launch(file,label){const child=fork(path.join(root,file),[],{env,windowsHide:true,stdio:['ignore','pipe','pipe','ipc']});children.push(child);const output=createWriteStream(path.join(run,label+'.log'),{flags:'a'});child.stdout.pipe(output);child.stderr.pipe(output);child.on('message',message=>{if(message.memory)report.peakRss[label]=Math.max(report.peakRss[label]||0,message.memory.rss);});child.once('exit',()=>output.end());return child;}
async function start(){backend=launch('lab/server.mjs','backend');await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('BACKEND_START_TIMEOUT')),30000);backend.on('message',m=>{if(m.ready){clearTimeout(timer);resolve();}});backend.once('exit',code=>{clearTimeout(timer);reject(Error('BACKEND_EXIT_'+code));});});frontend=launch('serve.mjs','frontend');for(let i=0;i<100;i++){try{await api('status');return;}catch{await delay(200);}}throw Error('FRONTEND_START_TIMEOUT');}
async function stop(){for(const child of [frontend,backend]){if(!child||child.exitCode!==null)continue;const exited=once(child,'exit');child.disconnect();await exited;}}
async function api(route,data,bytes){const response=await fetch('http://127.0.0.1:6342/api/'+route,{method:data!==undefined||bytes?'POST':'GET',headers:{Authorization:'Bearer '+env.CELLCLOUD_ACCESS_TOKEN,'Content-Type':bytes?'application/octet-stream':'application/json'},body:bytes|| (data===undefined?undefined:JSON.stringify(data)),signal:AbortSignal.timeout(120000)});const value=await response.json();if(!response.ok)throw Error(value.error||'HTTP_'+response.status);return value;}
async function write(handle,bytes,position){let at=0;while(at<bytes.length){const result=await handle.write(bytes,at,bytes.length-at,position+at);if(!result.bytesWritten)throw Error('WRITE_FAILED');at+=result.bytesWritten;}}
async function samples(){
 const raw=path.join(run,'real-5GiB.bin'),zip=path.join(run,'real-site-3GiB.zip'),handle=await fs.open(raw,'w'),digest=createHash('sha256'),buffer=Buffer.allocUnsafe(C);let prefixHash;
 log('Generating 5 GiB of random, non-sparse bytes');
 try{for(let offset=0;offset<5*G;offset+=C){randomFillSync(buffer);await write(handle,buffer,offset);digest.update(buffer);if(offset+C===3*G)prefixHash=digest.copy().digest('hex');}}finally{await handle.close();}
 const rawHash=digest.digest('hex'),html=Buffer.from('<!doctype html><html lang="en"><title>3 GiB verified app</title><h1>Large upload works</h1><a href="assets/world.bin">Resource</a></html>');
 const z=await fs.open(zip,'w'),central=[],zipDigest=createHash('sha256');let position=0;
 const emit=async b=>{await write(z,b,position);position+=b.length;zipDigest.update(b);};
 async function entry(name,length,stream){const filename=Buffer.from(name),offset=position,local=Buffer.alloc(30);local.writeUInt32LE(0x04034b50);local.writeUInt16LE(20,4);local.writeUInt16LE(0x808,6);local.writeUInt16LE(filename.length,26);await emit(local);await emit(filename);let crc=0,read=0;for await(const bytes of stream){read+=bytes.length;crc=crc32(bytes,crc);await emit(bytes);}assert.equal(read,length);const descriptor=Buffer.alloc(16);descriptor.writeUInt32LE(0x08074b50);descriptor.writeUInt32LE(crc,4);descriptor.writeUInt32LE(length,8);descriptor.writeUInt32LE(length,12);await emit(descriptor);const cd=Buffer.alloc(46);cd.writeUInt32LE(0x02014b50);cd.writeUInt16LE(20,4);cd.writeUInt16LE(20,6);cd.writeUInt16LE(0x808,8);cd.writeUInt32LE(crc,16);cd.writeUInt32LE(length,20);cd.writeUInt32LE(length,24);cd.writeUInt16LE(filename.length,28);cd.writeUInt32LE(offset,42);central.push(Buffer.concat([cd,filename]));}
 const resourceBytes=3*G-4096,resourceDigest=createHash('sha256');
 async function* resource(){for await(const b of createReadStream(raw,{start:0,end:resourceBytes-1,highWaterMark:C})){resourceDigest.update(b);yield b;}}
 log('Building a real 3 GiB ZIP with index.html and a large binary resource');
 try{await entry('index.html',html.length,[html]);await entry('assets/world.bin',resourceBytes,resource());const cdOffset=position;for(const cd of central)await emit(cd);const cdLength=position-cdOffset,commentBytes=3*G-position-22;assert.ok(commentBytes>=0&&commentBytes<=65535);const end=Buffer.alloc(22+commentBytes);end.writeUInt32LE(0x06054b50);end.writeUInt16LE(2,8);end.writeUInt16LE(2,10);end.writeUInt32LE(cdLength,12);end.writeUInt32LE(cdOffset,16);end.writeUInt16LE(commentBytes,20);await emit(end);assert.equal(position,3*G);}finally{await z.close();}
 return {raw,zip,rawHash,prefixHash,zipHash:zipDigest.digest('hex'),resourceHash:resourceDigest.digest('hex'),resourceBytes,html};
}
async function upload(file,name,size,{restart=false}={}){
 const started=Date.now(),session=await api('uploads/start',{name,size,fingerprint:sha(Buffer.from(name+size+run))}),handle=await fs.open(file,'r');let restarts=0;
 log('Uploading',name,size,'bytes');
 try{for(let index=0;index<Math.ceil(size/C);index++){const length=Math.min(C,size-index*C),bytes=Buffer.allocUnsafe(length);let at=0;while(at<length){const r=await handle.read(bytes,at,length-at,index*C+at);if(!r.bytesRead)throw Error('SOURCE_TRUNCATED');at+=r.bytesRead;}const hash=sha(bytes),route=`uploads/chunk?id=${session.id}&index=${index}&sha256=${hash}`;await api(route,undefined,bytes);if(index===0){await api(route,undefined,bytes);const changed=Buffer.from(bytes);changed[0]^=1;await assert.rejects(()=>api(`uploads/chunk?id=${session.id}&index=0&sha256=${sha(changed)}`,undefined,changed),/UPLOAD_CHUNK_CONFLICT/);}if(restart&&index===3){await stop();await start();const resumed=await api('uploads/status?id='+session.id);assert.equal(Object.keys(resumed.chunks).length,4);assert.equal(resumed.chunks[3],hash);restarts++;log('Process restart: four chunks retained; continuing without resending');}if(index%32===0)log(name,'transport',Math.round((index+1)*C/size*100)+'%');}}finally{await handle.close();}
 const metadata=await api('uploads/inspect',{id:session.id});assert.equal(metadata.sizeBytes,size);assert.equal(metadata.recommendedTier,'ENTERPRISE_PLUS');await api('uploads/finish',{id:session.id,tier:'ENTERPRISE_PLUS'});let last=0;
 for(;;){const status=await api('uploads/status?id='+session.id);if(status.state==='FAILED')throw Error(status.error);if(status.state==='COMPLETE'){assert.equal(status.result.verified,true);assert.equal(status.result.sizeBytes,size);log(name,'published and reconstructed',Math.round((Date.now()-started)/1000)+'s');return {name,size,result:status.result,seconds:(Date.now()-started)/1000,restarts,duplicateChunkChecked:true};}if(Date.now()-last>20000){log(name,'encoding',Math.round(status.processed/status.workBytes*100)+'%');last=Date.now();}await delay(1500);}
}
async function gateway(id,route,{expectedHash,expectedBytes,range,expectedText}={}){
 const started=Date.now(),digest=createHash('sha256');let bytes=0,text='';
 const response=await new Promise((resolve,reject)=>{const req=http.get({hostname:'127.0.0.1',port:6341,path:route,headers:{Host:id.slice(0,32)+'.localhost:6341',...(range?{Range:range}:{})}},resolve);req.on('error',reject);req.setTimeout(120000,()=>req.destroy(Error('GATEWAY_TIMEOUT')));});assert.equal(response.statusCode,range?206:200);
 for await(const b of response){digest.update(b);bytes+=b.length;if(expectedText!==undefined)text+=b.toString();}assert.equal(bytes,expectedBytes);const actualHash=digest.digest('hex');if(expectedHash)assert.equal(actualHash,expectedHash);if(expectedText!==undefined)assert.equal(text,expectedText);return {route,bytes,sha256:actualHash,seconds:(Date.now()-started)/1000};
}
try{
 const input=await samples();await start();
 const app=await upload(input.zip,'real-site-3GiB.zip',3*G,{restart:true});app.reads=[];app.reads.push(await gateway(app.result.id,'/',{expectedBytes:input.html.length,expectedText:input.html.toString()}));app.reads.push(await gateway(app.result.id,'/assets/world.bin',{expectedBytes:input.resourceBytes,expectedHash:input.resourceHash}));app.reads.push(await gateway(app.result.id,'/?__cellcloud=original-zip',{expectedBytes:3*G,expectedHash:input.zipHash}));report.tests.push(app);
 const raw=await upload(input.raw,'real-5GiB.bin',5*G);raw.reads=[];raw.reads.push(await gateway(raw.result.id,'/real-5GiB.bin',{expectedBytes:5*G,expectedHash:input.rawHash}));const h=await fs.open(input.raw,'r'),slice=Buffer.alloc(2001);await h.read(slice,0,slice.length,1310000);await h.close();raw.reads.push(await gateway(raw.result.id,'/real-5GiB.bin',{range:'bytes=1310000-1312000',expectedBytes:slice.length,expectedHash:sha(slice)}));report.tests.push(raw);
 report.passed=true;report.finishedAt=new Date().toISOString();log('PASS: 3 GiB ZIP and 5 GiB raw file, full reconstruction hashes, range, restart and idempotence');
}catch(error){report.passed=false;report.error=error.stack;console.error(error);process.exitCode=1;}finally{clearInterval(sampler);await stop().catch(()=>{});for(const child of children)if(child.exitCode===null)child.kill();await fs.mkdir(path.join(root,'.local/review'),{recursive:true});await fs.writeFile(path.join(root,'.local/review/large-upload-results.json'),JSON.stringify(report,null,2));log('Report saved; peak RSS MiB',Object.fromEntries(Object.entries(report.peakRss).map(([k,v])=>[k,Math.round(v/1024**2)])));}
