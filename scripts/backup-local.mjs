import path from 'node:path';
import {createBackup} from '../lab/lib/backup.mjs';
const root=path.resolve(import.meta.dirname,'..'),source=path.join(root,'lab/.local/network-lab'),destination=path.join(root,'.local/backups','network-'+Date.now());
const manifest=await createBackup(source,destination);console.log(JSON.stringify({backup:destination,id:manifest.id,files:manifest.files.length,bytes:manifest.files.reduce((sum,f)=>sum+f.bytes,0),verified:true}));
