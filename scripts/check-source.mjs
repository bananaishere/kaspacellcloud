// Audit exactly the staged Git snapshot. Never print matching secret values.
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import path from 'node:path';
import {createHash} from 'node:crypto';
const exec=promisify(execFile),root=path.resolve(import.meta.dirname,'..');
const {stdout}=await exec('git',['ls-files','--cached','-z'],{cwd:root,maxBuffer:2*1024*1024});
const files=stdout.split('\0').filter(Boolean),problems=[];
if(!files.length)throw Error('Stage the source files before checking the release snapshot.');
for(const file of files){
  const segments=file.split('/'),name=segments.at(-1);
  if(segments.some(s=>['node_modules','dist','.local','.git','.wrangler'].includes(s))||name.startsWith('.env')&&name!=='.env.example'||name.endsWith('.private.json')||name.endsWith('.log')){problems.push(file+' (private/generated path)');continue;}
  if(/\.(png|jpg|jpeg|webp|wasm|ico)$/i.test(file))continue;
  const {stdout:text}=await exec('git',['show',':'+file],{cwd:root,maxBuffer:16*1024*1024});
  if(/-----BEGIN (?:[A-Z ]+ )?PRIVATE KEY-----/.test(text))problems.push(file+' (private key material)');
  if(/\b(?:github_pat_[A-Za-z0-9_]{30,}|gh[pousr]_[A-Za-z0-9]{30,})\b/.test(text))problems.push(file+' (GitHub credential)');
}
for(const required of ['.gitignore','.env.example','package.json','pnpm-lock.yaml','.github/workflows/check.yml','vendor/kaspa/LICENSE'])if(!files.includes(required))problems.push(required+' (missing)');
for(const directory of ['vendor/kaspa','vendor/kaspa-web']){
const {stdout:manifest}=await exec('git',['show',':'+directory+'/SHA256SUMS.json'],{cwd:root});
for(const [name,expected] of Object.entries(JSON.parse(manifest))){
  if(!/^[\w.-]+$/.test(name))throw Error('INVALID_VENDOR_CHECKSUM_PATH');
  const {stdout:bytes}=await exec('git',['show',':'+directory+'/'+name],{cwd:root,encoding:'buffer',maxBuffer:16*1024*1024});
  if(createHash('sha256').update(bytes).digest('hex')!==expected)problems.push(directory+'/'+name+' (checksum mismatch)');
}
}
const {stdout:fixture}=await exec('git',['show',':lab/fixtures/banana_arcade_pwa.html'],{cwd:root,encoding:'buffer',maxBuffer:1024*1024});
if(createHash('sha256').update(fixture).digest('hex')!=='7285b0dceafd56cbe78c40b6865694a243af586749940d5dfb0105378f2e69cc')problems.push('lab/fixtures/banana_arcade_pwa.html (original bytes changed)');
if(problems.length)throw Error('Source snapshot rejected:\n'+problems.join('\n'));
console.log('Staged source checked: '+files.length+' files; private data paths and recognised credential patterns absent.');
