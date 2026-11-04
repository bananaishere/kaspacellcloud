import {test} from 'node:test';
import assert from 'node:assert/strict';
import AdmZip from 'adm-zip';
import {inspectPublicPackage,packageCanPublish,PACKAGE_SCAN_LIMIT} from '../src/package-inspection.js';
import {inspectZip,extractZipEntry} from '../viewer/zip.js';

function archive(entries){const zip=new AdmZip();for(const [name,bytes] of Object.entries(entries))zip.addFile(name,Buffer.from(bytes));return new File([zip.toBuffer()],'application.zip');}
const frontend=()=>({'index.html':'<!doctype html><link rel="stylesheet" href="./assets/site.css"><script type="module" src="/assets/app.js"></script>','assets/site.css':'body{color:teal}','assets/app.js':'fetch("https://example.supabase.co/rest/v1/public"); const key="sb_publishable_public";'});
test('compiled app is inspected without executing code or requests; Apps confirmation is required and source bytes stay unchanged',async()=>{
 const file=archive(frontend()),before=await file.arrayBuffer(),result=await inspectPublicPackage(file);
 assert.equal(result.kind,'app');assert.equal(result.appReady,true);assert.equal(result.blocked,false);assert.deepEqual(result.services,['Supabase']);assert.deepEqual(await file.arrayBuffer(),before);
 assert.equal(packageCanPublish(result,'files'),false);assert.equal(packageCanPublish(result,'apps'),true);
 const vanilla=await inspectPublicPackage(archive({'index.html':'<script src="src/app.js"></script>','src/app.js':'document.title="Public app";'}));assert.equal(vanilla.appReady,true);
 const fonts=await inspectPublicPackage(archive({...frontend(),'assets/site.css':'@import "https://fonts.googleapis.com/css2?family=Inter";body{color:teal}'}));assert.equal(fonts.appReady,true);assert.equal(fonts.reviewRequired,true);assert.equal(packageCanPublish(fonts,'apps'),false);assert.equal(packageCanPublish(fonts,'apps',true),true);
});
test('public package inspection blocks private paths, secret tokens and private keys without returning secret contents',async()=>{
 for(const name of ['.env','.env.production','nested/.npmrc','id_ed25519','backup.key','service-account-prod.json','node_modules/pkg/index.js','.git/config']){
  const result=await inspectPublicPackage(archive({...frontend(),[name]:'public fixture'}));assert.equal(result.blocked,true,name);assert.equal(packageCanPublish(result,'apps',true),false);
 }
 const samples=['sb_secret_'+'A'.repeat(30),'re_'+'A'.repeat(30),'ghp_'+'A'.repeat(36),'-----BEGIN '+'PRIVATE KEY-----\npublic-fixture'];
 for(const secret of samples){const result=await inspectPublicPackage(archive({...frontend(),'assets/config.js':'export const key='+JSON.stringify(secret)}));assert.equal(result.blocked,true);assert.ok(!JSON.stringify(result).includes(secret));}
 const result=await inspectPublicPackage(new File([' '.repeat(65530)+samples[0]],'notes.txt'));assert.equal(result.blocked,true);
 const example=await inspectPublicPackage(archive({...frontend(),'.env.example':samples[0]}));assert.equal(example.blocked,true);
 const publicExample=await inspectPublicPackage(archive({...frontend(),'.env.example':'PUBLIC_URL=https://example.invalid'}));assert.equal(publicExample.blocked,false);
});
test('administrative JWT is blocked while the legacy public anon configuration is allowed',async()=>{
 const token=role=>Buffer.from('{"alg":"HS256"}').toString('base64url')+'.'+Buffer.from(JSON.stringify({role,iss:'supabase'})).toString('base64url')+'.'+'a'.repeat(32);
 for(const role of ['anon','service_role']){const result=await inspectPublicPackage(archive({...frontend(),'assets/config.js':'const key="'+token(role)+'"'}));assert.equal(result.blocked,role==='service_role');}
});
test('uncompiled projects, missing assets and remote executable dependencies cannot pass as a ready app',async()=>{
 const source=await inspectPublicPackage(archive({'package.json':'{"scripts":{"build":"vite build"}}','src/main.jsx':'export default 1'}));assert.equal(source.kind,'project');assert.equal(packageCanPublish(source,'apps',true),false);assert.equal(packageCanPublish(source,'files'),false);assert.equal(packageCanPublish(source,'files',true),true);
 for(const index of ['<script type="module" src=/src/main.jsx></script>','<script src="missing.js"></script>','<script src="https://cdn.invalid/app.js"></script>','<link rel=stylesheet href="missing.css">']){const result=await inspectPublicPackage(archive({'index.html':index}));assert.equal(result.appReady,false,index);assert.equal(packageCanPublish(result,'apps',true),false);}
});
test('generic files and embedded archives retain an explicit public-file path; uninspected archives never qualify as Apps',async()=>{
 const notes=await inspectPublicPackage(new File(['Public notes'],'notes.txt'));assert.equal(notes.kind,'files');assert.equal(packageCanPublish(notes,'files'),true);
 const zipped=await inspectPublicPackage(archive({'notes.txt':'Public notes','backup.zip':'opaque nested archive'}));assert.equal(zipped.reviewRequired,true);assert.equal(packageCanPublish(zipped,'files'),false);assert.equal(packageCanPublish(zipped,'files',true),true);assert.equal(packageCanPublish(zipped,'apps',true),false);
 const large=await inspectPublicPackage({name:'large.txt',size:PACKAGE_SCAN_LIMIT+1,slice(){throw Error('MUST_NOT_READ_OVER_BUDGET');}});assert.equal(large.reviewRequired,true);assert.equal(large.scannedBytes,0);
});
test('many review notices cannot hide a blocking secret finding at the display limit',async()=>{
 const entries={...frontend(),'assets/config.js':'const key="sb_secret_'+'A'.repeat(30)+'";'};for(let i=0;i<45;i++)entries['nested-'+i+'.zip']='opaque';
 const result=await inspectPublicPackage(archive(entries));assert.equal(result.blocked,true);assert.ok(result.findings.some(f=>f.severity==='block'));assert.ok(result.findings.length<=40);assert.equal(packageCanPublish(result,'apps',true),false);
});
test('streamed ZIP inspection verifies CRC without retaining extraction output, and corrupt data blocks publication',async()=>{
 const file=archive(frontend()),listing=await inspectZip(file),entry=listing.entries.find(e=>e.name==='assets/app.js');let bytes=0;
 assert.equal(await extractZipEntry(file,entry,{collect:false,onChunk:chunk=>bytes+=chunk.length}),undefined);assert.equal(bytes,entry.length);
 const corrupt=new Uint8Array(await file.arrayBuffer());corrupt[entry.start]^=255;
 const result=await inspectPublicPackage(new File([corrupt],'corrupt.zip'));assert.equal(result.blocked,true);
});
