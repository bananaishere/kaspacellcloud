import path from 'node:path';
import {createBackup} from '../lab/lib/backup.mjs';
const root=path.resolve(import.meta.dirname,'..'),source=process.argv[2]?path.resolve(process.argv[2]):path.join(root,'lab/.local/network-lab'),destination=path.join(root,'.local/backups',path.basename(source)+'-'+Date.now());
const manifest=await createBackup(source,destination);console.log(JSON.stringify({backup:destination,id:manifest.id,files:manifest.files.length,bytes:manifest.files.reduce((sum,f)=>sum+f.bytes,0),verified:true}));
