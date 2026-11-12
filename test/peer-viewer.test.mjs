import test from 'node:test';
import assert from 'node:assert/strict';
import AdmZip from 'adm-zip';
import {analyseFiles} from '../protocol/manifest.js';
import {inspectZip,extractZipEntry,crc32,VIEW_EXPANDED_LIMIT,VIEW_FILE_LIMIT} from '../viewer/zip.js';
import {prepareBundle,serveResource} from '../viewer/resources.js';
import {viewerLink,parseViewerLink,verifyViewerOrigin,readOnlyViewerOrigin,resourceName,recoverViewerBootstrap,viewerControlRetry} from '../viewer/policy.js';
import {bundleKey} from '../viewer/cache.js';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {startViewerServer} from '../viewer/server.mjs';
import {request as httpRequest} from 'node:http';

const id='ab'.repeat(32),pin='cd'.repeat(32);
function zipFixture(){const zip=new AdmZip();zip.addFile('index.html',Buffer.from('<!doctype html><link rel="stylesheet" href="/assets/site.css"><script type="module" src="/assets/app.js"></script><h1>Peer website</h1>'));zip.addFile('assets/site.css',Buffer.from('h1{color:teal}'));zip.addFile('assets/app.js',Buffer.from('import "./lazy.js";'));zip.addFile('assets/lazy.js',Buffer.from('export const value=1;'));zip.addFile('image.bin',Buffer.from([0,1,2,3,255]));return zip.toBuffer();}
async function bundle(bytes=zipFixture()){const file=new File([bytes],'site.zip'),publication=await analyseFiles([file]);return {version:1,key:bundleKey('testnet-10',publication.id),id:publication.id,network:'testnet-10',manifest:publication.manifest,files:[{index:0,blob:file}]};}
const request=(method='GET',mode='same-origin',range)=>({method,mode,headers:new Headers(range?{Range:range}:{})});

test('P2P website paths serve exact verified resources, MIME, ranges and SPA navigation without executing a backend',async()=>{
 const record=await bundle(),prepared=await prepareBundle(record,record.network,record.id);assert.equal(prepared.web,true);
 const index=await serveResource(prepared,'',request());assert.equal(index.status,200);assert.match(index.headers.get('Content-Type'),/text\/html/);assert.match(await index.text(),/Peer website/);
 const js=await serveResource(prepared,'assets/app.js',request());assert.match(js.headers.get('Content-Type'),/javascript/);assert.equal(await js.text(),'import "./lazy.js";');
 assert.equal((await serveResource(prepared,'assets/missing.js',request())).status,404);
 assert.equal((await serveResource(prepared,'dashboard',request('GET','navigate'))).status,200);
 assert.equal((await serveResource(prepared,'api/account',request())).status,404);
 assert.equal((await serveResource(prepared,'image.bin',request('POST'))).status,405);
 const part=await serveResource(prepared,'image.bin',request('GET','same-origin','bytes=1-3'));assert.equal(part.status,206);assert.equal(part.headers.get('Content-Range'),'bytes 1-3/5');assert.deepEqual(new Uint8Array(await part.arrayBuffer()),Uint8Array.of(1,2,3));
 const head=await serveResource(prepared,'image.bin',request('HEAD'));assert.equal(head.headers.get('Content-Length'),'5');assert.equal((await head.arrayBuffer()).byteLength,0);
 assert.equal((await serveResource(prepared,'image.bin',request('GET','same-origin','bytes=99-100'))).status,416);
 assert.match(index.headers.get('Content-Security-Policy'),/sandbox allow-scripts allow-same-origin/);assert.match(index.headers.get('Content-Security-Policy'),/worker-src 'none'/);assert.equal(index.headers.get('Cross-Origin-Resource-Policy'),'same-origin');
});

test('ZIP contents remain cryptographically bound to the original manifest; corrupt caches and dangerous archives fail closed',async()=>{
 const record=await bundle();record.files[0].blob=new Blob([new Uint8Array(record.files[0].blob.size)]);await assert.rejects(()=>prepareBundle(record,record.network,record.id),/HASH_MISMATCH/);
 const zip=new AdmZip();zip.addFile('aaa/note.txt',Buffer.from('abc'));let bytes=zip.toBuffer();for(let at=bytes.indexOf('aaa/note.txt');at>=0;at=bytes.indexOf('aaa/note.txt',at+1))bytes.write('../x',at);await assert.rejects(()=>inspectZip(new Blob([bytes])),/FILE_NAME/);
 bytes=zipFixture();const directory=bytes.indexOf(Buffer.from([0x50,0x4b,0x01,0x02]));bytes.writeUInt32LE((bytes.readUInt32LE(directory+16)+1)>>>0,directory+16);const inspected=await inspectZip(new Blob([bytes]));await assert.rejects(()=>extractZipEntry(new Blob([bytes]),inspected.entries[0]),/INTEGRITY/);
 const large=zipFixture(),central=large.indexOf(Buffer.from([0x50,0x4b,0x01,0x02]));large.writeUInt32LE(VIEW_FILE_LIMIT+1,central+24);await assert.rejects(()=>inspectZip(new Blob([large])),/VIEW_FILE_LIMIT/);
 assert.equal(crc32(new TextEncoder().encode('123456789')),0xcbf43926);assert.equal(VIEW_EXPANDED_LIMIT,500*1024**2);
});

test('viewer handles generic ZIPs and individual HTML while reserving bootstrap paths',async()=>{
 const zip=new AdmZip();zip.addFile('notes.txt',Buffer.from('Private keys are never needed to read public content.'));const generic=await bundle(zip.toBuffer()),prepared=await prepareBundle(generic,generic.network,generic.id);assert.equal(prepared.web,false);assert.equal(prepared.catalog[0].name,'notes.txt');
 const publication=await analyseFiles([new File(['<h1>HTML</h1>'],'page.html')]),html={version:1,key:bundleKey('mainnet',publication.id),network:'mainnet',id:publication.id,manifest:publication.manifest,files:[{index:0,blob:new Blob(['<h1>HTML</h1>'])}]};
 assert.equal(await (await serveResource(await prepareBundle(html,'mainnet',html.id),'',request())).text(),'<h1>HTML</h1>');
 const reserved=new AdmZip();reserved.addFile('index.html',Buffer.from('hello'));reserved.addFile('_viewer/viewer.js',Buffer.from('bad'));const r=await bundle(reserved.toBuffer()),opaque=await prepareBundle(r,r.network,r.id);assert.equal(opaque.web,false);assert.equal(opaque.archiveError,'VIEWER_RESERVED_PATH');assert.equal(opaque.catalog[0].name,'site.zip');
});

test('website links use publication-specific origins, immutable hashes, network separation and pinned public peers only',()=>{
 const args={appOrigin:'http://127.0.0.1:5191',network:'testnet-10',id,name:'My website',peers:[{url:'ws://127.0.0.1:6091/peer',nodeId:pin}],language:'pt'},link=new URL(viewerLink(args));
 assert.equal(link.hostname,'tn10-'+id.slice(0,32)+'.viewer.localhost');assert.equal(link.pathname,'/_viewer/');const parsed=parseViewerLink(link);assert.equal(parsed.id,id);assert.equal(parsed.name,'My website');assert.equal(parsed.language,'pt');verifyViewerOrigin(link.hostname,parsed.network,id);
 assert.throws(()=>verifyViewerOrigin(link.hostname,'mainnet',id),/ORIGIN_MISMATCH/);
 assert.throws(()=>viewerLink({...args,appOrigin:'https://wallet.example'}),/NOT_CONFIGURED/);
 assert.throws(()=>viewerLink({...args,base:'https://viewer.example'}),/TEMPLATE_REQUIRED/);
 assert.throws(()=>viewerLink({...args,base:'https://{site}.viewer.example'}),/REQUIRES_WSS/);
 const remote=viewerLink({...args,appOrigin:'https://wallet.example',base:'https://{site}.viewer.example',peers:[{url:'wss://peer.example/peer',nodeId:pin}]});assert.equal(new URL(remote).protocol,'https:');
 assert.equal(readOnlyViewerOrigin(link.origin,['http://{site}.viewer.localhost:5192']),true);assert.equal(readOnlyViewerOrigin('http://evil.viewer.localhost:5192',['http://{site}.viewer.localhost:5192']),false);assert.equal(readOnlyViewerOrigin('http://'+link.hostname+'.evil.example:5192',['http://{site}.viewer.localhost:5192']),false);
 for(const path of ['../secret','%2e%2e/secret','a\\b','%00index.html'])assert.throws(()=>resourceName(path),/PATH/);
});

test('isolated static viewer serves only bootstrap assets on publication hostnames and cannot expose wallet app files',async t=>{
 const fetch=(url,options={})=>new Promise((resolve,reject)=>{const request=httpRequest(url,options,response=>{const chunks=[];response.on('data',bytes=>chunks.push(bytes));response.on('end',()=>resolve(new Response(Buffer.concat(chunks),{status:response.statusCode,headers:response.headers})));});request.on('error',reject);request.end();});
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'cellcloud-viewer-static-'));await fs.mkdir(path.join(root,'_viewer'));await fs.writeFile(path.join(root,'_viewer/index.html'),'<h1>Viewer</h1>');await fs.writeFile(path.join(root,'viewer-sw.js'),'// service worker');
 const server=await startViewerServer({root,port:0});t.after(async()=>{await server.close();await fs.rm(root,{recursive:true,force:true});});
 const origin='http://127.0.0.1:'+server.port,headers={Host:'tn10-'+id.slice(0,32)+'.viewer.localhost:'+server.port};
 const response=await fetch(origin+'/_viewer/',{headers});assert.equal(response.status,200);assert.match(response.headers.get('Content-Security-Policy'),/form-action 'none'/);assert.equal(response.headers.get('Cross-Origin-Resource-Policy'),'same-origin');
 const script=await fetch(origin+'/viewer-sw.js',{headers});assert.equal(script.headers.get('Service-Worker-Allowed'),'/');assert.match(script.headers.get('Content-Type'),/javascript/);
 await fs.mkdir(path.join(root,'_viewer/pdfjs/standard_fonts'),{recursive:true});await fs.writeFile(path.join(root,'_viewer/pdfjs/pdf.min.mjs'),'// PDF reader');await fs.writeFile(path.join(root,'_viewer/pdfjs/standard_fonts/fixture.pfb'),'font fixture');
 const pdfModule=await fetch(origin+'/_viewer/pdfjs/pdf.min.mjs',{headers});assert.equal(pdfModule.status,200);assert.match(pdfModule.headers.get('Content-Type'),/javascript/);
 const pdfFont=await fetch(origin+'/_viewer/pdfjs/standard_fonts/fixture.pfb',{headers});assert.equal(pdfFont.status,200);assert.equal(pdfFont.headers.get('Content-Type'),'application/octet-stream');
 for(const endpoint of ['/_viewer/pdfjs/secrets.json','/_viewer/pdfjs/standard_fonts/private.json','/_viewer/pdfjs/../../runtime.js'])assert.equal((await fetch(origin+endpoint,{headers})).status,404);
 for(const endpoint of ['/runtime.js','/main.js','/api/status','/kaspa-sdk/kaspa.js'])assert.equal((await fetch(origin+endpoint,{headers})).status,404);
 const navigationHeaders={...headers,Accept:'text/html','Sec-Fetch-Mode':'navigate','Sec-Fetch-Dest':'document'};
 for(const endpoint of ['/','/dashboard?tab=files']){const recovered=await fetch(origin+endpoint,{headers:navigationHeaders});assert.equal(recovered.status,200);assert.equal(await recovered.text(),'<h1>Viewer</h1>');assert.match(recovered.headers.get('Content-Type'),/text\/html/);}
 assert.equal((await fetch(origin+'/missing.js',{headers:{...navigationHeaders,'Sec-Fetch-Dest':'script'}})).status,404);
 assert.equal((await fetch(origin+'/_viewer/missing.js',{headers:navigationHeaders})).status,404);
 assert.equal((await fetch(origin+'/_viewer/',{headers:{Host:'127.0.0.1:'+server.port}})).status,403);
 assert.equal((await fetch(origin+'/_viewer/',{headers,method:'POST'})).status,405);
});

test('hard reload recovers exact signed-app identity, pinned peers and current route without inventing payment authority',()=>{
 const application={rootManifestId:id,author:pin},bootstrap=viewerLink({appOrigin:'http://127.0.0.1:5191',network:'testnet-10',application,name:'Recovery',peers:[{url:'ws://127.0.0.1:6191/peer',nodeId:pin}],language:'pt'}),active={network:'testnet-10',id:'ef'.repeat(32),application,bootstrap};
 const location=new URL('/dashboard?tab=files',bootstrap),result=new URL(recoverViewerBootstrap(location,active)),config=parseViewerLink(result);
 assert.equal(result.origin,location.origin);assert.equal(result.pathname,'/_viewer/');assert.equal(config.path,'/dashboard?tab=files');assert.deepEqual(config.application,application);assert.deepEqual(config.peers,parseViewerLink(new URL(bootstrap)).peers);assert.equal(config.language,'pt');
 assert.throws(()=>recoverViewerBootstrap(location,null),/ORIGINAL_LINK_REQUIRED/);
 assert.throws(()=>recoverViewerBootstrap(location,{...active,bootstrap:bootstrap.replace('viewer.localhost','other.localhost')}),/INVALID_BOOTSTRAP/);
 assert.throws(()=>recoverViewerBootstrap(location,{...active,network:'mainnet'}),/INVALID_BOOTSTRAP/);
 assert.throws(()=>recoverViewerBootstrap(location,{...active,application:{...application,author:'11'.repeat(32)}}),/INVALID_BOOTSTRAP/);
 assert.throws(()=>recoverViewerBootstrap(new URL(bootstrap.replace(id.slice(0,32),'12'.repeat(16))),active),/INVALID_BOOTSTRAP/);
});

test('immutable content hard reload retains manifest binding and rejects a guessed or different publication',()=>{
 const bootstrap=viewerLink({appOrigin:'http://127.0.0.1:5191',network:'testnet-10',id,peers:[{url:'ws://127.0.0.1:6191/peer',nodeId:pin}]}),active={network:'testnet-10',id,bootstrap},location=new URL('/settings?lang=pt',bootstrap);
 assert.equal(parseViewerLink(new URL(recoverViewerBootstrap(location,active))).path,'/settings?lang=pt');
 assert.throws(()=>recoverViewerBootstrap(location,{...active,id:pin}),/INVALID_BOOTSTRAP/);
 assert.throws(()=>recoverViewerBootstrap(location,{...active,application:{rootManifestId:id,author:pin}}),/INVALID_BOOTSTRAP/);
});

test('unclaimed force reload permits one ordinary bootstrap navigation, keeps the signed identity/path and prevents redirect loops',()=>{
 const bootstrap=viewerLink({appOrigin:'http://127.0.0.1:5191',network:'testnet-10',application:{rootManifestId:id,author:pin},peers:[{url:'ws://127.0.0.1:6191/peer',nodeId:pin}]}),original=new URL(bootstrap);original.hash+='&path=%2Fdashboard';
 const retry=new URL(viewerControlRetry(original,false));assert.equal(retry.origin,original.origin);assert.equal(retry.pathname,'/_viewer/');assert.equal(retry.searchParams.get('__cellcloud_sw_retry'),'1');assert.deepEqual(parseViewerLink(retry),parseViewerLink(original));
 assert.throws(()=>viewerControlRetry(retry,true),/CONTROL_TIMEOUT/);
 assert.throws(()=>viewerControlRetry(new URL('/dashboard',original),false));
 const wrong=new URL(original);wrong.hostname='tn10-'+pin.slice(0,32)+'.viewer.localhost';assert.throws(()=>viewerControlRetry(wrong,false),/ORIGIN_MISMATCH/);
});
