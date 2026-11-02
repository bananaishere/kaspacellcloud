import {createHash,timingSafeEqual} from 'node:crypto';
const digest=value=>createHash('sha256').update(String(value||'')).digest();
const readRoutes=new Set(['/api/status','/api/kaspa/config','/api/ownership/state','/api/ownership/publication']);
const writeRoutes=new Set(['/api/inspect','/api/publish','/api/verify','/api/version','/api/ownership/challenge','/api/ownership/authorize','/api/kaspa/status','/api/kaspa/snapshot','/api/kaspa/prepare','/api/kaspa/validate','/api/kaspa/receipts','/api/kaspa/payment-status']);
export function createTestBridge({token,origins,upstream='http://127.0.0.1:5580',expiresAt,expose,fetcher=fetch}){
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
      const methodAllowed=req.method==='GET'?readRoutes.has(route):req.method==='POST'?writeRoutes.has(route):req.method==='OPTIONS'&&(readRoutes.has(route)||writeRoutes.has(route));
      if(!methodAllowed){json(403,{error:'TEST_BRIDGE_ROUTE_DENIED'});return;}
      if(req.method==='OPTIONS'){res.writeHead(204).end();return;}
      if(!timingSafeEqual(digest(req.headers.authorization),digest('Bearer '+token))){json(401,{error:'Ponte de teste: introduz o código temporário mostrado neste computador.'});return;}
      if(Date.now()-windowStart>=60000){windowStart=Date.now();requests=0;}
      if(++requests>120||active>=8){json(429,{error:'TEST_BRIDGE_RATE_LIMIT'});return;}
      active++;
      try{
        const chunks=[];let size=0;for await(const chunk of req){size+=chunk.length;if(size>50*1024*1024)throw Error('LIMIT_50_MB');chunks.push(chunk);}
        const response=await fetcher(target.origin+url.pathname+url.search,{method:req.method,headers:req.headers['content-type']?{'Content-Type':req.headers['content-type']}:{},body:req.method==='POST'?Buffer.concat(chunks):undefined,signal:AbortSignal.timeout(120000)});
        const data=await response.json();
        if(response.ok){if(route==='/api/kaspa/config'){data.testnetBroadcastEnabled=false;data.broadcastEnabled=false;data.updatePaymentsEnabled=false;}if(route!=='/api/ownership/publication')await rewrite(data);}
        json(response.status,data);
      }finally{active--;}
    }catch(e){json(502,{error:'TEST_BRIDGE_ERROR: '+e.message+'. Se estavas a publicar, consulta a lista antes de repetir.'});}
  };
}
