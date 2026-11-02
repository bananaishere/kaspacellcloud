import {test} from 'node:test';
import assert from 'node:assert/strict';
import AdmZip from 'adm-zip';
import {unpackZip,inspectUpload} from '../lab/lib/archive.mjs';

test('ZIP rejects a declared 4 GiB entry and zero-size decompression bypass without extracting the payload',()=>{
  const zip=new AdmZip();zip.addFile('payload.bin',Buffer.alloc(1024*1024,65));const original=zip.toBuffer();
  assert.equal(unpackZip(original)['payload.bin'].length,1024*1024);
  for(const size of [0xffffffff,0]){
    const bytes=Buffer.from(original),central=bytes.indexOf(Buffer.from([0x50,0x4b,0x01,0x02])),local=bytes.indexOf(Buffer.from([0x50,0x4b,0x03,0x04]));
    assert.ok(central>=0&&local>=0);bytes.writeUInt32LE(size,central+24);bytes.writeUInt32LE(size,local+22);
    if(size)assert.throws(()=>unpackZip(bytes),/ZIP_EXPANDED_LIMIT/);
    else assert.throws(()=>unpackZip(bytes));
  }
});
test('ZIP: resource integrity, expanded limit, Drive without index and dishonest size rejection',()=>{
  const zip=new AdmZip();zip.addFile('index.html',Buffer.from('<h1>OK</h1>'));zip.addFile('style.css',Buffer.from('body{color:teal}'));
  assert.equal(unpackZip(zip.toBuffer())['style.css'].toString(),'body{color:teal}');
  assert.throws(()=>unpackZip(zip.toBuffer(),1),/LIMIT/);
  const missing=new AdmZip();missing.addFile('test.txt',Buffer.from('x'));assert.equal(unpackZip(missing.toBuffer())['test.txt'].toString(),'x');assert.equal(inspectUpload(missing.toBuffer(),'notes.zip').metadata.mode,'drive');
  const bomb=new AdmZip();bomb.addFile('index.html',Buffer.alloc(65536,1));const bytes=bomb.toBuffer();
  const central=bytes.indexOf(Buffer.from([0x50,0x4b,0x01,0x02]));assert.ok(central>=0);bytes.writeUInt32LE(1,central+24);
  assert.throws(()=>unpackZip(bytes));
});
test('ZIP plan inspection uses expanded content; file size cannot hide a larger application',()=>{
  const zip=new AdmZip();zip.addFile('index.html',Buffer.alloc(6*1024*1024,32));const bytes=zip.toBuffer(),{metadata}=inspectUpload(bytes,'application.ZIP');
  assert.ok(bytes.length<5*1024*1024);assert.equal(metadata.expandedBytes,6*1024*1024);assert.equal(metadata.sizeBytes,6*1024*1024);assert.equal(metadata.recommendedTier,'STANDARD');
  assert.equal(inspectUpload(Buffer.from('<h1>Micro</h1>'),'index.html').metadata.recommendedTier,'MICRO');
  assert.equal(inspectUpload(Buffer.from('x'),'image.png').metadata.mode,'drive');
  assert.throws(()=>inspectUpload(Buffer.from('x'),'../image.png'),/INVALID_UPLOAD_NAME/);
});
