import AdmZip from 'adm-zip';
import { inflateRawSync,crc32 } from 'node:zlib';
import {recommendedTier} from './upload-policy.mjs';
export function inspectUpload(bytes,name){
  let files;
  if(/\.zip$/i.test(name))files=unpackZip(bytes);
  else if(/\.html?$/i.test(name))files={'index.html':bytes};
  else throw Error('USE_HTML_OR_ZIP');
  const expandedBytes=Object.values(files).reduce((sum,b)=>sum+b.length,0),sizeBytes=Math.max(bytes.length,expandedBytes);
  return {files,metadata:{fileBytes:bytes.length,expandedBytes,sizeBytes,recommendedTier:recommendedTier(sizeBytes)}};
}
export function unpackZip(bytes,limit=100*1024*1024){
  const files=Object.create(null),entries=new AdmZip(bytes).getEntries();let total=0;
  if(entries.length>1000)throw Error('ZIP_TOO_MANY_FILES');
  for(const entry of entries){
    if(entry.isDirectory)continue;
    const name=entry.entryName;
    if(!name||name.startsWith('/')||name.includes('\\')||name.split('/').some(p=>p==='..'||!p))throw Error('INVALID_PATH');
    if(Object.hasOwn(files,name))throw Error('ZIP_DUPLICATE_PATH');
    if(entry.header.flags&1)throw Error('ZIP_ENCRYPTED_UNSUPPORTED');
    if(total+entry.header.size>limit)throw Error('ZIP_EXPANDED_LIMIT_100_MB');
    const compressed=entry.getCompressedData();
    const data=entry.header.method===0?compressed:entry.header.method===8?inflateRawSync(compressed,{maxOutputLength:Math.max(1,Math.min(entry.header.size,limit-total))}):null;
    if(!data)throw Error('ZIP_COMPRESSION_UNSUPPORTED');
    if(data.length!==entry.header.size||crc32(data)!==(entry.header.crc>>>0))throw Error('ZIP_INTEGRITY_ERROR');
    total+=data.length;if(total>limit)throw Error('ZIP_EXPANDED_LIMIT_100_MB');files[name]=data;
  }
  if(!Object.hasOwn(files,'index.html'))throw Error('ZIP_NEEDS_ROOT_INDEX_HTML');return files;
}
