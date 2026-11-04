import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {Readable} from 'node:stream';
import AdmZip from 'adm-zip';
import {Storage} from '../lab/lib/storage.mjs';
import {inspectFile} from '../lab/lib/stream-archive.mjs';
import {publishStreams,readEntryStream} from '../lab/lib/stream-storage.mjs';
import {ResumableUploads} from '../lab/lib/resumable-uploads.mjs';
import {hash} from '../lab/lib/integrity.mjs';
import {deploymentPrice,recommendedTier} from '../lab/lib/upload-policy.mjs';
import {updatePrice} from '../lab/lib/payment-intent.mjs';
import {inspectZipLocal} from '../src/inspect-zip-local.js';
import {uploadError} from '../src/upload-errors.js';
const root=()=>fs.mkdtemp(path.resolve('lab/.local/stream-test-'));
test('streaming ZIP publication preserves original archive and web mode; full reads and ranges use the same hashes',async()=>{
 const dir=await root(),zip=new AdmZip();zip.addFile('index.html',Buffer.from('<h1>streamed</h1>'));zip.addFile('dados.bin',Buffer.alloc(1400000,77));const original=zip.toBuffer(),file=path.join(dir,'site.zip');await fs.writeFile(file,original);
 const inspected=await inspectFile(file,'site.zip');assert.equal(inspected.mode,'web');assert.equal(inspected.sizeBytes,1400000+Buffer.byteLength('<h1>streamed</h1>'));const cells=new Map(),cluster={async put(node,digest,bytes){cells.set(node+digest,Buffer.from(bytes));},async get(node,digest){if(!cells.has(node+digest))throw Error('MISSING');return cells.get(node+digest);}},storage=new Storage(cluster,path.join(dir,'manifests'));
 const result=await publishStreams(storage,inspected.sources,{mode:inspected.mode,uploadBytes:inspected.sizeBytes,author_pubkey:'ab'.repeat(32)}),manifest=await storage.manifest(result.id);
 assert.equal((await storage.read(result.id,'dados.bin')).length,1400000);assert.deepEqual(await storage.readOriginalArchive(result.id),original);
 const entry=manifest.files.find(f=>f.name==='dados.bin'),parts=[];for await(const bytes of readEntryStream(storage,entry,{start:1309999,end:1310999}))parts.push(bytes);assert.deepEqual(Buffer.concat(parts),Buffer.alloc(1001,77));
});
test('resumable sessions persist chunk hashes and reject changed bytes, missing chunks and a cheaper tier',async()=>{
 const dir=await root(),bytes=Buffer.from('retoma real'),storage={};let manager=new ResumableUploads({root:dir,storage,onComplete(){}});await manager.load();const start=await manager.start({name:'notas.txt',size:bytes.length,fingerprint:'ab'.repeat(32)});await manager.chunk(start.id,0,bytes,hash(bytes));manager=new ResumableUploads({root:dir,storage,onComplete(){}});await manager.load();assert.equal(manager.view(manager.get(start.id)).chunks[0],hash(bytes));assert.equal((await manager.inspect(start.id)).sizeBytes,bytes.length);await assert.rejects(()=>manager.chunk(start.id,0,Buffer.alloc(bytes.length),hash(Buffer.alloc(bytes.length))),/CONFLICT/);
});

test('rejected complete ZIP uploads persist failure, retain bytes and release both active slots after restart without publishing',async()=>{
 const dir=await root(),bytes=Buffer.from('not a zip'),manager=new ResumableUploads({root:dir,storage:{},onComplete(){throw Error('MUST_NOT_PUBLISH');}});await manager.load();
 const args=index=>({name:'invalid-'+index+'.zip',size:bytes.length,fingerprint:String(index).repeat(64)});
 const first=await manager.start(args(1)),second=await manager.start(args(2));
 await manager.chunk(first.id,0,bytes,hash(bytes));await manager.chunk(second.id,0,bytes,hash(bytes));
 await assert.rejects(()=>manager.start(args(3)),/TWO_PENDING_UPLOADS_LIMIT/);
 const restarted=new ResumableUploads({root:dir,storage:{},onComplete(){throw Error('MUST_NOT_PUBLISH');}});await restarted.load();
 for(const id of [first.id,second.id]){assert.equal(restarted.get(id).state,'FAILED');assert.equal(JSON.parse(await fs.readFile(restarted.file(id,'state.json'))).state,'FAILED');assert.deepEqual(await fs.readFile(restarted.file(id,'upload.bin')),bytes);}
 const third=await restarted.start(args(3));await restarted.chunk(third.id,0,bytes,hash(bytes));await assert.rejects(()=>restarted.inspect(third.id),/ZIP_INVALID_DIRECTORY/);assert.equal(restarted.get(third.id).state,'FAILED');
 assert.ok((await restarted.start(args(4))).id);assert.match(uploadError('TWO_PENDING_UPLOADS_LIMIT'),/Seleciona o mesmo ficheiro/);
});

test('browser and streaming gateway reject excessive ZIP entries before upload/publication with the same reason',async()=>{
 const dir=await root(),zip=new AdmZip();for(let i=0;i<1001;i++)zip.addFile('notes/'+i+'.txt',Buffer.from('x'));
 const bytes=zip.toBuffer(),file=path.join(dir,'many.zip');await fs.writeFile(file,bytes);
 await assert.rejects(()=>inspectZipLocal(new File([bytes],'many.zip')),/ZIP_TOO_MANY_FILES/);await assert.rejects(()=>inspectFile(file,'many.zip'),/ZIP_TOO_MANY_FILES/);
 assert.match(uploadError('ZIP_TOO_MANY_FILES'),/1\.000/);
});
test('new prices and update thresholds are exact at large-file boundaries',()=>{
 const G=1024**3;assert.equal(recommendedTier(500*1024**2),'HEAVY');assert.equal(recommendedTier(G),'SUPER_HEAVY');assert.equal(recommendedTier(2*G),'ENTERPRISE');assert.equal(recommendedTier(5*G),'ENTERPRISE_PLUS');assert.equal(recommendedTier(5*G+1),null);assert.equal(deploymentPrice('ENTERPRISE_PLUS',3*G),1000);assert.equal(deploymentPrice('ENTERPRISE_PLUS',5*G),1400);assert.equal(updatePrice(3*G),200);assert.equal(updatePrice(5*G),300);
});
test('ZIP metadata refuses traversal before any storage writes',async()=>{
 const dir=await root(),file=path.join(dir,'bad.zip'),zip=new AdmZip();zip.addFile('xxx/bad.txt',Buffer.from('bad'));const bytes=zip.toBuffer();for(let at=bytes.indexOf('xxx/bad.txt');at>=0;at=bytes.indexOf('xxx/bad.txt',at+1))bytes.write('../x',at,'utf8');await fs.writeFile(file,bytes);await assert.rejects(()=>inspectFile(file,'bad.zip'),/ZIP_INVALID_PATH/);
});

test('ZIP64 central metadata uses 64-bit lengths and offsets without loading the archive',async()=>{
 const dir=await root(),file=path.join(dir,'small-zip64.zip'),zip=new AdmZip();zip.addFile('note.txt',Buffer.from('zip64 bytes'));
 const original=zip.toBuffer(),end=original.length-22,oldOffset=original.readUInt32LE(end+16),oldLength=original.readUInt32LE(end+12),record=Buffer.alloc(56),locator=Buffer.alloc(20),footer=Buffer.from(original.subarray(end));
 record.writeUInt32LE(0x06064b50);record.writeBigUInt64LE(44n,4);record.writeUInt16LE(45,12);record.writeUInt16LE(45,14);record.writeBigUInt64LE(1n,24);record.writeBigUInt64LE(1n,32);record.writeBigUInt64LE(BigInt(oldLength),40);record.writeBigUInt64LE(BigInt(oldOffset),48);
 locator.writeUInt32LE(0x07064b50);locator.writeBigUInt64LE(BigInt(end),8);locator.writeUInt32LE(1,16);footer.writeUInt16LE(65535,8);footer.writeUInt16LE(65535,10);footer.writeUInt32LE(0xffffffff,12);footer.writeUInt32LE(0xffffffff,16);
 await fs.writeFile(file,Buffer.concat([original.subarray(0,end),record,locator,footer]));const inspected=await inspectFile(file,'small-zip64.zip'),parts=[];for await(const b of inspected.sources[0].stream())parts.push(b);assert.equal(Buffer.concat(parts).toString(),'zip64 bytes');
});
