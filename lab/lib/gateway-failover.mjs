import http from 'node:http';
import {PILOT_UPLOAD_LIMIT,UPLOAD_TIMEOUT_MS} from './upload-policy.mjs';
function upstreamRead(url,{method,headers,timeoutMs}){return new Promise((resolve,reject)=>{
  const request=http.request(url,{method,headers},response=>{const chunks=[];let size=0;response.on('data',bytes=>{size+=bytes.length;if(size>PILOT_UPLOAD_LIMIT){response.destroy(Error('GATEWAY_RESPONSE_TOO_LARGE'));return;}chunks.push(bytes);});response.on('error',reject);response.on('end',()=>resolve({status:response.statusCode,headers:response.headers,bytes:Buffer.concat(chunks)}));});
  const timer=setTimeout(()=>request.destroy(Error('GATEWAY_TIMEOUT')),timeoutMs);request.once('close',()=>clearTimeout(timer));request.once('error',reject);request.end();
});}

// The local router is independent of either gateway process. Only safe read
// requests may be retried; payment and management requests never pass through.
export function createGatewayFailover({upstreams,expectedManifest,timeoutMs=UPLOAD_TIMEOUT_MS,onAttempt=()=>{}}){
  const origins=upstreams.map(value=>{const url=new URL(value);if(url.protocol!=='http:'||url.hostname!=='127.0.0.1'||url.pathname!=='/'||url.username||url.password||url.search||url.hash)throw Error('LOCAL_GATEWAY_UPSTREAM_REQUIRED');return url.origin;});
  if(origins.length!==2||new Set(origins).size!==2||typeof expectedManifest!=='function')throw Error('TWO_GATEWAYS_AND_PINNED_ROUTES_REQUIRED');
  if(!Number.isInteger(timeoutMs)||timeoutMs<10||timeoutMs>UPLOAD_TIMEOUT_MS)throw Error('INVALID_GATEWAY_TIMEOUT');
  return http.createServer(async(req,res)=>{
    if(!['GET','HEAD'].includes(req.method)){res.writeHead(405).end();return;}
    let target;try{target=new URL(req.url,'http://gateway.invalid');if(target.origin!=='http://gateway.invalid')throw Error();}catch{res.writeHead(400).end();return;}
    const host=req.headers.host||'';let manifest;try{manifest=await expectedManifest(host.split(':')[0]);}catch{res.writeHead(503,{'X-CellCloud-Error':'SIGNED_STATE_UNAVAILABLE','Cache-Control':'no-store'}).end('CellCloud: SIGNED_STATE_UNAVAILABLE');return;}
    if(!/^[a-f0-9]{64}$/.test(manifest||'')){res.writeHead(404).end('Unknown gateway route');return;}
    let versionMismatch=false;
    for(const [index,origin] of origins.entries()){
      try{
        onAttempt({index,event:'request'});
        const response=await upstreamRead(origin+target.pathname+target.search,{method:req.method,headers:{Host:host,...(req.headers.range?{Range:req.headers.range}: {})},timeoutMs});
        if([502,503,504].includes(response.status))throw Error('UPSTREAM_UNAVAILABLE');
        if(response.status>=200&&response.status<300&&response.headers['x-cellcloud-manifest']!==manifest)throw Error('STALE_GATEWAY_VERSION');
        const headers={};for(const name of ['content-type','content-length','content-disposition','content-range','accept-ranges','cache-control','content-security-policy','x-content-type-options','x-cellcloud-manifest','x-cellcloud-verified','x-cellcloud-sha256']){const value=response.headers[name];if(value!==undefined)headers[name]=value;}
        headers['x-cellcloud-gateway']=String(index===0?'A':'B');onAttempt({index,event:'served',manifest});res.writeHead(response.status,headers).end(req.method==='HEAD'?undefined:response.bytes);return;
      }catch(error){if(error.message==='STALE_GATEWAY_VERSION')versionMismatch=true;onAttempt({index,event:'unavailable',error:error.message});}
    }
    const error=versionMismatch?'VERSION_CONSISTENCY_ERROR':'NO_VERIFIED_GATEWAY';
    res.writeHead(503,{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store','X-CellCloud-Error':error}).end('CellCloud: '+error);
  });
}
