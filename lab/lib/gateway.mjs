import {sendEntryStream} from './stream-storage.mjs';
import http from 'node:http';
import fs from 'node:fs/promises';
import {driveView,fileType,safeDriveInline,sendBytes} from './drive-view.mjs';
import {storedVaultHeader,isVaultManifest} from './vault-header.mjs';
// Each deployment has its own origin; HTML cannot access dashboard controls.
export function createGateway({storage,domain,resolveDeployment}){return http.createServer(async(req,res)=>{
  try{
    const host=req.headers.host?.split(':')[0],deployment=await resolveDeployment(host);
    if(!deployment){res.writeHead(404).end('Unknown deployment origin');return;}
    if(req.method!=='GET'&&req.method!=='HEAD'){res.writeHead(405).end();return;}
    const url=new URL(req.url,'http://localhost'),manifest=await storage.manifest(deployment.id),drive=manifest.mode==='drive'||!manifest.files.some(file=>file.name==='index.html');
    const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-CellCloud-Manifest':deployment.id,'X-CellCloud-Verified':'sha256','Content-Security-Policy':"frame-ancestors 'none'; object-src 'none'; base-uri 'self'"};
    if(isVaultManifest(manifest)){
      const vaultHeader=await storedVaultHeader(storage,deployment.id);
      if(url.pathname==='/_cellcloud/vault.js'){const bytes=await fs.readFile(new URL('../../dist/vault.js',import.meta.url));res.writeHead(200,{...headers,'Content-Type':'text/javascript; charset=utf-8'}).end(req.method==='HEAD'?undefined:bytes);return;}
      if(url.pathname==='/'&&url.searchParams.get('__cellcloud')==='vault-header'){const bytes=Buffer.from(JSON.stringify({header:vaultHeader}));res.writeHead(200,{...headers,'Content-Type':'application/json','Content-Length':bytes.length}).end(req.method==='HEAD'?undefined:bytes);return;}
      if(url.pathname==='/'){
        const config=JSON.stringify({manifestId:deployment.id,owner:vaultHeader.owner});
        const html=Buffer.from('<!doctype html><html lang="pt"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>CellCloud · Cofre privado</title><style>body{margin:0;background:#171919;color:#edeee8;font:14px/1.8 ui-monospace,monospace}main{max-width:900px;margin:40px auto;padding:24px}button,input,a.primary{font:inherit;padding:12px;border:1px solid #3b514c;border-radius:4px 16px 4px 16px;background:#24312e;color:inherit}button:disabled{opacity:.5}input:not([type=checkbox]){display:block;width:100%;box-sizing:border-box}label{display:block;margin:16px 0}.surface{padding:24px;margin:20px 0;border:1px solid #3b514c}.vault-form{display:grid;gap:16px}.vault-preview{max-width:100%;max-height:500px}.vault-text{white-space:pre-wrap;overflow-wrap:anywhere}a{color:#6fc7ba}.publication-actions{display:flex;gap:16px;align-items:center;flex-wrap:wrap}dialog{background:#202323;color:#edeee8;border:1px solid #6fc7ba;width:min(500px,80vw)}dialog::backdrop{background:#000b}.vault-experiment{color:#bacbc5;font-size:12px}</style><div id="root"></div><script>window.CELLCLOUD_VAULT='+config+';</script><script src="/_cellcloud/vault.js" type="module"></script>');
        res.writeHead(200,{...headers,'Content-Type':'text/html; charset=utf-8','Content-Length':html.length}).end(req.method==='HEAD'?undefined:html);return;
      }
    }
    if(url.pathname==='/'&&url.searchParams.get('__cellcloud')==='original-zip'){
      if(manifest.originalArchive?.length>64*1024**2){await sendEntryStream(req,res,storage,manifest.originalArchive,{type:'application/zip',name:manifest.originalArchive.name,attachment:true,headers});return;}
      const bytes=await storage.readOriginalArchive(deployment.id);sendBytes(req,res,bytes,{type:'application/zip',name:manifest.originalArchive.name,attachment:true,headers:{...headers,'X-CellCloud-SHA256':manifest.originalArchive.sha256}});return;
    }
    if(url.pathname==='/'&&drive){const html=Buffer.from(driveView(manifest,deployment.id,url.searchParams.get('lang')||'en'));res.writeHead(200,{...headers,'Content-Type':'text/html; charset=utf-8','Content-Length':html.length,'X-CellCloud-Verified':'manifest-sha256','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"}).end(req.method==='HEAD'?undefined:html);return;}
    const name=decodeURIComponent(url.pathname.slice(1)||'index.html'),entry=manifest.files.find(f=>f.name===name);if(!entry)throw Error('FILE_NOT_FOUND');if(entry.length>64*1024**2){await sendEntryStream(req,res,storage,entry,{type:drive&&!safeDriveInline(name)?'application/octet-stream':fileType(name),attachment:url.searchParams.get('__cellcloud')==='download'||drive&&!safeDriveInline(name),headers:{...headers,...(drive?{'Content-Security-Policy':"sandbox; default-src 'none'; frame-ancestors 'none'; base-uri 'none'"}:{})}});return;}const bytes=await storage.read(deployment.id,name),attachment=url.searchParams.get('__cellcloud')==='download'||drive&&!safeDriveInline(name);
    sendBytes(req,res,bytes,{type:drive&&!safeDriveInline(name)?'application/octet-stream':fileType(name),name,attachment,headers:{...headers,...(drive?{'Content-Security-Policy':"sandbox; default-src 'none'; frame-ancestors 'none'; base-uri 'none'"}:{})}});
  }catch(e){res.writeHead(e.message==='FILE_NOT_FOUND'?404:503,{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store'}).end('CellCloud: '+e.message);}
});
}
