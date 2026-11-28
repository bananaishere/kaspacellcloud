import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
export const bootstrapCsp="default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self' wss: ws://127.0.0.1:* ws://localhost:*; worker-src 'self'; img-src 'self' data: blob:; media-src blob:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";
export async function startViewerServer({root,port=5192,host='127.0.0.1',domain='viewer.localhost',log=()=>{}}={}){
 const allowed=new Map([['/_viewer/','_viewer/index.html'],['/_viewer/index.html','_viewer/index.html'],['/_viewer/viewer.js','_viewer/viewer.js'],['/_viewer/style.css','_viewer/style.css'],['/_viewer/cellcloud-symbol.png','_viewer/cellcloud-symbol.png'],['/_viewer/cellcloud-logo.jpg','_viewer/cellcloud-logo.jpg'],['/_viewer/peer-worker.js','_viewer/peer-worker.js'],['/viewer-sw.js','viewer-sw.js']]);
 const server=http.createServer(async(req,res)=>{
  res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Cache-Control','no-store');res.setHeader('Referrer-Policy','no-referrer');res.setHeader('Content-Security-Policy',bootstrapCsp);res.setHeader('Cross-Origin-Resource-Policy','same-origin');
  try{
   const url=new URL(req.url,'http://'+req.headers.host),suffix='.'+domain;
   if(!url.hostname.endsWith(suffix)||!/^(tn10|main)-(?:a-)?[a-f0-9]{32}$/.test(url.hostname.slice(0,-suffix.length))){res.writeHead(403).end('Publication-specific viewer hostname required');return;}
   if(!['GET','HEAD'].includes(req.method)){res.writeHead(405).end();return;}
   // Ctrl+F5 can reach HTTP without the worker. Serve the isolated bootstrap
   // for document navigation only; missing scripts/API/files remain 404.
   const navigation=req.headers['sec-fetch-mode']==='navigate'&&req.headers['sec-fetch-dest']==='document'&&req.headers.accept?.includes('text/html');
   const pdfAsset=/^\/_viewer\/pdfjs\/(?:pdf(?:\.worker)?\.min\.mjs|LICENSE|(?:standard_fonts|cmaps)\/[A-Za-z0-9_-][A-Za-z0-9_.-]*\.(?:bcmap|pfb|ttf|LICENSE))$/.test(url.pathname);
   const relative=allowed.get(url.pathname)||(pdfAsset?url.pathname.slice(1):null)||(!url.pathname.startsWith('/_viewer/')&&navigation?'_viewer/index.html':null);if(!relative){res.writeHead(404).end('Reopen the original P2P viewer link to reconstruct this site.');return;}
   if(!allowed.has(url.pathname))log({event:'viewer-bootstrap-recovery',path:url.pathname});
   const bytes=await fs.readFile(path.join(root,relative)),ext=path.extname(relative);res.setHeader('Content-Type',['.js','.mjs'].includes(ext)?'text/javascript; charset=utf-8':ext==='.css'?'text/css; charset=utf-8':pdfAsset?'application/octet-stream':'text/html; charset=utf-8');
   if(url.pathname==='/viewer-sw.js')res.setHeader('Service-Worker-Allowed','/');res.writeHead(200).end(req.method==='HEAD'?undefined:bytes);
  }catch{res.writeHead(404).end('Viewer resource unavailable');}
 });
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(port,host,()=>{server.off('error',reject);resolve();});});
 return {port:server.address().port,close:()=>new Promise(resolve=>server.close(resolve))};
}
