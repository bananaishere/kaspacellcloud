import http from 'node:http';
import {driveView,fileType,safeDriveInline,sendBytes} from './drive-view.mjs';
// Each deployment has its own origin; HTML cannot access dashboard controls.
export function createGateway({storage,domain,resolveDeployment}){return http.createServer(async(req,res)=>{
  try{
    const host=req.headers.host?.split(':')[0],deployment=await resolveDeployment(host);
    if(!deployment){res.writeHead(404).end('Unknown deployment origin');return;}
    if(req.method!=='GET'&&req.method!=='HEAD'){res.writeHead(405).end();return;}
    const url=new URL(req.url,'http://localhost'),manifest=await storage.manifest(deployment.id),drive=manifest.mode==='drive'||!manifest.files.some(file=>file.name==='index.html');
    const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-CellCloud-Manifest':deployment.id,'X-CellCloud-Verified':'sha256','Content-Security-Policy':"frame-ancestors 'none'; object-src 'none'; base-uri 'self'"};
    if(url.pathname==='/'&&url.searchParams.get('__cellcloud')==='original-zip'){
      const bytes=await storage.readOriginalArchive(deployment.id);sendBytes(req,res,bytes,{type:'application/zip',name:manifest.originalArchive.name,attachment:true,headers:{...headers,'X-CellCloud-SHA256':manifest.originalArchive.sha256}});return;
    }
    if(url.pathname==='/'&&drive){const html=Buffer.from(driveView(manifest,deployment.id,url.searchParams.get('lang')||'pt'));res.writeHead(200,{...headers,'Content-Type':'text/html; charset=utf-8','Content-Length':html.length,'X-CellCloud-Verified':'manifest-sha256','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"}).end(req.method==='HEAD'?undefined:html);return;}
    const name=decodeURIComponent(url.pathname.slice(1)||'index.html'),bytes=await storage.read(deployment.id,name),attachment=url.searchParams.get('__cellcloud')==='download'||drive&&!safeDriveInline(name);
    sendBytes(req,res,bytes,{type:drive&&!safeDriveInline(name)?'application/octet-stream':fileType(name),name,attachment,headers:{...headers,...(drive?{'Content-Security-Policy':"sandbox; default-src 'none'; frame-ancestors 'none'; base-uri 'none'"}:{})}});
  }catch(e){res.writeHead(e.message==='FILE_NOT_FOUND'?404:503,{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store'}).end('CellCloud: '+e.message);}
});
}
