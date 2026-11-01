import {test} from 'node:test';
import assert from 'node:assert/strict';
import AdmZip from 'adm-zip';
import {unpackZip,inspectUpload} from '../lab/lib/archive.mjs';
test('ZIP: resource integrity, expanded limit, required index and dishonest size rejection',()=>{
  const zip=new AdmZip();zip.addFile('index.html',Buffer.from('<h1>OK</h1>'));zip.addFile('style.css',Buffer.from('body{color:teal}'));
  assert.equal(unpackZip(zip.toBuffer())['style.css'].toString(),'body{color:teal}');
  assert.throws(()=>unpackZip(zip.toBuffer(),1),/LIMIT/);
  const missing=new AdmZip();missing.addFile('test.txt',Buffer.from('x'));assert.throws(()=>unpackZip(missing.toBuffer()),/ROOT_INDEX/);
  const bomb=new AdmZip();bomb.addFile('index.html',Buffer.alloc(65536,1));const bytes=bomb.toBuffer();
  const central=bytes.indexOf(Buffer.from([0x50,0x4b,0x01,0x02]));assert.ok(central>=0);bytes.writeUInt32LE(1,central+24);
  assert.throws(()=>unpackZip(bytes));
});
test('ZIP plan inspection uses expanded content; file size cannot hide a larger application',()=>{
  const zip=new AdmZip();zip.addFile('index.html',Buffer.alloc(6*1024*1024,32));const bytes=zip.toBuffer(),{metadata}=inspectUpload(bytes,'application.ZIP');
  assert.ok(bytes.length<5*1024*1024);assert.equal(metadata.expandedBytes,6*1024*1024);assert.equal(metadata.sizeBytes,6*1024*1024);assert.equal(metadata.recommendedTier,'STANDARD');
  assert.equal(inspectUpload(Buffer.from('<h1>Micro</h1>'),'index.html').metadata.recommendedTier,'MICRO');
  assert.throws(()=>inspectUpload(Buffer.from('x'),'image.png'),/USE_HTML_OR_ZIP/);
});
