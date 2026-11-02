import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import http from 'node:http';
import {fork} from 'node:child_process';
import AdmZip from 'adm-zip';
import {createBackup,restoreBackup} from '../lab/lib/backup.mjs';
import {hash} from '../lab/lib/integrity.mjs';

test('Drive ZIP keeps exact original bytes, serves generic files safely and survives four node failures, restart and backup restore',async()=>{
  const parent=path.join(import.meta.dirname,'../lab/.local');await fs.mkdir(parent,{recursive:true});const temp=await fs.mkdtemp(path.join(parent,'drive-api-'));let dataDir=path.join(temp,'live'),child;
  const base='http://127.0.0.1:6120';
  async function start(){child=fork(new URL('../lab/server.mjs',import.meta.url),[],{stdio:['ignore','pipe','pipe','ipc'],env:{...process.env,CELLCLOUD_DATA_DIR:dataDir,CELLCLOUD_API_PORT:'6120',CELLCLOUD_GATEWAY_PORT:'6121',CELLCLOUD_NODE_BASE_PORT:'6131',CELLCLOUD_GATEWAY_PUBLIC_PORT:'6121',CELLCLOUD_BIND_HOST:'127.0.0.1',CELLCLOUD_ACCESS_TOKEN:'',CELLCLOUD_ALLOWED_ORIGINS:base,CELLCLOUD_NODES_FILE:'',CELLCLOUD_KASPA_RPC_URL:'',CELLCLOUD_ENABLE_TESTNET_BROADCAST:'false',CELLCLOUD_ENABLE_EXPERIMENTAL_OWNERSHIP:'false',CELLCLOUD_ENABLE_OWNED_ALIASES:'false',CELLCLOUD_REPAIR_INTERVAL_MS:'0'}});let logs='';child.stdout.on('data',b=>logs+=b);child.stderr.on('data',b=>logs+=b);await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error(logs||'START_TIMEOUT')),15000);child.once('message',()=>{clearTimeout(timer);resolve();});child.once('exit',()=>{clearTimeout(timer);reject(Error(logs));});});}
  async function stop(){if(child?.exitCode===null)await new Promise(resolve=>{child.once('exit',resolve);child.kill();});}
  async function post(route,body){const r=await fetch(base+'/api/'+route,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});assert.equal(r.status,200,await r.clone().text());return r.json();}
  async function publish(name,bytes){const r=await fetch(base+'/api/publish?name='+encodeURIComponent(name)+'&tier=MICRO',{method:'POST',body:bytes});assert.equal(r.status,200,await r.clone().text());return r.json();}
  function get(item,url='/',method='GET',extra={}){return new Promise((resolve,reject)=>{const req=http.request('http://127.0.0.1:6121'+url,{method,headers:{Host:new URL(item.url).host,...extra}},r=>{const chunks=[];r.on('data',b=>chunks.push(b));r.on('end',()=>resolve({status:r.statusCode,headers:r.headers,bytes:Buffer.concat(chunks)}));});req.on('error',reject);req.end();});}
  try{
    await start();const image=await fs.readFile(new URL('../public/logo-color.png',import.meta.url)),pdf=Buffer.from('%PDF-1.7\nfixture\n%%EOF'),note=Buffer.from('notas verificáveis\n'),zip=new AdmZip();
    zip.addFile('foto.png',image);zip.addFile('relatório.pdf',pdf);zip.addFile('pasta/notas.txt',note);zip.addFile('backup.bin',Buffer.from([0,255,1,9]));zip.addFile('<img src=x onerror=alert(1)>.txt',Buffer.from('safe'));zip.addZipComment('Preserve this exact original comment and ZIP metadata');
    const original=zip.toBuffer(),drive=await publish('documentos.zip',original);assert.equal(drive.mode,'drive');assert.equal(drive.hasOriginalArchive,true);
    const root=await get(drive);assert.equal(root.status,200);assert.match(root.bytes.toString(),/CELLCLOUD \/ DRIVE MODE/);assert.match(root.bytes.toString(),/Descarregar Ficheiro ZIP Original/);assert.match(root.bytes.toString(),/&lt;img src=x onerror=alert\(1\)&gt;/);assert.doesNotMatch(root.bytes.toString(),/<img src=x/);
    const english=await get(drive,'/?lang=en');assert.match(english.bytes.toString(),/<html lang="en">/);assert.match(english.bytes.toString(),/Download Original ZIP File/);assert.match(english.bytes.toString(),/relatório.pdf/);
    const raw=await get(drive,'/?__cellcloud=original-zip');assert.equal(raw.status,200);assert.deepEqual(raw.bytes,original);assert.match(raw.headers['content-disposition'],/attachment/);assert.equal(raw.headers['x-cellcloud-sha256'],hash(original));
    const head=await get(drive,'/?__cellcloud=original-zip','HEAD');assert.equal(Number(head.headers['content-length']),original.length);assert.equal(head.bytes.length,0);
    assert.deepEqual((await get(drive,'/foto.png')).bytes,image);assert.equal((await get(drive,'/relat%C3%B3rio.pdf')).headers['content-type'],'application/pdf');assert.deepEqual((await get(drive,'/pasta/notas.txt')).bytes,note);
    assert.match((await get(drive,'/backup.bin')).headers['content-disposition'],/attachment/);
    const partial=await get(drive,'/foto.png','GET',{Range:'bytes=1-4'});assert.equal(partial.status,206);assert.deepEqual(partial.bytes,image.subarray(1,5));assert.equal((await get(drive,'/foto.png','GET',{Range:'bytes=999999-'})).status,416);
    const verified=await post('verify',{id:drive.id});assert.equal(verified.originalArchiveVerified,true);assert.equal(verified.files.length,5);
    const webZip=new AdmZip(),html=Buffer.from('<h1>Web mode preserved</h1>');webZip.addFile('index.html',html);webZip.addFile('style.css',Buffer.from('body{color:teal}'));const webRaw=webZip.toBuffer(),web=await publish('web.zip',webRaw);assert.equal(web.mode,'web');assert.deepEqual((await get(web)).bytes,html);assert.deepEqual((await get(web,'/?__cellcloud=original-zip')).bytes,webRaw);
    const single=await publish('nota.txt',note);assert.equal(single.mode,'drive');assert.match((await get(single)).bytes.toString(),/Descarregar ficheiro original/);assert.deepEqual((await get(single,'/nota.txt?__cellcloud=download')).bytes,note);
    const emptyBytes=new AdmZip().toBuffer(),empty=await publish('vazio.zip',emptyBytes);assert.match((await get(empty)).bytes.toString(),/Arquivo vazio/);assert.deepEqual((await get(empty,'/?__cellcloud=original-zip')).bytes,emptyBytes);
    for(const id of [0,1,2,3])await post('node',{id,action:'stop'});
    assert.deepEqual((await get(drive,'/?__cellcloud=original-zip')).bytes,original);assert.deepEqual((await get(drive,'/foto.png')).bytes,image);
    await post('node',{id:4,action:'stop'});assert.equal((await get(drive,'/?__cellcloud=original-zip')).status,503);
    for(const id of [0,1,2,3,4])await post('node',{id,action:'start'});
    await stop();const backup=path.join(temp,'backup');await createBackup(dataDir,backup);dataDir=path.join(temp,'restored');await restoreBackup(backup,dataDir);await start();
    const status=await fetch(base+'/api/status').then(r=>r.json()),saved=status.deployments.find(item=>item.id===drive.id);assert.equal(saved.mode,'drive');assert.equal(saved.hasOriginalArchive,true);assert.deepEqual((await get(saved,'/?__cellcloud=original-zip')).bytes,original);assert.deepEqual((await get(web)).bytes,html);
  }finally{await stop();}
});
