import {inspectZip,extractZipEntry,VIEW_FILE_LIMIT} from '../viewer/zip.js';

export const PACKAGE_SCAN_LIMIT=128*1024**2;
const textFile=name=>/\.(?:html?|[cm]?js|jsx|tsx?|css|json|map|txt|md|ya?ml|toml|ini|conf|config|sql|xml|csv|sh|bat|ps1|pem|pub|crt|cer)$/i.test(name)||/(?:^|\/)(?:Dockerfile|\.env(?:\.[^/]+)?)$/i.test(name);
function pathIssue(name){
 const lower=name.toLowerCase(),parts=lower.split('/'),base=parts.at(-1);
 if(parts.some(p=>p==='.git'||p==='node_modules'))return 'DEVELOPMENT_FOLDER';
 if(/^\.env(?:\.|$)/.test(base)&&!/^\.env\.(?:example|sample|template)$/.test(base)||['.npmrc','.pypirc','credentials','credentials.json','wallet.dat'].includes(base)||/^id_(?:rsa|dsa|ecdsa|ed25519)(?:$|\.)/.test(base)&&!base.endsWith('.pub')||/\.(?:p12|pfx|key|keystore|ccvault)$/i.test(base)||/^service[-_]account(?:[-_.].*)?\.json$/.test(base))return 'PRIVATE_FILE';
 return null;
}
function secretType(text){
 if(/-----BEGIN (?:[A-Z0-9]+ )*PRIVATE KEY-----/.test(text))return 'PRIVATE_KEY';
 if(/\b(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,}|sb_secret_[A-Za-z0-9_-]{16,}|sk-(?:proj-|svcacct-)?[A-Za-z0-9_-]{24,}|sk_(?:live|test)_[A-Za-z0-9]{16,}|re_[A-Za-z0-9]{24,})\b/.test(text))return 'SECRET_TOKEN';
 for(const match of text.matchAll(/\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g)){
  try{const payload=JSON.parse(atob(match[0].split('.')[1].replace(/-/g,'+').replace(/_/g,'/')));if(payload.role==='service_role')return 'ADMIN_TOKEN';}catch{}
 }
 if(/"type"\s*:\s*"service_account"/.test(text)&&/"private_key"\s*:/.test(text))return 'SERVICE_ACCOUNT';
 return null;
}
export async function inspectPublicPackage(file,{progress=()=>{}}={}){
 const findings=[],services=new Set();let scannedBytes=0,rootHtml='',rootLimited=false,blocked=false,reviewRequired=false;
 const add=(code,path,severity='block')=>{
  if(severity==='block')blocked=true;else reviewRequired=true;
  if(findings.some(f=>f.code===code&&f.path===path))return;
  // Display limits must never suppress a later blocking finding.
  if(findings.length>=40&&severity==='block'){const review=findings.findIndex(f=>f.severity!=='block');if(review>=0)findings.splice(review,1);}
  if(findings.length<40)findings.push({code,path,severity});
 };
 const filenameIssue=pathIssue(file.name);if(filenameIssue)add(filenameIssue,file.name);
 const isZip=/\.zip$/i.test(file.name),isHtml=/\.html?$/i.test(file.name);
 if(/\.(?:7z|rar|tar|gz|bz2|xz)$/i.test(file.name))add('ARCHIVE_NOT_INSPECTED',file.name,'review');
 let archive;
 if(isZip){
  try{archive=await inspectZip(file);}catch(error){
   const limited=['ZIP_TOO_MANY_FILES','ZIP_DIRECTORY_LIMIT','VIEW_EXPANDED_LIMIT','VIEW_FILE_LIMIT','ZIP_UNSUPPORTED_ENTRY'].includes(error.message);
   add(limited?'ARCHIVE_NOT_INSPECTED':error.message,file.name,limited?'review':'block');
   return {kind:'files',blocked,reviewRequired,appReady:false,scannedBytes,files:0,services:[],findings};
  }
 }
 const entries=archive?.entries||[{name:isHtml?'index.html':file.name,length:file.size}];
 const names=new Set(entries.map(e=>e.name)),web=archive?.web||isHtml;
 for(const entry of entries){const issue=pathIssue(entry.name);if(issue)add(issue,entry.name);}
 const project=names.has('package.json')||[...names].some(n=>/^(?:src\/|server\/|api\/|supabase\/functions\/|\.next\/|vite\.config\.|next\.config\.)/.test(n));
 const buildProject=names.has('package.json')||[...names].some(n=>/^(?:vite|next)\.config\./.test(n));
 const kind=web?'app':project?'project':'files';
 if(!web&&project)add('BUILD_REQUIRED',file.name,'review');
 if(web&&isHtml&&file.size>VIEW_FILE_LIMIT)add('VIEW_FILE_LIMIT',file.name);
 for(const entry of entries)if(isZip&&/\.(?:zip|7z|rar|tar|gz|bz2|xz)$/i.test(entry.name))add('NESTED_ARCHIVE',entry.name,'review');
 let completed=0;
 for(const entry of entries){
  if(blocked)break;
  const inspectText=textFile(entry.name)||entry.name==='index.html',decoder=inspectText?new TextDecoder():null;let carry='';
  if(inspectText&&scannedBytes+entry.length>PACKAGE_SCAN_LIMIT){add('SCAN_LIMIT',entry.name,web?'block':'review');break;}
  if(!isZip&&!inspectText)continue;
  const consume=(bytes,final)=>{
   if(!inspectText)return;
   scannedBytes+=bytes.length;const value=decoder.decode(bytes,{stream:!final}),text=carry+value,secret=secretType(text);if(secret)add(secret,entry.name);
   if(/supabase\.(?:co|com)|@supabase\//i.test(text))services.add('Supabase');
   if(/firebase(?:app|io)?\.com|firestore|firebase\/|@firebase\//i.test(text))services.add('Firebase');
   if(/api\.resend\.com|from\s*['"]resend['"]|require\(['"]resend['"]\)/.test(text))services.add('Resend');
   if(web)for(const match of text.matchAll(/["'`](\/api(?:\/[^"'`\s]*)?)["'`]/g)){const resource=match[1].slice(1).split(/[?#]/)[0];if(!names.has(resource))add('RELATIVE_BACKEND',entry.name,'review');}
   if(/(?:from\s*|require\(\s*)['"](?:express|fastify|node:[^'"]+)['"]|Deno\.serve\(/.test(text))add('SERVER_RUNTIME',entry.name,'review');
   if(web&&/\b(?:from\s*|import\s*\(?\s*)['"]https?:\/\//.test(text))add(/\.css$/i.test(entry.name)?'REMOTE_STYLE':'REMOTE_EXECUTABLE',entry.name,/\.css$/i.test(entry.name)?'review':'block');
   if(entry.name==='index.html'){if(rootHtml.length+value.length<=512*1024)rootHtml+=value;else rootLimited=true;}
   carry=text.slice(-2048);
  };
  try{
   if(isZip)await extractZipEntry(file,entry,{collect:false,onChunk:consume});
   else for(let at=0;at<file.size;at+=65536)consume(new Uint8Array(await file.slice(at,Math.min(file.size,at+65536)).arrayBuffer()),at+65536>=file.size);
  }catch(error){add(error.message,entry.name);}
  progress({phase:'inspect',done:++completed,total:entries.length});
 }
 if(web){
  if(rootLimited)add('HTML_INSPECTION_LIMIT','index.html');
  for(const match of rootHtml.matchAll(/<script\b[^>]{0,4096}?\bsrc\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi)){
   const reference=match[1]??match[2]??match[3];if(/^(?:[a-z]+:|\/\/)/i.test(reference)){add('REMOTE_EXECUTABLE','index.html');continue;}
   try{const name=decodeURIComponent(reference.split(/[?#]/)[0]).replace(/^\.?\//,'');if(/\.(?:tsx?|jsx)$/.test(name)||buildProject&&name.startsWith('src/')||name.includes('@vite/'))add('BUILD_REQUIRED','index.html');else if(isZip&&!names.has(name))add('MISSING_RESOURCE',name);else if(!isZip)add('MISSING_RESOURCE',name);}catch{add('INVALID_RESOURCE_PATH','index.html');}
  }
  for(const match of rootHtml.matchAll(/<link\b([^>]{0,4096})>/gi))if(/\brel\s*=\s*["']?stylesheet\b/i.test(match[1])){
   const href=match[1].match(/\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);if(!href)continue;
   const reference=href[1]??href[2]??href[3];if(/^(?:[a-z]+:|\/\/)/i.test(reference)){add('REMOTE_STYLE','index.html','review');continue;}
   try{const name=decodeURIComponent(reference.split(/[?#]/)[0]).replace(/^\.?\//,'');if(!isZip||!names.has(name))add('MISSING_RESOURCE',name);}catch{add('INVALID_RESOURCE_PATH','index.html');}
  }
 }
 return {kind,appReady:web&&!blocked,blocked,reviewRequired,files:entries.length,scannedBytes,expandedBytes:archive?.totalBytes??file.size,services:[...services],findings};
}
export function packageCanPublish(result,destination,reviewAccepted=false){
 if(!result||result.blocked||result.reviewRequired&&!reviewAccepted)return false;
 return destination==='apps'?result.kind==='app'&&result.appReady:result.kind!=='app';
}
