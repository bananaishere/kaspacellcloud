import AdmZip from 'adm-zip';
import { inflateRawSync,crc32 } from 'node:zlib';
import {recommendedTier} from './upload-policy.mjs';
import {LEGACY_UPLOAD_LIMIT as PILOT_UPLOAD_LIMIT} from './large-policy.mjs';
import {ZIP_ENTRY_LIMIT} from './archive-policy.mjs';
import {readVaultHeader,VAULT_FILE} from './vault-format.mjs';
export function inspectUpload(bytes,name){
  if(typeof name!=='string'||!name||name.length>240||/[\\/:\u0000-\u001f\u007f]/.test(name)||name==='.'||name==='..')throw Error('INVALID_UPLOAD_NAME');
  let files,vault;
  if(/\.ccvault$/i.test(name)){const parsed=readVaultHeader(bytes);if(bytes.length<parsed.offset+16)throw Error('INVALID_VAULT_LENGTH');vault=parsed.header;files={[VAULT_FILE]:bytes};}
  else if(/\.zip$/i.test(name))files=unpackZip(bytes);
  else if(/\.html?$/i.test(name))files={'index.html':bytes};
  else files={[name]:bytes};
  const expandedBytes=Object.values(files).reduce((sum,b)=>sum+b.length,0),sizeBytes=Math.max(bytes.length,expandedBytes);
  const mode=vault?'vault':Object.hasOwn(files,'index.html')?'web':'drive';
  return {files,vault,originalArchive:/\.zip$/i.test(name)?{name,bytes}:undefined,mode,metadata:{fileBytes:bytes.length,expandedBytes,sizeBytes,mode,hasOriginalArchive:/\.zip$/i.test(name),recommendedTier:recommendedTier(sizeBytes)}};
}
export function unpackZip(bytes,limit=PILOT_UPLOAD_LIMIT){
  const files=Object.create(null),entries=new AdmZip(bytes).getEntries();let total=0;
  if(entries.length>ZIP_ENTRY_LIMIT)throw Error('ZIP_TOO_MANY_FILES');
  for(const entry of entries){
    if(entry.isDirectory)continue;
    const name=entry.entryName;
    if(!name||name.length>1000||name.startsWith('/')||/[\\:\u0000-\u001f\u007f]/.test(name)||name.split('/').some(p=>p==='..'||p==='.'||!p))throw Error('INVALID_PATH');
    if(Object.hasOwn(files,name))throw Error('ZIP_DUPLICATE_PATH');
    if(entry.header.flags&1)throw Error('ZIP_ENCRYPTED_UNSUPPORTED');
    if(total+entry.header.size>limit)throw Error('ZIP_EXPANDED_LIMIT_EXCEEDED');
    const compressed=entry.getCompressedData();
    const data=entry.header.method===0?compressed:entry.header.method===8?inflateRawSync(compressed,{maxOutputLength:Math.max(1,Math.min(entry.header.size,limit-total))}):null;
    if(!data)throw Error('ZIP_COMPRESSION_UNSUPPORTED');
    if(data.length!==entry.header.size||crc32(data)!==(entry.header.crc>>>0))throw Error('ZIP_INTEGRITY_ERROR');
    total+=data.length;if(total>limit)throw Error('ZIP_EXPANDED_LIMIT_EXCEEDED');files[name]=data;
  }
  return files;
}
