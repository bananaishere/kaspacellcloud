// Test harness: three unchanged logical storage-node servers in worker isolates.
// Two instances preserve the six-slot codec while giving two OS failure domains.
import fs from 'node:fs/promises';
import {Worker} from 'node:worker_threads';
const config=JSON.parse(await fs.readFile(process.argv[2],'utf8')),workers=[];
if(!Array.isArray(config.nodes)||config.nodes.length!==3)throw Error('THREE_LOGICAL_NODES_PER_INSTANCE_REQUIRED');
const close=async()=>{await Promise.all(workers.map(worker=>worker.terminate()));};
process.on('SIGTERM',()=>close().finally(()=>process.exit()));process.on('SIGINT',()=>close().finally(()=>process.exit()));process.on('disconnect',()=>close().finally(()=>process.exit()));
for(const node of config.nodes){
  if(!Number.isInteger(node.id)||node.id<0||node.id>5||!Number.isInteger(node.port)||node.port<1024||typeof node.token!=='string'||node.token.length<32||typeof node.directory!=='string')throw Error('INVALID_ISOLATED_NODE');
  const worker=new Worker(new URL('./node.mjs',import.meta.url),{argv:[],stdout:true,stderr:true,env:{...process.env,CELLCLOUD_NODE_ID:String(node.id),CELLCLOUD_NODE_PORT:String(node.port),CELLCLOUD_NODE_DATA_DIR:node.directory,CELLCLOUD_NODE_TOKEN:node.token,CELLCLOUD_NODE_BIND_HOST:'127.0.0.1'}});
  worker.stdout.resume();worker.stderr.resume();worker.once('error',error=>{console.error(error.message);process.exitCode=1;close().finally(()=>process.exit(1));});workers.push(worker);
}
for(const node of config.nodes){let ready=false;for(let attempt=0;attempt<100;attempt++){try{const response=await fetch('http://127.0.0.1:'+node.port+'/health',{headers:{Authorization:'Bearer '+node.token},signal:AbortSignal.timeout(500)});if(response.ok&&(await response.json()).id===node.id){ready=true;break;}}catch{}await new Promise(resolve=>setTimeout(resolve,25));}if(!ready)throw Error('ISOLATED_NODE_START_TIMEOUT');}
process.send?.({nodesReady:true});
let coordinatorStarted=false;
process.on('message',async message=>{
  if(message?.startCoordinator!==true||coordinatorStarted||!config.coordinator)return;coordinatorStarted=true;
  try{Object.assign(process.env,config.coordinator);await import('./server.mjs');}catch(error){console.error(error.message);await close();process.exit(1);}
});
