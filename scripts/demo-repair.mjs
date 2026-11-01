// Destructive fault injection restricted to the copied Banana fixture in the local network lab.
// The source HTML is never edited; the damaged shard must be restored by periodic maintenance.
import fs from 'node:fs/promises';
import path from 'node:path';
import http from 'node:http';
import {hash} from '../lab/lib/integrity.mjs';
const root=path.resolve(import.meta.dirname,'../lab/.local/network-lab'),id='87970df486a1ad24d05502c14e48f115dba461d573e7960ccf61288180e2fa69',expected='7285b0dceafd56cbe78c40b6865694a243af586749940d5dfb0105378f2e69cc';
const headers=process.env.CELLCLOUD_ACCESS_TOKEN?{Authorization:'Bearer '+process.env.CELLCLOUD_ACCESS_TOKEN}:{};
async function status(){const r=await fetch('http://127.0.0.1:5580/api/status',{headers});if(!r.ok)throw Error('NETWORK_LAB_NOT_READY');return r.json();}
const before=await status(),manifestText=await fs.readFile(path.join(root,'coordinator/manifests',id+'.json'),'utf8');
if(hash(manifestText)!==id)throw Error('INVALID_DEMO_MANIFEST');const manifest=JSON.parse(manifestText);
if(manifest.files.length!==1||manifest.files[0].sha256!==expected)throw Error('NOT_THE_BANANA_DEMO');
if(!before.maintenance.enabled||before.storageMode!=='ENDPOINTS')throw Error('AUTOMATIC_REPAIR_NOT_ENABLED');
const digest=manifest.files[0].stripes[0].digests[0],file=path.join(root,'node-0',digest),data=await fs.readFile(file);
if(hash(data)!==digest)throw Error('SHARD_ALREADY_DAMAGED');data[0]^=1;await fs.writeFile(file,data);
console.log('Injected a one-byte fault into one Banana demo shard. Waiting for scheduled repair.');
let after;
for(let attempt=0;attempt<60;attempt++){await new Promise(resolve=>setTimeout(resolve,250));after=await status();if(after.maintenance.totals.shardsRepaired>before.maintenance.totals.shardsRepaired)break;}
if(hash(await fs.readFile(file))!==digest)throw Error('AUTOMATIC_REPAIR_FAILED');
const bytes=await new Promise((resolve,reject)=>http.get('http://127.0.0.1:5581/',{headers:{Host:id.slice(0,32)+'.localhost:5581'}},r=>{const chunks=[];r.on('data',b=>chunks.push(b));r.on('end',()=>{if(r.statusCode!==200)reject(Error('GATEWAY_FAILED'));else resolve(Buffer.concat(chunks));});}).on('error',reject));
if(hash(bytes)!==expected)throw Error('RECONSTRUCTION_MISMATCH');
const result={passed:true,sourceUnchanged:true,reconstructedSha256:expected,maintenance:after.maintenance};await fs.writeFile(path.join(root,'repair-demo-result.json'),JSON.stringify(result,null,2));console.log(JSON.stringify(result,null,2));
