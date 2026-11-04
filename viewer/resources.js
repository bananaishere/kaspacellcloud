import {validateBundle,hashBlob} from './cache.js';
import {inspectZip,extractZipEntry,VIEW_FILE_LIMIT} from './zip.js';
import {resourceName,mime,siteCsp} from './policy.js';

export async function prepareBundle(record,network,id){
 const entries=validateBundle(record,network,id),files=new Map(record.files.map(item=>[item.index,item.blob]));
 // Verify every raw stored source, including the ZIP. An editable derived index
 // is never trusted as a substitute for a manifest-bound SHA-256.
 for(const [index,blob] of files)if(await hashBlob(blob)!==entries[index].sha256)throw Error('VIEWER_FILE_HASH_MISMATCH');
 const archive=record.manifest.files.length===1&&/\.zip$/i.test(record.manifest.files[0].name)?files.get(0):null;
 let zip=null,archiveError='';if(archive)try{zip=await inspectZip(archive);}catch(error){archiveError=error.message;}
 const catalog=zip?zip.entries:record.manifest.files.map((entry,index)=>({name:entry.name,length:entry.length,index}));
 const singleHtml=!zip&&catalog.length===1&&/\.html?$/i.test(catalog[0].name);
 let web=zip?zip.web:singleHtml||catalog.some(e=>e.name==='index.html');
 if(web&&!zip&&catalog.some(entry=>entry.length>VIEW_FILE_LIMIT))throw Error('VIEW_FILE_LIMIT');
 if(web&&catalog.some(entry=>entry.name.startsWith('_viewer/')||entry.name==='viewer-sw.js')){if(!archive)throw Error('VIEWER_RESERVED_PATH');archiveError='VIEWER_RESERVED_PATH';web=false;zip=null;}
 const visible=archive&&!zip?record.manifest.files.map((entry,index)=>({name:entry.name,length:entry.length,index})):catalog;
 return {record,files,archive,zip,catalog:visible,web,singleHtml,archiveError};
}
function range(header,length){
 if(!header)return null;const match=/^bytes=(\d*)-(\d*)$/.exec(header);if(!match||!length||!match[1]&&!match[2])throw Error('INVALID_RANGE');
 let start,end;if(!match[1]){const count=Number(match[2]);if(!Number.isSafeInteger(count)||count<=0)throw Error('INVALID_RANGE');start=Math.max(0,length-count);end=length-1;}else{start=Number(match[1]);end=match[2]?Math.min(Number(match[2]),length-1):length-1;}
 if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start<0||start>=length||end<start)throw Error('INVALID_RANGE');return {start,end};
}
export async function serveResource(prepared,path,request){
 const headers=new Headers({'Content-Security-Policy':siteCsp,'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Cache-Control':'no-store','Cross-Origin-Resource-Policy':'same-origin','Accept-Ranges':'bytes'});
 if(!['GET','HEAD'].includes(request.method))return new Response('Method not allowed',{status:405,headers});
 let name;try{name=resourceName(path);}catch{return new Response('Invalid resource path',{status:400,headers});}
 if(!name||name.endsWith('/'))name+='index.html';
 let entry=prepared.catalog.find(item=>item.name===name);
 // Extensionless navigation is a SPA route. Missing JS/CSS/images never receive
 // index.html and therefore cannot silently execute the wrong resource.
 if(!entry&&request.mode==='navigate'&&!name.split('/').at(-1).includes('.'))entry=prepared.catalog.find(item=>item.name==='index.html');
 if(!entry&&prepared.singleHtml&&name==='index.html')entry=prepared.catalog[0];
 if(!entry)return new Response('Resource not found in verified publication',{status:404,headers});
 const body=prepared.zip?await extractZipEntry(prepared.archive,entry):new Uint8Array(await prepared.files.get(entry.index).arrayBuffer());
 headers.set('Content-Type',mime(entry.name));let partial;
 try{partial=range(request.headers.get('Range'),body.length);}catch{headers.set('Content-Range','bytes */'+body.length);return new Response(null,{status:416,headers});}
 if(partial){headers.set('Content-Range',`bytes ${partial.start}-${partial.end}/${body.length}`);headers.set('Content-Length',String(partial.end-partial.start+1));return new Response(request.method==='HEAD'?null:body.slice(partial.start,partial.end+1),{status:206,headers});}
 headers.set('Content-Length',String(body.length));return new Response(request.method==='HEAD'?null:body,{headers});
}
