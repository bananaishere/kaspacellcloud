import {LEGACY_UPLOAD_LIMIT} from './lab/lib/large-policy.mjs';
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {PILOT_UPLOAD_LIMIT,UPLOAD_TIMEOUT_MS} from './lab/lib/upload-policy.mjs';
import {localJsonFetch} from './lab/lib/local-json-fetch.mjs';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), 'dist');
const port=Number(process.env.CELLCLOUD_FRONTEND_PORT||5188);
const payPort=Number(process.env.CELLCLOUD_PAY_PORT||5196);
const appPaths=new Set(['home','overview','nodes','deploy','pay','cellpay','applications','apps','vaults','receipts','showcase','orbit','guide','documentation','kasorbit','wallet','files']);
process.on('disconnect',()=>process.exit());
const types = {'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.png':'image/png','.wasm':'application/wasm'};
const server=http.createServer(async (req,res) => {
  const url = new URL(req.url,'http://localhost'), pathname=url.pathname;
  if(pathname.startsWith('/pay-api/')){
    try{
      if(req.headers.origin&&!['http://127.0.0.1:'+port,'http://localhost:'+port].includes(req.headers.origin)){res.writeHead(403).end();return;}
      const chunks=[];let size=0;for await(const b of req){size+=b.length;if(size>65536)throw Error('REQUEST_TOO_LARGE');chunks.push(b);}
      const upstreamPath='/api/'+pathname.slice('/pay-api/'.length);
      const upstream=await localJsonFetch('http://127.0.0.1:'+payPort+upstreamPath+url.search,{method:req.method,headers:{...(req.headers['content-type']?{'Content-Type':req.headers['content-type']}:{})},body:req.method==='GET'?undefined:Buffer.concat(chunks),signal:AbortSignal.timeout(15000),maxResponseBytes:2*1024*1024});
      res.writeHead(upstream.status,{'Content-Type':upstream.headers.get('content-type')||'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}).end(Buffer.from(await upstream.arrayBuffer()));
    }catch(e){res.writeHead(503,{'Content-Type':'application/json'}).end(JSON.stringify({error:e.message}));}return;
  }
  if(pathname.startsWith('/pay-delivery/')){
    try{
      const upstream=await fetch('http://127.0.0.1:'+payPort+pathname.replace(/^\/pay-delivery/,'/delivery')+url.search,{signal:AbortSignal.timeout(15000)});
      const body=Buffer.from(await upstream.arrayBuffer());
      res.writeHead(upstream.status,{'Content-Type':upstream.headers.get('content-type')||'application/octet-stream','Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...(upstream.headers.get('content-disposition')?{'Content-Disposition':upstream.headers.get('content-disposition')}:{})}).end(body);
    }catch(e){res.writeHead(503,{'Content-Type':'application/json'}).end(JSON.stringify({error:e.message}));}return;
  }
  if(pathname.startsWith('/api/')){
    try{
      if(req.headers.origin&&!['http://127.0.0.1:'+port,'http://localhost:'+port].includes(req.headers.origin)){res.writeHead(403).end();return;}
      const chunks=[];let size=0;for await(const b of req){size+=b.length;if(size>LEGACY_UPLOAD_LIMIT)throw Error('UPLOAD_SIZE_LIMIT_EXCEEDED');chunks.push(b);}
      const upstream=await localJsonFetch('http://127.0.0.1:'+(process.env.CELLCLOUD_API_PORT||5220)+req.url,{method:req.method,headers:{...(req.headers['content-type']?{'Content-Type':req.headers['content-type']}:{}),...(req.headers.authorization?{Authorization:req.headers.authorization}:{})},body:req.method==='GET'?undefined:Buffer.concat(chunks),signal:AbortSignal.timeout(UPLOAD_TIMEOUT_MS),maxResponseBytes:req.url.startsWith('/api/vault/content?')?LEGACY_UPLOAD_LIMIT:req.url.startsWith('/api/ownership/publication?')?32*1024*1024:8*1024*1024});
      res.writeHead(upstream.status,{'Content-Type':upstream.headers.get('content-type')||'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}).end(Buffer.from(await upstream.arrayBuffer()));
    }catch(e){res.writeHead(503,{'Content-Type':'application/json'}).end(JSON.stringify({error:e.message}));}return;
  }
  try {
  const decoded=decodeURIComponent(pathname),route=decoded.replace(/^\/+|\/+$/g,'');
  const appRoute=appPaths.has(route)||route.startsWith('pay/')||route==='checkout'||route.startsWith('checkout/')||route==='merchant'||route.startsWith('merchant/');
  const file = path.resolve(root,'.'+(decoded==='/'||appRoute?'/index.html':decoded));
  if (!file.startsWith(root + path.sep)) { res.writeHead(403).end(); return; }
  const body = await fs.readFile(file); res.writeHead(200,{'Content-Type':types[path.extname(file)] || 'application/octet-stream','Cache-Control':'no-store'}); res.end(body);
  } catch { res.writeHead(404).end('Not found'); }
}).listen(port,'127.0.0.1',()=>console.log('Local: http://127.0.0.1:'+port));
server.requestTimeout=UPLOAD_TIMEOUT_MS;

if(process.env.CELLCLOUD_MEMORY_DIAGNOSTICS==='true')setInterval(()=>process.send?.({memory:process.memoryUsage()}),500).unref();
