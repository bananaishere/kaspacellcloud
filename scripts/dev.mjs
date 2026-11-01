import { fork } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const root=new URL('../',import.meta.url),children=[];
function spawn(file){const child=fork(fileURLToPath(new URL(file,root)),[],{stdio:'inherit',env:{...process.env,CELLCLOUD_API_PORT:process.env.CELLCLOUD_API_PORT||'5220',CELLCLOUD_GATEWAY_PORT:process.env.CELLCLOUD_GATEWAY_PORT||'5221',CELLCLOUD_NODE_BASE_PORT:process.env.CELLCLOUD_NODE_BASE_PORT||'5231'}});children.push(child);return child;}
const build=spawn('build.mjs');await new Promise((resolve,reject)=>{build.once('exit',code=>code===0?resolve():reject(Error('Build failed')));build.once('error',reject);});
function close(){for(const child of children)child.kill();}
process.on('SIGINT',()=>{close();process.exit();});process.on('SIGTERM',()=>{close();process.exit();});process.on('exit',close);
const backend=spawn('lab/server.mjs');
await new Promise((resolve,reject)=>{backend.once('message',resolve);backend.once('exit',code=>reject(Error('Backend failed to start: '+code)));backend.once('error',reject);});
spawn('serve.mjs');
for(const child of children.slice(1))child.on('exit',code=>{close();process.exit(code||0);});
