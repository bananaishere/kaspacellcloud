import {fork} from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import {randomBytes} from 'node:crypto';
const root=path.resolve(import.meta.dirname,'..'),data=path.join(root,'lab/.local/network-lab'),children=[];
await fs.mkdir(data,{recursive:true});
const env={...process.env,CELLCLOUD_API_PORT:'5580',CELLCLOUD_GATEWAY_PORT:'5581',CELLCLOUD_GATEWAY_PUBLIC_PORT:'5581',CELLCLOUD_GATEWAY_DOMAIN:'localhost',CELLCLOUD_GATEWAY_SCHEME:'http',CELLCLOUD_BIND_HOST:'127.0.0.1',CELLCLOUD_DATA_DIR:path.join(data,'coordinator'),CELLCLOUD_FRONTEND_PORT:'5190',CELLCLOUD_ALLOWED_ORIGINS:'http://127.0.0.1:5190,http://localhost:5190',CELLCLOUD_REPAIR_INTERVAL_MS:'5000'};
function close(){for(const child of children)child.kill();}
process.on('exit',close);process.on('SIGINT',()=>{close();process.exit();});process.on('SIGTERM',()=>{close();process.exit();});
function spawn(file,extra={}){const child=fork(path.join(root,file),[],{stdio:['inherit','inherit','inherit','ipc'],env:{...env,...extra}});children.push(child);child.on('error',e=>{console.error(e.message);close();process.exitCode=1;});return child;}
async function ready(child){await new Promise((resolve,reject)=>{const timeout=setTimeout(()=>reject(Error('START_TIMEOUT')),15000);child.once('message',()=>{clearTimeout(timeout);resolve();});child.once('exit',code=>{clearTimeout(timeout);reject(Error('CHILD_EXIT_'+code));});child.once('error',reject);});}
const build=spawn('build.mjs');await new Promise((resolve,reject)=>build.once('exit',code=>code===0?resolve():reject(Error('BUILD_FAILED'))));
const nodes=[];
for(let id=0;id<6;id++){
  const token=randomBytes(32).toString('hex'),port=5591+id;nodes.push({id,url:'http://127.0.0.1:'+port,token});
  await ready(spawn('lab/node.mjs',{CELLCLOUD_NODE_ID:String(id),CELLCLOUD_NODE_PORT:String(port),CELLCLOUD_NODE_BIND_HOST:'127.0.0.1',CELLCLOUD_NODE_TOKEN:token,CELLCLOUD_NODE_DATA_DIR:path.join(data,'node-'+id)}));
}
const config=path.join(data,'nodes.private.json');await fs.writeFile(config,JSON.stringify(nodes,null,2));
await ready(spawn('lab/server.mjs',{CELLCLOUD_NODES_FILE:config}));spawn('serve.mjs');
console.log('Network lab: http://127.0.0.1:5190 — six authenticated independent node endpoints; no external servers');
for(const child of children.slice(1))child.on('exit',code=>{close();process.exit(code||0);});
