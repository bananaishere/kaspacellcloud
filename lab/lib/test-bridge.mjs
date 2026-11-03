import {createHash,timingSafeEqual} from 'node:crypto';
import {PILOT_UPLOAD_LIMIT,UPLOAD_TIMEOUT_MS} from './upload-policy.mjs';
import {localJsonFetch} from './local-json-fetch.mjs';
const digest=value=>createHash('sha256').update(String(value||'')).digest();
const readRoutes=new Set(['/api/status','/api/kaspa/config','/api/ownership/state','/api/ownership/publication','/api/vault/header','/api/vault/content']);
const writeRoutes=new Set(['/api/inspect','/api/publish','/api/verify','/api/version','/api/ownership/challenge','/api/ownership/authorize','/api/kaspa/status','/api/kaspa/snapshot','/api/kaspa/prepare','/api/kaspa/validate','/api/kaspa/receipts','/api/kaspa/payment-status']);
export function createTestBridge({token,origins,upstream='http://127.0.0.1:5580',expiresAt,expose,fetcher=localJsonFetch,allowTestnetBroadcast=false,gatewayTargets=new Map()}){
  if(typeof token!=='string'||token.length<32||!Number.isFinite(expiresAt)||!Array.isArray(origins)||!origins.length||origins.some(origin=>new URL(origin).origin!==origin||!origin.startsWith('https://')))throw Error('INVALID_BRIDGE_CONFIG');
  const target=new URL(upstream);if(!['127.0.0.1','localhost'].includes(target.hostname)||target.protocol!=='http:'||target.pathname!=='/')throw Error('BRIDGE_REQUIRES_LOCAL_UPSTREAM');
  let active=0,windowStart=Date.now(),requests=0;
  const allowed=new Set(origins),rewrite=async data=>{
    if(Array.isArray(data.deployments))data.deployments=await Promise.all(data.deployments.map(async item=>({...item,url:await expose(item.url)})));
    if(Array.isArray(data.apps))data.apps=await Promise.all(data.apps.map(async item=>({...item,url:await expose(item.url)})));
    if(typeof data.url==='string')data.url=await expose(data.url);
    return data;
  };
  return async(req,res)=>{
    res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Vary','Origin');
    const json=(status,data)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'}).end(JSON.stringify(data));};
    try{
      if(Date.now()>=expiresAt){json(410,{error:'TEST_BRIDGE_EXPIRED'});return;}
      const origin=req.headers.origin;if(origin&&!allowed.has(origin)){json(403,{error:'TEST_BRIDGE_ORIGIN_DENIED'});return;}
      if(origin)res.setHeader('Access-Control-Allow-Origin',origin);
      res.setHeader('Access-Control-Allow-Methods','GET, POST, OPTIONS');res.setHeader('Access-Control-Allow-Headers','Content-Type, Authorization');res.setHeader('Access-Control-Max-Age','300');
      const url=new URL(req.url,'http://localhost'),route=url.pathname;
      // Public links only redirect to already provisioned, isolated content
      // origins. Never proxy HTML onto the authenticated API origin.
      if(req.method==='GET'&&/^\/gateway\/([a-f0-9]{32}|app-[a-z0-9-]{1,58})\/$/.test(route)){
        const destination=gatewayTargets.get(route.split('/')[2]);
        if(!destination){json(404,{error:'GATEWAY_NOT_PREPARED'});return;}
        const content=new URL(destination);if(content.protocol!=='https:'||content.username||content.password||content.pathname!=='/'||content.search||content.hash||!content.hostname.endsWith('.trycloudflare.com'))throw Error('INVALID_CONTENT_ORIGIN');
        res.writeHead(302,{Location:content.href,'Referrer-Policy':'no-referrer'}).end();return;
      }
      const broadcast=route==='/api/kaspa/broadcast'&&allowTestnetBroadcast===true;
      const methodAllowed=req.method==='GET'?readRoutes.has(route):req.method==='POST'?writeRoutes.has(route)||broadcast:req.method==='OPTIONS'&&(readRoutes.has(route)||writeRoutes.has(route)||broadcast);
      if(!methodAllowed){json(403,{error:'TEST_BRIDGE_ROUTE_DENIED'});return;}
      if(req.method==='OPTIONS'){res.writeHead(204).end();return;}
      if(!timingSafeEqual(digest(req.headers.authorization),digest('Bearer '+token))){json(401,{error:'Ponte de teste: introduz o código temporário mostrado neste computador.'});return;}
      if(Date.now()-windowStart>=60000){windowStart=Date.now();requests=0;}
      if(++requests>120||active>=8){json(429,{error:'TEST_BRIDGE_RATE_LIMIT'});return;}
      active++;
      try{
        const chunks=[];let size=0;for await(const chunk of req){size+=chunk.length;if(size>PILOT_UPLOAD_LIMIT)throw Error('UPLOAD_SIZE_LIMIT_EXCEEDED');chunks.push(chunk);}
        if(broadcast){
          const payload=JSON.parse(Buffer.concat(chunks).toString()||'{}');
          if(payload.confirmTestnetBroadcast!==true||!/^[a-f0-9]{64}$/.test(payload.transactionId||'')||typeof payload.draftId!=='string'||payload.draftId.length>100||!payload.draftId.length){json(400,{error:'EXPLICIT_TESTNET_SEND_REQUIRED'});return;}
          const check=await fetcher(target.origin+'/api/kaspa/config',{signal:AbortSignal.timeout(12000)});
          const config=await check.json();
          if(!check.ok||config.networkId!=='testnet-10'||config.testnetBroadcastEnabled!==true){json(403,{error:'TESTNET_BRIDGE_BROADCAST_NOT_READY'});return;}
        }
        const response=await fetcher(target.origin+url.pathname+url.search,{method:req.method,headers:req.headers['content-type']?{'Content-Type':req.headers['content-type']}:{},body:req.method==='POST'?Buffer.concat(chunks):undefined,signal:AbortSignal.timeout(UPLOAD_TIMEOUT_MS),maxResponseBytes:route==='/api/vault/content'?PILOT_UPLOAD_LIMIT:8*1024*1024});
        if(route==='/api/vault/content'&&response.ok){const bytes=Buffer.from(await response.arrayBuffer());res.writeHead(200,{'Content-Type':'application/octet-stream','Content-Length':bytes.length}).end(bytes);return;}
        const data=await response.json();
        if(response.ok){if(route==='/api/kaspa/config'){const enabled=allowTestnetBroadcast===true&&data.networkId==='testnet-10'&&data.testnetBroadcastEnabled===true;data.testnetBroadcastEnabled=enabled;data.broadcastEnabled=enabled;data.updatePaymentsEnabled=enabled&&data.updatePaymentsEnabled===true;}if(route!=='/api/ownership/publication')await rewrite(data);}
        json(response.status,data);
      }finally{active--;}
    }catch(e){json(502,{error:'TEST_BRIDGE_ERROR: '+e.message+'. Se estavas a publicar, consulta a lista antes de repetir.'});}
  };
}
