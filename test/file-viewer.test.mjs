import test from 'node:test';
import assert from 'node:assert/strict';
import AdmZip from 'adm-zip';
import {analyseFiles,encodeFileStripe,reconstructStripe} from '../protocol/manifest.js';
import {publicationLink,fileViewerLink,parseFileViewerLink} from '../viewer/file-policy.js';
import {readPublicFiles} from '../viewer/file-retrieval.js';
import {prepareBundle,resourceBlob} from '../viewer/resources.js';
import {previewKind} from '../viewer/drive.js';
import {hash} from '../protocol/integrity.js';
import fs from 'node:fs/promises';
import {build} from 'esbuild';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
const pin='ab'.repeat(32),id='cd'.repeat(32),peers=[{url:'wss://node.example.org/peer',nodeId:pin}];
const args={appOrigin:'https://kaspacell.cloud',network:'testnet-10',id,name:'My photo',peers,language:'pt',kind:'files'};
test('public file links work without an isolated web viewer, preserve stable roots and reject local peers, mainnet and executable routes',()=>{
 const url=new URL(publicationLink(args));assert.equal(url.origin,args.appOrigin);assert.equal(url.pathname,'/files.html');assert.equal(parseFileViewerLink(url).id,id);
 const application={rootManifestId:id,author:pin},stable=new URL(publicationLink({...args,application}));assert.deepEqual(parseFileViewerLink(stable).application,application);
 assert.equal(new URL(publicationLink({...args,appOrigin:'https://app.example',base:'https://{site}.viewer.example'})).hostname,'tn10-'+id.slice(0,32)+'.viewer.example');
 assert.throws(()=>publicationLink({...args,kind:'app'}),/ORIGIN_NOT_CONFIGURED/);
 for(const bad of [{network:'mainnet'},{peers:[{url:'ws://127.0.0.1:6091/peer',nodeId:pin}]},{peers:[{url:'wss://localhost/peer',nodeId:pin}]}])assert.throws(()=>fileViewerLink({...args,...bad}));
 const modified=new URL(url);modified.hash+='&path=%2Fdashboard';assert.throws(()=>parseFileViewerLink(modified),/TESTNET_ONLY|INVALID_COMPACT/);
 modified.pathname='/index.html';assert.throws(()=>parseFileViewerLink(modified),/PATH/);
});
async function fixture(file,{corrupt=false,vault=false}={}){
 const publication=await analyseFiles([file]),cells=await Promise.all(publication.manifest.files[0].stripes.map((_,index)=>encodeFileStripe(file,publication.manifest.files[0],index))),calls=[];let disposed=0,closed=0;
 const makePeer=()=>({connect:async()=>{},close(){closed++;},request:async(operation,input)=>{calls.push(operation);if(operation==='manifest')return {id:publication.id,state:'CONFIRMED',manifest:vault?{...publication.manifest,mode:'vault'}:publication.manifest};if(operation==='get')return corrupt?new Uint8Array(128*1024):cells[input.stripe][input.shard].bytes;throw Error('READ_ONLY_REQUESTS_ONLY');}});
 const targetFactory=async()=>{const parts=[];return {write:async bytes=>parts.push(bytes),finish:async()=>new Blob(parts),abort:async()=>{disposed++;},dispose:async()=>{disposed++;}};};
 const worker={call:async(operation,{stripe,available})=>{assert.equal(operation,'decode');return reconstructStripe(stripe,available);}};
 const read=()=>readPublicFiles({id:publication.id,network:'testnet-10',peers},{worker,makePeer,targetFactory});
 return {read,calls,publication,get disposed(){return disposed;},get closed(){return closed;}};
}
test('readonly public retrieval reconstructs original image bytes and produces a typed preview without wallet, upload or payment calls',async()=>{
 const bytes=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=','base64'),file=new File([bytes],'photo.png'),f=await fixture(file),result=await f.read();
 const prepared=await prepareBundle(result.record,'testnet-10',f.publication.id);assert.equal(prepared.web,false);assert.equal(previewKind(prepared.catalog[0].name),'image');
 const blob=await resourceBlob(prepared,prepared.catalog[0]);assert.equal(blob.type,'image/png');assert.equal(hash(new Uint8Array(await blob.arrayBuffer())),hash(bytes));assert.ok(f.calls.every(op=>['manifest','get'].includes(op)));assert.ok(f.closed>0);
 await result.dispose();assert.equal(f.disposed,1);
});
test('generic ZIP keeps originals and previews notes; app ZIP entries remain passive in the file-only explorer',async()=>{
 const zip=new AdmZip();zip.addFile('notes.txt',Buffer.from('<script>never executed</script>'));zip.addFile('photo.png',Buffer.from([137,80,78,71]));
 let f=await fixture(new File([zip.toBuffer()],'photos.zip')),result=await f.read(),prepared=await prepareBundle(result.record,'testnet-10',f.publication.id);assert.equal(prepared.web,false);assert.equal(prepared.catalog.length,2);assert.equal(previewKind('notes.txt'),'text');await result.dispose();
 zip.addFile('index.html',Buffer.from('<script>throw Error("MUST_NOT_EXECUTE")</script>'));f=await fixture(new File([zip.toBuffer()],'app.zip'));result=await f.read();prepared=await prepareBundle(result.record,'testnet-10',f.publication.id);assert.equal(prepared.web,true);assert.equal(previewKind('index.html'),null);await result.dispose();
});
test('failed integrity checks clean partial retrieval and close peers without requesting payment',async()=>{
 const f=await fixture(new File(['corrupt fixture'],'note.txt'),{corrupt:true});await assert.rejects(()=>f.read(),/CELL_HASH_MISMATCH|SHARDS/);assert.equal(f.disposed,1);assert.ok(f.closed>0);assert.ok(f.calls.every(op=>['manifest','get'].includes(op)));
});
test('file explorer bootstrap blocks executable blobs, frames, objects and inline scripts on the wallet origin',async()=>{
 const html=await fs.readFile(new URL('../public/files.html',import.meta.url),'utf8'),config=JSON.parse(await fs.readFile(new URL('../cloudflare-headers.json',import.meta.url),'utf8'));
 const csp=config.headers.find(rule=>rule.source==='/files.html').headers.find(header=>header.key==='Content-Security-Policy').value;
 assert.match(csp,/script-src 'self';/);assert.match(csp,/frame-src 'none'/);assert.match(csp,/object-src 'none'/);assert.doesNotMatch(csp,/unsafe-inline|unsafe-eval|script-src[^;]*blob:/);
 assert.match(html,/src="\/files.js"/);assert.doesNotMatch(html,/src="\/main.js"|<iframe|onload=/);
 const entry=await fs.readFile(new URL('../viewer/files-main.js',import.meta.url),'utf8');assert.doesNotMatch(entry,/serviceWorker\.register|location\.replace|signMessage\(|requestAccounts\(/);
});
test('an already completed image in Library can be opened, copied, or submitted to Showcase without a configured site viewer',async t=>{
 const root=path.resolve('.local');await fs.mkdir(root,{recursive:true});const directory=await fs.mkdtemp(path.join(root,'file-library-render-')),output=path.join(directory,'library.mjs');
 t.after(async()=>{if(!directory.startsWith(root+path.sep+'file-library-render-'))throw Error('UNSAFE_CLEANUP');await fs.rm(directory,{recursive:true,force:true});});
 await build({stdin:{contents:"export {PeerLibrary} from './src/PeerLibrary.jsx';",resolveDir:process.cwd(),loader:'jsx'},bundle:true,platform:'node',format:'esm',packages:'external',outfile:output,define:{'window.CELLCLOUD_CONFIG':'{"publicTestnet":true}','location.origin':'"https://kaspacell.cloud"'}});
 const {PeerLibrary}=await import(pathToFileURL(output).href),record={id,name:'Existing photo',fileName:'photo.png',state:'CONFIRMED',network:'testnet-10',url:peers[0].url,nodeId:pin,application:{rootManifestId:id,author:pin,revision:1}};
 const html=renderToStaticMarkup(React.createElement(PeerLibrary,{records:[record],wallet:{address:'fixture'},busy:false,onResume(){},onNew(){}}));assert.match(html,/https:\/\/kaspacell.cloud\/files.html#/);assert.match(html,/Abrir conteúdo|Open content/);
 assert.match(html,/Submeter à Vitrine|Submit to Showcase/);
 assert.match(html,/class="publication-action-link"/);
 assert.match(html,/<button[^>]*>Copy link<\/button>/);
});
