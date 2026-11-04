import {Inflate} from 'fflate';
import {safeName} from '../protocol/manifest.js';
import {ZIP_ENTRY_LIMIT,ZIP_DIRECTORY_BYTES_LIMIT} from '../lab/lib/archive-policy.mjs';

export const VIEW_FILE_LIMIT=64*1024**2,VIEW_EXPANDED_LIMIT=500*1024**2;
const fail=(condition,code)=>{if(!condition)throw Error(code);};
const crcTable=Uint32Array.from({length:256},(_,i)=>{let c=i;for(let j=0;j<8;j++)c=c&1?0xedb88320^(c>>>1):c>>>1;return c>>>0;});
export function crc32(bytes,seed=0){let c=(seed^0xffffffff)>>>0;for(const byte of bytes)c=crcTable[(c^byte)&255]^(c>>>8);return (c^0xffffffff)>>>0;}
async function read(blob,start,length){fail(Number.isSafeInteger(start)&&start>=0&&Number.isSafeInteger(length)&&length>=0&&start+length<=blob.size,'ZIP_TRUNCATED');const data=new Uint8Array(await blob.slice(start,start+length).arrayBuffer());fail(data.length===length,'ZIP_TRUNCATED');return data;}
const integer=value=>{const n=Number(value);fail(Number.isSafeInteger(n)&&n>=0,'ZIP_UNSAFE_SIZE');return n;};
const view=bytes=>new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
export async function inspectZip(blob){
 const tail=await read(blob,Math.max(0,blob.size-65557),Math.min(blob.size,65557)),v=view(tail);let end=-1;
 for(let p=tail.length-22;p>=0;p--)if(v.getUint32(p,true)===0x06054b50&&p+22+v.getUint16(p+20,true)===tail.length){end=p;break;}
 fail(end>=0&&!v.getUint16(end+4,true)&&!v.getUint16(end+6,true),'ZIP_INVALID_DIRECTORY');
 let count=v.getUint16(end+10,true),length=v.getUint32(end+12,true),offset=v.getUint32(end+16,true);
 fail(count===v.getUint16(end+8,true),'ZIP_MULTIDISK_UNSUPPORTED');
 if(count===65535||length===0xffffffff||offset===0xffffffff){
  fail(end>=20&&v.getUint32(end-20,true)===0x07064b50&&v.getUint32(end-16,true)===0&&v.getUint32(end-4,true)===1,'ZIP64_INVALID_LOCATOR');
  const r=view(await read(blob,integer(v.getBigUint64(end-12,true)),56));fail(r.getUint32(0,true)===0x06064b50&&!r.getUint32(16,true)&&!r.getUint32(20,true),'ZIP64_INVALID_DIRECTORY');
  fail(r.getBigUint64(24,true)===r.getBigUint64(32,true),'ZIP_MULTIDISK_UNSUPPORTED');count=integer(r.getBigUint64(32,true));length=integer(r.getBigUint64(40,true));offset=integer(r.getBigUint64(48,true));
 }
 fail(count<=ZIP_ENTRY_LIMIT,'ZIP_TOO_MANY_FILES');fail(length<=ZIP_DIRECTORY_BYTES_LIMIT,'ZIP_DIRECTORY_LIMIT');fail(offset+length<=blob.size-tail.length+end,'ZIP_INVALID_DIRECTORY');
 const bytes=await read(blob,offset,length),directory=view(bytes),entries=[],names=new Set();let at=0,total=0;
 const decoder=new TextDecoder('utf-8',{fatal:true});
 for(let index=0;index<count;index++){
  fail(at+46<=bytes.length&&directory.getUint32(at,true)===0x02014b50,'ZIP_INVALID_DIRECTORY');
  const flags=directory.getUint16(at+8,true),method=directory.getUint16(at+10,true),crc=directory.getUint32(at+16,true),n=directory.getUint16(at+28,true),extra=directory.getUint16(at+30,true),comment=directory.getUint16(at+32,true),next=at+46+n+extra+comment;
  fail(next<=bytes.length&&!(flags&1)&&[0,8].includes(method)&&!directory.getUint16(at+34,true)&&((directory.getUint32(at+38,true)>>>16)&0xf000)!==0xa000,'ZIP_UNSUPPORTED_ENTRY');
  let compressed=directory.getUint32(at+20,true),expanded=directory.getUint32(at+24,true),local=directory.getUint32(at+42,true);
  if([compressed,expanded,local].includes(0xffffffff)){
   let p=at+46+n,found=false;const last=p+extra;
   while(p+4<=last){const type=directory.getUint16(p,true),size=directory.getUint16(p+2,true);p+=4;fail(p+size<=last,'ZIP64_INVALID_EXTRA');if(type===1){let q=p;for(const field of ['expanded','compressed','local']){const value=field==='expanded'?expanded:field==='compressed'?compressed:local;if(value===0xffffffff){fail(q+8<=p+size,'ZIP64_INVALID_EXTRA');const number=integer(directory.getBigUint64(q,true));q+=8;if(field==='expanded')expanded=number;else if(field==='compressed')compressed=number;else local=number;}}found=true;break;}p+=size;}fail(found,'ZIP64_MISSING_EXTRA');
  }
  const name=decoder.decode(bytes.subarray(at+46,at+46+n));at=next;
  if(name.endsWith('/')){safeName(name.slice(0,-1));continue;}safeName(name);fail(!names.has(name),'ZIP_DUPLICATE_PATH');names.add(name);
  total+=expanded;fail(total<=VIEW_EXPANDED_LIMIT,'VIEW_EXPANDED_LIMIT');fail(expanded<=VIEW_FILE_LIMIT,'VIEW_FILE_LIMIT');
  const localBytes=await read(blob,local,30),header=view(localBytes);fail(header.getUint32(0,true)===0x04034b50&&header.getUint16(8,true)===method&&header.getUint16(6,true)===flags,'ZIP_INVALID_LOCAL_HEADER');
  const localName=await read(blob,local+30,header.getUint16(26,true));fail(decoder.decode(localName)===name,'ZIP_LOCAL_NAME_MISMATCH');
  const start=local+30+header.getUint16(26,true)+header.getUint16(28,true);fail(start+compressed<=offset&&start>=local+30,'ZIP_INVALID_ENTRY_RANGE');
  if(method===0)fail(compressed===expanded,'ZIP_INVALID_STORED_SIZE');
  entries.push({name,length:expanded,compressed,start,method,crc});
 }
 fail(at===bytes.length,'ZIP_INVALID_DIRECTORY');return {entries,totalBytes:total,web:names.has('index.html')};
}
export async function extractZipEntry(blob,entry,{onChunk,collect=true}={}){
 fail(entry.length<=VIEW_FILE_LIMIT&&entry.compressed>=0,'VIEW_FILE_LIMIT');const parts=[];let length=0,checksum=0,ended=false;
 const accept=(bytes,final)=>{length+=bytes.length;fail(length<=entry.length,'ZIP_EXPANDED_LIMIT_EXCEEDED');checksum=crc32(bytes,checksum);if(collect)parts.push(bytes);onChunk?.(bytes,final);if(final)ended=true;};
 const inflator=entry.method===8?new Inflate(accept):null;
 if(entry.compressed===0){if(inflator)inflator.push(new Uint8Array(),true);else accept(new Uint8Array(),true);}
 for(let offset=0;offset<entry.compressed;offset+=8192){const bytes=await read(blob,entry.start+offset,Math.min(8192,entry.compressed-offset)),final=offset+bytes.length===entry.compressed;if(inflator)inflator.push(bytes,final);else accept(bytes,final);}
 fail(ended&&length===entry.length&&checksum===entry.crc,'ZIP_INTEGRITY_ERROR');if(!collect)return;const output=new Uint8Array(length);let at=0;for(const bytes of parts){output.set(bytes,at);at+=bytes.length;}return output;
}
