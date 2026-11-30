import fs from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {createHash} from 'node:crypto';
import {build} from 'esbuild';
const exec=promisify(execFile),root=path.resolve(import.meta.dirname,'..');
const tests=['test/peer-codec.test.mjs','test/peer-node.test.mjs','test/operator-node.test.mjs','test/peer-backup.test.mjs','test/peer-replication.test.mjs','test/upload-admission.test.mjs','test/peer-relay.test.mjs'];
const entries=['peer/cli.mjs','peer/relay-service.mjs','scripts/prepare-peer-config.mjs','scripts/peer-backup.mjs',...tests];
const dependencies=['@noble/curves','@noble/hashes','ws','libp2p','@libp2p/websockets','@libp2p/circuit-relay-v2','@libp2p/identify','@libp2p/crypto','@libp2p/utils','@chainsafe/libp2p-noise','@chainsafe/libp2p-yamux','@multiformats/multiaddr'];
const releaseVersion='0.2.0-testnet.5';
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const safe=file=>typeof file==='string'&&!path.isAbsolute(file)&&!file.includes('\\')&&file.split('/').every(p=>p&&p!=='.'&&p!=='..'&&!p.startsWith('.'));
async function bytes(file){const absolute=path.join(root,file),stat=await fs.lstat(absolute);if(!stat.isFile()||stat.isSymbolicLink())throw Error('UNSAFE_NODE_EXPORT_SOURCE');return fs.readFile(absolute);}
export async function exportNode(destination){
 const target=path.resolve(destination),relative=path.relative(root,target);
 if(!relative||!relative.startsWith('..'+path.sep)&&!path.isAbsolute(relative))throw Error('NODE_REPOSITORY_MUST_BE_SEPARATE');
 try{await fs.lstat(target);throw Error('NODE_EXPORT_DESTINATION_EXISTS');}catch(error){if(error.code!=='ENOENT')throw error;}
 const parent=JSON.parse(await fs.readFile(path.join(root,'package.json'),'utf8'));
 const graph=await build({absWorkingDir:root,entryPoints:entries,bundle:true,write:false,outdir:'.local/node-export-graph',platform:'node',format:'esm',packages:'external',metafile:true,logLevel:'silent'});
 const source=Object.keys(graph.metafile.inputs).sort();
 for(const file of source){
  if(!safe(file)||!file.match(/^(peer|protocol|src|lab|viewer|scripts|test)\/.*\.(mjs|js)$/)||file.endsWith('.jsx'))throw Error('UNEXPECTED_NODE_EXPORT_SOURCE');
 }
 for(const output of Object.values(graph.metafile.outputs))for(const item of output.imports){
  if(!item.external||item.path.startsWith('node:'))continue;
  const name=item.path.startsWith('@')?item.path.split('/').slice(0,2).join('/'):item.path.split('/')[0];
  if(!dependencies.includes(name))throw Error('UNEXPECTED_NODE_DEPENDENCY');
 }
 const {stdout:commit}=await exec('git',['rev-parse','HEAD'],{cwd:root});const files=new Map();
 for(const file of source){
  const content=await bytes(file),{stdout:reviewed}=await exec('git',['show','HEAD:'+file],{cwd:root,encoding:'buffer',maxBuffer:16*1024**2});
  if(sha(content)!==sha(reviewed))throw Error('COMMIT_NODE_RUNTIME_CHANGES_BEFORE_EXPORT');files.set(file,content);
 }
 const sums=JSON.parse(await fs.readFile(path.join(root,'vendor/kaspa/SHA256SUMS.json'),'utf8'));
 for(const file of [...Object.keys(sums),'PROVENANCE.md','SHA256SUMS.json']){
  if(!safe(file)||file.includes('/'))throw Error('UNSAFE_VENDOR_MANIFEST');
  const content=await bytes('vendor/kaspa/'+file);if(sums[file]&&sha(content)!==sums[file])throw Error('NODE_SDK_CHECKSUM_MISMATCH');files.set('vendor/kaspa/'+file,content);
 }
 for(const[from,to]of [['node-package/README.md','README.md'],['node-package/LICENSE','LICENSE'],['node-package/SECURITY.md','SECURITY.md'],['node-package/bin/cellcloud-node.mjs','bin/cellcloud-node.mjs'],['node-package/verify-release.mjs','scripts/verify-release.mjs'],['node-package/ci.yml','.github/workflows/check.yml'],['node-package/testnet-node.yml','.github/ISSUE_TEMPLATE/testnet-node.yml'],['docs/OPERATOR_NODE.md','docs/OPERATOR_NODE.md'],['docs/PUBLIC_TESTNET.md','docs/PUBLIC_TESTNET.md'],['docs/NODE_REPOSITORY.md','docs/NODE_REPOSITORY.md']])files.set(to,await bytes(from));
 const pkg={name:'kaspa-cellcloud-storage-node',version:releaseVersion,private:true,type:'module',license:'MIT',bin:{'cellcloud-node':'bin/cellcloud-node.mjs'},engines:parent.engines,packageManager:parent.packageManager,scripts:{start:'node bin/cellcloud-node.mjs start',init:'node bin/cellcloud-node.mjs init',check:'node bin/cellcloud-node.mjs check',doctor:'node bin/cellcloud-node.mjs doctor','peer-node':'node peer/cli.mjs',verify:'node scripts/verify-release.mjs',test:'node --test test/*.test.mjs'},dependencies:Object.fromEntries(dependencies.map(name=>[name,parent.dependencies[name]]))};
 files.set('package.json',Buffer.from(JSON.stringify(pkg,null,2)+'\n'));
 files.set('.gitignore',Buffer.from('node_modules/\n.local/\n.env*\n*.private.json\n*.log\ncellcloud-node*.json\n*.pem\n*.key\n'));
 files.set('.gitattributes',Buffer.from('* -text\n'));
 // Keep the reviewed resolutions. pnpm may prune unused snapshots on a later
 // lockfile-only install; the importer contains only daemon dependencies.
 const lock=await fs.readFile(path.join(root,'pnpm-lock.yaml'),'utf8'),packagesAt=lock.indexOf('\npackages:');if(packagesAt<0)throw Error('UNSUPPORTED_NODE_LOCKFILE');
 const importer='importers:\n\n  .:\n    dependencies:\n'+dependencies.map(name=>`      '${name}':\n        specifier: ${parent.dependencies[name]}\n        version: ${parent.dependencies[name]}\n`).join('');
 files.set('pnpm-lock.yaml',Buffer.from(lock.slice(0,lock.indexOf('importers:'))+importer+lock.slice(packagesAt)));
 const manifest={version:1,sourceCommit:commit.trim(),releaseVersion,license:'MIT',network:'testnet-10',mainnetPayments:false,files:[...files].map(([file,content])=>({path:file,bytes:content.length,sha256:sha(content)})).sort((a,b)=>a.path.localeCompare(b.path))};
 await fs.mkdir(path.dirname(target),{recursive:true});await fs.mkdir(target,{recursive:false,mode:0o700});
 for(const[file,content]of files){const output=path.join(target,file);await fs.mkdir(path.dirname(output),{recursive:true});await fs.writeFile(output,content,{flag:'wx',mode:file.startsWith('bin/')?0o755:0o644});}
 await fs.writeFile(path.join(target,'SOURCE_MANIFEST.json'),JSON.stringify(manifest,null,2)+'\n',{flag:'wx'});
 return {directory:target,sourceCommit:manifest.sourceCommit,files:files.size,dependencies,network:'testnet-10',mainnetPayments:false,published:false};
}
if(process.argv[1]&&pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url){
 const destination=process.argv[2];if(!destination||process.argv.length!==3)throw Error('Usage: node scripts/export-node.mjs NEW_SEPARATE_DIRECTORY');console.log(JSON.stringify(await exportNode(destination),null,2));
}
