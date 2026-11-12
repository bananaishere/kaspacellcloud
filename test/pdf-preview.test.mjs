import test from 'node:test';import assert from 'node:assert/strict';
import {pdfOptions,pdfCanvasSize,PDF_MAX_PIXELS} from '../viewer/pdf.js';
import {pdfFixture} from './helpers/pdf-fixture.mjs';
import {previewKind} from '../viewer/drive.js';
import {analyseFiles} from '../protocol/manifest.js';
import {bundleKey} from '../viewer/cache.js';
import {prepareBundle,resourceBlob} from '../viewer/resources.js';

test('PDF pages parse from verified bytes without executing a dormant document action or changing the downloadable original',async()=>{
 const original=pdfFixture(),file=new File([original],'two-pages.pdf'),publication=await analyseFiles([file]),prepared=await prepareBundle({version:1,key:bundleKey('testnet-10',publication.id),network:'testnet-10',id:publication.id,manifest:publication.manifest,files:[{index:0,blob:file}]},'testnet-10',publication.id);
 assert.equal(previewKind(file.name),'pdf');const blob=await resourceBlob(prepared,prepared.catalog[0]);assert.equal(blob.type,'application/pdf');
 const {getDocument}=await import('pdfjs-dist/legacy/build/pdf.mjs');const loading=getDocument({...pdfOptions(new Uint8Array(await blob.arrayBuffer()),'file:///unused/'),useWorkerFetch:false,verbosity:0});
 try{const pdf=await loading.promise;assert.equal(pdf.numPages,2);for(const [index,text] of [[1,'Page 1'],[2,'Page 2']]){const page=await pdf.getPage(index),content=await page.getTextContent();assert.ok(content.items.some(item=>item.str?.includes(text)));}assert.equal(globalThis.CELLCLOUD_PDF_SCRIPT_EXECUTED,undefined);assert.deepEqual(new Uint8Array(await blob.arrayBuffer()),original);}finally{await loading.destroy();}
});

test('malformed PDF bytes are rejected without activating document content',async()=>{
 const {getDocument}=await import('pdfjs-dist/legacy/build/pdf.mjs'),loading=getDocument({data:new TextEncoder().encode('%PDF-1.4\nNot a PDF document'),verbosity:0,useWasm:false});
 try{await assert.rejects(()=>loading.promise);}finally{await loading.destroy();}
});

test('PDF preview limits canvas allocation even for huge pages and rejects invalid dimensions',()=>{
 for(const viewport of [{width:600,height:840},{width:20000,height:30000},{width:1000000,height:100}]){const size=pdfCanvasSize(viewport,3);assert.ok(size.width*size.height<=PDF_MAX_PIXELS);assert.ok(size.width>0&&size.height>0);}
 for(const viewport of [{width:0,height:1},{width:Infinity,height:2},{width:1,height:NaN}])assert.throws(()=>pdfCanvasSize(viewport),/PAGE_SIZE/);
 const options=pdfOptions(new Uint8Array(),'https://app.example/pdfjs/');assert.equal(options.url,undefined);assert.equal(options.disableFontFace,true);assert.equal(options.enableXfa,false);assert.equal(options.isEvalSupported,false);assert.equal(options.useWasm,false);
});
