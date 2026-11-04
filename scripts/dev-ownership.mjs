import {fork} from 'node:child_process';
import path from 'node:path';
const root=path.resolve(import.meta.dirname,'..'),children=[];
const payments=process.argv.includes('--payments');
if(payments&&!process.env.CELLCLOUD_KASPA_RPC_URL)throw Error('TESTNET_PAYMENTS_REQUIRE_RPC_CONFIGURATION');
const env={...process.env,CELLCLOUD_PUBLIC_API_URL:'',CELLCLOUD_FRONTEND_PORT:'5191',CELLCLOUD_API_PORT:'6070',CELLCLOUD_GATEWAY_PORT:'6071',CELLCLOUD_GATEWAY_PUBLIC_PORT:'6071',CELLCLOUD_NODE_BASE_PORT:'6081',CELLCLOUD_DATA_DIR:path.join(root,'.local/ownership-lab'),CELLCLOUD_NODES_FILE:'',CELLCLOUD_BIND_HOST:'127.0.0.1',CELLCLOUD_GATEWAY_DOMAIN:'localhost',CELLCLOUD_GATEWAY_SCHEME:'http',CELLCLOUD_ALLOWED_ORIGINS:'http://127.0.0.1:5191,http://localhost:5191',CELLCLOUD_ENABLE_EXPERIMENTAL_OWNERSHIP:'true',CELLCLOUD_ENABLE_OWNED_ALIASES:'true',CELLCLOUD_OWNERSHIP_DOMAIN:'http://127.0.0.1:5191',CELLCLOUD_KASPA_RPC_URL:'',CELLCLOUD_ENABLE_TESTNET_BROADCAST:'false',CELLCLOUD_NODE_QUOTA_BYTES:String(8*1024**3),CELLCLOUD_REPAIR_INTERVAL_MS:'30000',CELLCLOUD_ACCESS_TOKEN:''};
env.CELLCLOUD_ENABLE_PAID_UPDATES=payments&&process.argv.includes('--updates')?'true':'false';
if(payments){env.CELLCLOUD_KASPA_RPC_URL=process.env.CELLCLOUD_KASPA_RPC_URL;env.CELLCLOUD_ENABLE_TESTNET_BROADCAST='true';}
function close(){for(const child of children)child.kill();}
process.on('exit',close);process.on('SIGINT',()=>process.exit());process.on('SIGTERM',()=>process.exit());
function start(file){const child=fork(path.join(root,file),[],{windowsHide:true,env,stdio:['ignore','inherit','inherit','ipc']});children.push(child);child.once('error',error=>{console.error(error.message);process.exit(1);});return child;}
try{
  const build=start('build.mjs');await new Promise((resolve,reject)=>build.once('exit',code=>code===0?resolve():reject(Error('BUILD_FAILED'))));
  const backend=start('lab/server.mjs');await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('START_TIMEOUT')),20000);backend.once('message',()=>{clearTimeout(timer);resolve();});backend.once('exit',()=>{clearTimeout(timer);reject(Error('BACKEND_EXIT'));});});
  const frontend=start('serve.mjs'),viewer=start('scripts/serve-viewer.mjs');for(const child of [backend,frontend,viewer])child.once('exit',code=>process.exit(code||0));
  console.log('Local app: http://127.0.0.1:5191 — signed aliases; '+(payments?'testnet payment review and explicit send enabled':'RPC and payments disabled'));
}catch(error){console.error(error.message);process.exit(1);}
