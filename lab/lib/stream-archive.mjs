import fs from 'node:fs/promises';
import {createReadStream} from 'node:fs';
import {Readable} from 'node:stream';
import {createInflateRaw,crc32} from 'node:zlib';
import {LARGE_UPLOAD_LIMIT} from './large-policy.mjs';
import {ZIP_ENTRY_LIMIT,ZIP_DIRECTORY_BYTES_LIMIT} from './archive-policy.mjs';
const number=value=>{const result=Number(value);if(!Number.isSafeInteger(result)||result<0)throw Error('ZIP_UNSAFE_SIZE');return result;};
async function read(handle,offset,length){const bytes=Buffer.alloc(length);let done=0;while(done<length){const r=await handle.read(bytes,done,length-done,offset+done);if(!r.bytesRead)throw Error('ZIP_TRUNCATED');done+=r.bytesRead;}return bytes;}
export async function inspectFile(file,name){
 if(!name||name.length>240||/[\\/:\u0000-\u001f\u007f]/.test(name)||name==='.'||name==='..'||/\.ccvault$/i.test(name))throw Error('INVALID_UPLOAD_NAME');
 const stat=await fs.stat(file),size=stat.size;if(size>LARGE_UPLOAD_LIMIT)throw Error('UPLOAD_SIZE_LIMIT_EXCEEDED');
 const raw=()=>createReadStream(file,{highWaterMark:128*1024});
 if(!/\.zip$/i.test(name))return {sizeBytes:size,mode:/\.html?$/i.test(name)?'web':'drive',sources:[{name:/\.html?$/i.test(name)?'index.html':name,length:size,stream:raw}]};
 const handle=await fs.open(file,'r');
 try{
  const tail=await read(handle,Math.max(0,size-65557),Math.min(size,65557));let end=-1;
  for(let i=tail.length-22;i>=0;i--)if(tail.readUInt32LE(i)===0x06054b50&&i+22+tail.readUInt16LE(i+20)===tail.length){end=i;break;}
  if(end<0||tail.readUInt16LE(end+4)||tail.readUInt16LE(end+6))throw Error('ZIP_INVALID_DIRECTORY');
  let count=tail.readUInt16LE(end+10),length=tail.readUInt32LE(end+12),offset=tail.readUInt32LE(end+16);
  if(count===65535||length===0xffffffff||offset===0xffffffff){
   if(end<20||tail.readUInt32LE(end-20)!==0x07064b50||tail.readUInt32LE(end-16)!==0||tail.readUInt32LE(end-4)!==1)throw Error('ZIP64_INVALID_LOCATOR');
   const record=await read(handle,number(tail.readBigUInt64LE(end-12)),56);if(record.readUInt32LE(0)!==0x06064b50||record.readUInt32LE(16)||record.readUInt32LE(20))throw Error('ZIP64_MULTIDISK_UNSUPPORTED');count=number(record.readBigUInt64LE(32));length=number(record.readBigUInt64LE(40));offset=number(record.readBigUInt64LE(48));
  }
  if(count>ZIP_ENTRY_LIMIT)throw Error('ZIP_TOO_MANY_FILES');
  if(length>ZIP_DIRECTORY_BYTES_LIMIT)throw Error('ZIP_DIRECTORY_LIMIT');
  if(offset+length>size-tail.length+end)throw Error('ZIP_INVALID_DIRECTORY');
  const directory=await read(handle,offset,length),sources=[],seen=new Set();let at=0,total=0;
  for(let i=0;i<count;i++){
   if(at+46>directory.length||directory.readUInt32LE(at)!==0x02014b50)throw Error('ZIP_INVALID_DIRECTORY');
   const flags=directory.readUInt16LE(at+8),method=directory.readUInt16LE(at+10),crc=directory.readUInt32LE(at+16),nameLength=directory.readUInt16LE(at+28),extraLength=directory.readUInt16LE(at+30),commentLength=directory.readUInt16LE(at+32),next=at+46+nameLength+extraLength+commentLength;
   if(next>directory.length||flags&1||![0,8].includes(method)||directory.readUInt16LE(at+34)||((directory.readUInt32LE(at+38)>>>16)&0xf000)===0xa000)throw Error('ZIP_UNSUPPORTED_ENTRY');
   let compressed=directory.readUInt32LE(at+20),expanded=directory.readUInt32LE(at+24),local=directory.readUInt32LE(at+42);
   if([compressed,expanded,local].includes(0xffffffff)){
    const extra=directory.subarray(at+46+nameLength,at+46+nameLength+extraLength);let p=0,found=false;
    while(p+4<=extra.length){const type=extra.readUInt16LE(p),len=extra.readUInt16LE(p+2);p+=4;if(p+len>extra.length)throw Error('ZIP64_INVALID_EXTRA');if(type===1){let k=p;for(const field of ['expanded','compressed','local']){const value=field==='expanded'?expanded:field==='compressed'?compressed:local;if(value===0xffffffff){if(k+8>p+len)throw Error('ZIP64_INVALID_EXTRA');const v=number(extra.readBigUInt64LE(k));k+=8;if(field==='expanded')expanded=v;else if(field==='compressed')compressed=v;else local=v;}}found=true;break;}p+=len;}if(!found)throw Error('ZIP64_MISSING_EXTRA');
   }
   const entryName=new TextDecoder('utf-8',{fatal:true}).decode(directory.subarray(at+46,at+46+nameLength));at=next;
   if(entryName.endsWith('/'))continue;
   if(!entryName||entryName.length>1000||entryName.startsWith('/')||/[\\:\u0000-\u001f\u007f]/.test(entryName)||entryName.split('/').some(p=>!p||p==='.'||p==='..')||seen.has(entryName))throw Error('ZIP_INVALID_PATH');seen.add(entryName);
   total+=expanded;if(total>LARGE_UPLOAD_LIMIT)throw Error('ZIP_EXPANDED_LIMIT_EXCEEDED');
   const header=await read(handle,local,30);if(header.readUInt32LE(0)!==0x04034b50||header.readUInt16LE(8)!==method||header.readUInt16LE(6)&1)throw Error('ZIP_INVALID_LOCAL_HEADER');
   const start=local+30+header.readUInt16LE(26)+header.readUInt16LE(28);if(start+compressed>offset)throw Error('ZIP_INVALID_ENTRY_RANGE');
   sources.push({name:entryName,length:expanded,stream:async function*(){
    const input=compressed?createReadStream(file,{start,end:start+compressed-1,highWaterMark:128*1024}):Readable.from([]),output=method===8?input.pipe(createInflateRaw()):input;if(output!==input)input.on('error',error=>output.destroy(error));let bytes=0,checksum=0;
    try{for await(const chunk of output){bytes+=chunk.length;if(bytes>expanded)throw Error('ZIP_EXPANDED_LIMIT_EXCEEDED');checksum=crc32(chunk,checksum);yield chunk;}if(bytes!==expanded||checksum!==crc)throw Error('ZIP_INTEGRITY_ERROR');}finally{input.destroy();if(output!==input)output.destroy();}
   }});
  }
  return {sizeBytes:Math.max(size,total),mode:sources.some(s=>s.name==='index.html')?'web':'drive',sources:[...sources,{name,length:size,stream:raw,archive:true}]};
 }finally{await handle.close();}
}
