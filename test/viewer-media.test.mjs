import test from 'node:test';
import assert from 'node:assert/strict';
import AdmZip from 'adm-zip';
import {analyseFiles} from '../protocol/manifest.js';
import {bundleKey} from '../viewer/cache.js';
import {prepareBundle,resourceBlob,serveResource} from '../viewer/resources.js';
import {previewKind,formatFileSize,readTextPreview,TEXT_PREVIEW_BYTES} from '../viewer/drive.js';
import {bootstrapCsp} from '../viewer/server.mjs';

async function prepare(file){const publication=await analyseFiles([file]);return prepareBundle({version:1,key:bundleKey('testnet-10',publication.id),network:'testnet-10',id:publication.id,manifest:publication.manifest,files:[{index:0,blob:file}]},'testnet-10',publication.id);}
const request=(method='GET',range)=>({method,mode:'same-origin',headers:new Headers(range?{Range:range}:{})});
test('public raw images and MP4s use typed blobs and byte ranges without whole-source arrayBuffer reads',async()=>{
 class DiskFile extends File{arrayBuffer(){throw Error('WHOLE_SOURCE_ALLOCATION');}}
 const bytes=Uint8Array.from({length:80},(_,i)=>i),video=await prepare(new DiskFile([bytes],'clip.MP4'));
 assert.equal(video.web,false);assert.equal(previewKind(video.catalog[0].name),'video');assert.equal((await resourceBlob(video,video.catalog[0])).type,'video/mp4');
 const partial=await serveResource(video,'clip.MP4',request('GET','bytes=20-29'));assert.equal(partial.status,206);assert.equal(partial.headers.get('Content-Range'),'bytes 20-29/80');assert.equal(partial.headers.get('Content-Length'),'10');assert.deepEqual(new Uint8Array(await partial.arrayBuffer()),bytes.slice(20,30));
 const suffix=await serveResource(video,'clip.MP4',request('GET','bytes=-8'));assert.deepEqual(new Uint8Array(await suffix.arrayBuffer()),bytes.slice(-8));
 assert.equal((await serveResource(video,'clip.MP4',request('GET','bytes=80-'))).status,416);assert.equal((await serveResource(video,'clip.MP4',request('HEAD'))).headers.get('Content-Length'),'80');
 const image=await prepare(new File([bytes],'picture.png'));assert.equal(image.web,false);assert.equal((await resourceBlob(image,image.catalog[0])).type,'image/png');
});
test('generic ZIP media previews retain exact bytes and CRC checks; app ZIPs keep website mode',async()=>{
 const image=Uint8Array.of(137,80,78,71,13,10,26,10),movie=Uint8Array.of(0,0,0,12,102,116,121,112,105,115,111,109),zip=new AdmZip();zip.addFile('photos/logo.png',image);zip.addFile('videos/demo.mp4',movie);
 const prepared=await prepare(new File([zip.toBuffer()],'media.zip'));assert.equal(prepared.web,false);assert.equal(prepared.catalog.length,2);assert.deepEqual(new Uint8Array(await (await resourceBlob(prepared,prepared.catalog[0])).arrayBuffer()),image);assert.deepEqual(new Uint8Array(await (await resourceBlob(prepared,prepared.catalog[1])).arrayBuffer()),movie);
 await assert.rejects(()=>resourceBlob(prepared,{...prepared.catalog[0]}),/RESOURCE_NOT_FOUND/);
 const entry=prepared.catalog[0],crc=entry.crc;entry.crc^=1;await assert.rejects(()=>resourceBlob(prepared,entry),/ZIP_INTEGRITY_ERROR/);entry.crc=crc;
 zip.addFile('index.html',Buffer.from('<h1>Website</h1>'));assert.equal((await prepare(new File([zip.toBuffer()],'app.zip'))).web,true);
});
test('only passive media types receive previews and CSP permits local blob media without permitting executable blobs',()=>{
 for(const name of ['secret.html','code.js','vector.svg','archive.zip','file.exe','image.jpg.html'])assert.equal(previewKind(name),null);
 assert.equal(previewKind('notes.pdf'),'pdf');
 assert.equal(previewKind('photo.JPEG'),'image');assert.equal(previewKind('video.mp4'),'video');assert.equal(previewKind('sound.wav'),'audio');assert.equal(formatFileSize(1048576,'en'),'1 MiB');
 for(const name of ['notes.txt','README.md','settings.json','records.csv'])assert.equal(previewKind(name),'text');
 assert.match(bootstrapCsp,/img-src 'self' data: blob:/);assert.match(bootstrapCsp,/media-src blob:/);assert.match(bootstrapCsp,/script-src 'self';/);assert.doesNotMatch(bootstrapCsp,/script-src[^;]*blob:|frame-src[^;]*blob:|object-src[^;]*blob:/);
});
test('notes remain plain UTF-8 text, preserve accents and bound reads without damaging the original',async()=>{
 const text='Olá\n<script>alert("not executable")</script>\n# Notes',blob=new Blob([text]),result=await readTextPreview(blob);assert.equal(result.text,text);assert.equal(result.truncated,false);assert.equal(await blob.text(),text);
 class BoundedText extends Blob{arrayBuffer(){throw Error('WHOLE_TEXT_ALLOCATION');}}
 const large=new BoundedText([new Uint8Array(TEXT_PREVIEW_BYTES-1).fill(97),'€','tail']),preview=await readTextPreview(large);assert.equal(preview.truncated,true);assert.equal(preview.text.length,TEXT_PREVIEW_BYTES-1);assert.equal(preview.text.endsWith('�'),false);
 await assert.rejects(()=>readTextPreview(new Blob([Uint8Array.of(255,254,253)])),/TEXT_ENCODING_UNSUPPORTED/);
});
