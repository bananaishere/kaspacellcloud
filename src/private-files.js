import {unzipSync} from 'fflate';
import {LEGACY_UPLOAD_LIMIT as PILOT_UPLOAD_LIMIT} from '../lab/lib/large-policy.mjs';
export function privateFiles(bytes,info){
 if(!/\.zip$/i.test(info.fileName))return [{name:info.fileName,bytes}];
 let total=0,count=0;const names=new Set();
 const unpacked=unzipSync(bytes,{filter(entry){
  if(++count>1000||!entry.name||entry.name.length>1000||entry.name.startsWith('/')||/[\\:\u0000-\u001f]/.test(entry.name)||entry.name.split('/').some(p=>p==='..'||p==='.')||names.has(entry.name))throw Error('ZIP privado com caminhos inválidos ou demasiados ficheiros.');
  names.add(entry.name);if(!Number.isSafeInteger(entry.originalSize)||entry.originalSize<0||(total+=entry.originalSize)>PILOT_UPLOAD_LIMIT)throw Error('O conteúdo descomprimido excede 500 MiB.');return !entry.name.endsWith('/');
 }});
 return Object.entries(unpacked).sort(([a],[b])=>a.localeCompare(b)).map(([name,data])=>({name,bytes:data}));
}
export function privatePreviewType(name){const ext=name.split('.').pop().toLowerCase();return ({png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',gif:'image/gif',webp:'image/webp',avif:'image/avif',pdf:'application/pdf',txt:'text/plain',md:'text/plain',json:'text/plain',csv:'text/plain',html:'text/plain',htm:'text/plain',css:'text/plain',js:'text/plain',svg:'text/plain'})[ext]||'application/octet-stream';}
