import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {randomBytes} from 'node:crypto';
import {createTestBridge} from '../lab/lib/test-bridge.mjs';
import {UPLOAD_TIMEOUT_MS} from '../lab/lib/upload-policy.mjs';
const root=path.resolve(import.meta.dirname,'..'),privateDir=path.join(root,'.local/bridge'),binary=path.join(root,'.local/tools/cloudflared.exe');
const expiresAt=Date.now()+2*60*60*1000,token=randomBytes(32).toString('hex'),children=new Set(),tunnels=new Map(),gatewayTargets=new Map(),origins=(process.env.CELLCLOUD_BRIDGE_ORIGINS||'https://kaspacellcloud.vercel.app,https://kaspacellcloud-bananalab360.vercel.app').split(',').map(value=>value.trim()),allowTestnetBroadcast=process.argv.includes('--payments');
const upstreamApiPort=Number(process.env.CELLCLOUD_BRIDGE_API_PORT||5580),upstreamGatewayPort=Number(process.env.CELLCLOUD_BRIDGE_GATEWAY_PORT||5581);
if([upstreamApiPort,upstreamGatewayPort].some(port=>!Number.isSafeInteger(port)||port<1024||port>65535))throw Error('INVALID_BRIDGE_UPSTREAM_PORT');
await fs.mkdir(privateDir,{recursive:true});await fs.access(binary);
const status=await fetch('http://127.0.0.1:'+upstreamApiPort+'/api/status').then(r=>r.json());if(!Array.isArray(status.nodes)||status.nodes.filter(n=>n.online).length!==6)throw Error('START_LOCAL_NETWORK_LAB_FIRST');
if(allowTestnetBroadcast){const config=await fetch('http://127.0.0.1:'+upstreamApiPort+'/api/kaspa/config').then(r=>r.json());if(config.networkId!=='testnet-10'||config.testnetBroadcastEnabled!==true)throw Error('START_GUARDED_TESTNET_PAYMENT_LAB_FIRST');}
function tunnel(port,host){
  if(tunnels.has(host))return tunnels.get(host);if(tunnels.size>=32)throw Error('TEST_BRIDGE_MAX_32_TUNNELS');
  const promise=new Promise((resolve,reject)=>{
    const args=['tunnel','--no-autoupdate','--metrics','127.0.0.1:0','--url','http://127.0.0.1:'+port,'--http-host-header',host];
    const child=spawn(binary,args,{windowsHide:true,stdio:['ignore','pipe','pipe'],cwd:root});children.add(child);let url,registered=false,tail='';
    const timer=setTimeout(()=>{child.kill();reject(Error('TUNNEL_START_TIMEOUT: '+host));},60000);
    const read=bytes=>{const line=String(bytes);tail=(tail+line).slice(-3000);url=tail.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/)?.[0]||url;registered=registered||line.includes('Registered tunnel connection');if(url&&registered){clearTimeout(timer);resolve(url+'/');}};
    child.stdout.on('data',read);child.stderr.on('data',read);child.once('error',error=>{clearTimeout(timer);reject(error);});child.once('exit',()=>{clearTimeout(timer);children.delete(child);tunnels.delete(host);reject(Error('TUNNEL_CLOSED: '+host));});
  });tunnels.set(host,promise);return promise;
}
async function expose(value){
  const url=new URL(value);if(url.protocol!=='http:'||url.port!==String(upstreamGatewayPort)||url.pathname!=='/'||url.search||url.hash||!/^([a-f0-9]{32}|app-[a-z0-9-]{1,58})\.localhost$/.test(url.hostname))throw Error('UNSAFE_GATEWAY_URL');
  const destination=await tunnel(upstreamGatewayPort,url.host),label=url.hostname.split('.')[0];gatewayTargets.set(label,destination);
  return publicApi+'/gateway/'+label+'/';
}
let publicApi;
const bridge=http.createServer(createTestBridge({token,origins,expiresAt,expose,allowTestnetBroadcast,gatewayTargets,upstream:'http://127.0.0.1:'+upstreamApiPort}));await new Promise(resolve=>bridge.listen(5582,'127.0.0.1',resolve));bridge.requestTimeout=UPLOAD_TIMEOUT_MS;
const admin=http.createServer((req,res)=>{
  if(!['127.0.0.1:5583','localhost:5583'].includes(req.headers.host)||req.headers.origin&&req.headers.origin!=='http://'+req.headers.host){res.writeHead(403).end();return;}
  res.setHeader('Cache-Control','no-store');res.setHeader('Cross-Origin-Resource-Policy','same-origin');res.setHeader('X-Frame-Options','DENY');res.setHeader('Content-Type','text/html; charset=utf-8');
  if(req.url!=='/'){res.writeHead(404).end();return;}
  res.end('<!doctype html><html lang="pt"><meta name="viewport" content="width=device-width"><title>Ponte CellCloud local</title><style>body{max-width:760px;margin:50px auto;padding:25px;background:#171919;color:#eee;font:15px/1.8 monospace}code{overflow-wrap:anywhere;color:#6fc7ba}button{padding:14px;background:#6fc7ba;border:0;cursor:pointer}p{margin:20px 0}</style><h1>Ponte de teste CellCloud</h1><p>API HTTPS: <code>'+publicApi+'</code></p><p>Válida até '+new Date(expiresAt).toLocaleString('pt-PT',{timeZone:'Atlantic/Azores'})+' (Açores). Este computador tem de permanecer ligado.</p><p>O código de acesso é privado. Copia-o e introduz em “Acesso ao serviço” na app Vercel.</p><button id="copy">Copiar código temporário</button><p id="message" role="status"></p><p>'+(allowTestnetBroadcast?'Envio testnet-10 permitido apenas após revisão, assinatura e confirmação explícita. Mainnet e gestão de nós bloqueadas.':'Envio de pagamentos e gestão de nós bloqueados.')+' Apps publicadas ficam acessíveis pelos seus links separados. Para terminar, encerra o processo da ponte.</p><script>document.getElementById("copy").onclick=async()=>{await navigator.clipboard.writeText('+JSON.stringify(token)+');document.getElementById("message").textContent="Código copiado."}</script></html>');
});await new Promise(resolve=>admin.listen(5583,'127.0.0.1',resolve));
function close(){for(const child of children)child.kill();bridge.close();admin.close();}
process.on('exit',close);process.on('SIGINT',()=>process.exit());process.on('SIGTERM',()=>process.exit());
setTimeout(()=>process.exit(),expiresAt-Date.now());
try{
  publicApi=(await tunnel(5582,'127.0.0.1:5582')).replace(/\/$/,'');
  // Warm up the known sites; each app retains an origin separate from API/UI.
  for(const record of [...status.deployments,...status.apps])await expose(record.url);
  await fs.writeFile(path.join(privateDir,'session.private.json'),JSON.stringify({publicApi,origins,expiresAt,token,pid:process.pid,admin:'http://127.0.0.1:5583'},null,2),{mode:0o600});
  console.log(JSON.stringify({ready:true,publicApi,publicGateway:publicApi,admin:'http://127.0.0.1:5583',expiresAt,tunnels:tunnels.size,testnetBroadcastEnabled:allowTestnetBroadcast}));
}catch(error){close();console.error(error.message);process.exit(1);}
