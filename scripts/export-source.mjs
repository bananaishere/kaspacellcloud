import fs from 'node:fs/promises';
import path from 'node:path';
import AdmZip from 'adm-zip';
const root=path.resolve(import.meta.dirname,'..'),zip=new AdmZip(),excluded=new Set(['node_modules','dist','.local','.git','.wrangler']);
async function collect(directory){for(const entry of await fs.readdir(directory,{withFileTypes:true})){if(excluded.has(entry.name)||entry.name.startsWith('.env')&&entry.name!=='.env.example'||entry.name.endsWith('.log')||entry.name.endsWith('.private.json'))continue;const file=path.join(directory,entry.name);if(entry.isDirectory())await collect(file);else if(entry.isFile())zip.addFile(path.relative(root,file).split(path.sep).join('/'),await fs.readFile(file));}}
await collect(root);const output=path.join(root,'.local/releases/kaspa-cellcloud-source.zip');await fs.mkdir(path.dirname(output),{recursive:true});await fs.writeFile(output,zip.toBuffer());console.log(output);
