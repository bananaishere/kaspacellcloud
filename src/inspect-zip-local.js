import {PILOT_UPLOAD_LIMIT,recommendedTier} from './upload-policy.js';
import {ZIP_ENTRY_LIMIT,ZIP_DIRECTORY_BYTES_LIMIT} from '../lab/lib/archive-policy.mjs';
// Read only the central directory for a local price preview. The backend still
// checks actual decompression and CRC after an explicit public Deploy click.
export async function inspectZipLocal(file){
 const tail=new Uint8Array(await file.slice(Math.max(0,file.size-65557)).arrayBuffer()),view=new DataView(tail.buffer);let end=-1;
 for(let i=tail.length-22;i>=0;i--)if(view.getUint32(i,true)===0x06054b50&&i+22+view.getUint16(i+20,true)===tail.length){end=i;break;}
 if(end<0)throw Error('ZIP_INVALID_DIRECTORY');
 let entries=view.getUint16(end+10,true),length=view.getUint32(end+12,true),offset=view.getUint32(end+16,true);
 if(view.getUint16(end+4,true)||view.getUint16(end+6,true)||entries!==view.getUint16(end+8,true))throw Error('ZIP_UNSUPPORTED_DIRECTORY');
 if(entries===65535||length===0xffffffff||offset===0xffffffff){
  if(end<20||view.getUint32(end-20,true)!==0x07064b50||view.getUint32(end-16,true)!==0||view.getUint32(end-4,true)!==1)throw Error('ZIP64_INVALID_LOCATOR');
  const position=Number(view.getBigUint64(end-12,true));if(!Number.isSafeInteger(position)||position<0||position+56>file.size)throw Error('ZIP64_INVALID_LOCATOR');
  const record=new DataView(await file.slice(position,position+56).arrayBuffer());if(record.byteLength!==56||record.getUint32(0,true)!==0x06064b50||record.getUint32(16,true)||record.getUint32(20,true))throw Error('ZIP64_INVALID_DIRECTORY');
  entries=Number(record.getBigUint64(32,true));length=Number(record.getBigUint64(40,true));offset=Number(record.getBigUint64(48,true));
  if(![entries,length,offset].every(Number.isSafeInteger))throw Error('ZIP_UNSAFE_SIZE');
 }
 if(entries>ZIP_ENTRY_LIMIT)throw Error('ZIP_TOO_MANY_FILES');
 if(length>ZIP_DIRECTORY_BYTES_LIMIT)throw Error('ZIP_DIRECTORY_LIMIT');
 if(offset+length>file.size-tail.length+end)throw Error('ZIP_INVALID_DIRECTORY');
 const bytes=new Uint8Array(await file.slice(offset,offset+length).arrayBuffer()),directory=new DataView(bytes.buffer);let position=0,expandedBytes=0,web=false;
 for(let i=0;i<entries;i++){
  if(position+46>bytes.length||directory.getUint32(position,true)!==0x02014b50)throw Error('ZIP_INVALID_DIRECTORY');
  const flags=directory.getUint16(position+8,true),method=directory.getUint16(position+10,true),size=directory.getUint32(position+24,true),nameLength=directory.getUint16(position+28,true),extra=directory.getUint16(position+30,true),comment=directory.getUint16(position+32,true),next=position+46+nameLength+extra+comment;
  if(next>bytes.length||flags&1||![0,8].includes(method)||size===0xffffffff)throw Error('ZIP_UNSUPPORTED_ENTRY');
  const name=bytes.subarray(position+46,position+46+nameLength);
  if(name.at(-1)!==47){expandedBytes+=size;if(expandedBytes>PILOT_UPLOAD_LIMIT)throw Error('ZIP_EXPANDED_LIMIT_EXCEEDED');if(name.length===10&&new TextDecoder().decode(name)==='index.html')web=true;}
  position=next;
 }
 const sizeBytes=Math.max(file.size,expandedBytes);return {sizeBytes,expandedBytes,recommendedTier:recommendedTier(sizeBytes),mode:web?'web':'drive'};
}
