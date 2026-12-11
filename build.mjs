import { build } from 'esbuild';
import postcss from 'postcss';
import tailwind from 'tailwindcss';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {appShell} from './scripts/app-shell.mjs';
import {frontendConfig} from './scripts/frontend-config.mjs';
import {PAY_SHELL_VERSION} from './worker/pay-shell.mjs';
const root = path.dirname(fileURLToPath(import.meta.url));
const teal = {50:'#effaf8',100:'#d9f2ed',200:'#b3e4db',300:'#8bd5c9',400:'#6fc7ba',500:'#6fc7ba',600:'#4aa99b',700:'#347f74',800:'#245f57',900:'#17423c',950:'#0d2c28'};
const slate = Object.fromEntries([50,100,200,300,400,500,600,700,800,900,950].map(shade => [shade, 'rgb(var(--slate-' + shade + ') / <alpha-value>)']));
const runtimeConfig=frontendConfig();
const out=(...parts)=>path.join(root,runtimeConfig.communityTestnet?'operators/dist':'dist',...parts);
const publicRoutes=['overview','nodes','deploy','applications','apps','vaults','receipts','showcase','orbit','guide','documentation','kasorbit','wallet','files','cellpay'];
if(runtimeConfig.payDemo||runtimeConfig.payCheckout)publicRoutes.push('pay');
await fs.mkdir(out(''),{recursive:true});
await build({absWorkingDir:root,entryPoints:runtimeConfig.communityTestnet?['src/main.jsx']:['src/main.jsx','src/upload-worker.js'],bundle:true,outdir:out(''),minify:true,define:{'process.env.NODE_ENV':'"production"'},loader:{'.css':'empty'},external:['/kaspa-sdk/*']});
if(runtimeConfig.payDemo||runtimeConfig.payCheckout){
 await build({absWorkingDir:root,entryPoints:['src/embed.jsx'],bundle:true,outfile:out('embed.js'),minify:true,define:{'process.env.NODE_ENV':'"production"'},loader:{'.css':'empty'},external:['/kaspa-sdk/*']});
 await build({absWorkingDir:root,entryPoints:['src/pay-sdk.js'],bundle:true,outfile:out('pay-sdk.js'),format:'iife',globalName:'CellPay',minify:true,define:{'process.env.NODE_ENV':'"production"'},loader:{'.css':'empty'},external:['/kaspa-sdk/*']});
}
if(!runtimeConfig.communityTestnet){
 await build({absWorkingDir:root,entryPoints:['src/vault-main.jsx'],bundle:true,outfile:out('vault.js'),minify:true,define:{'process.env.NODE_ENV':'"production"'},loader:{'.css':'empty'}});
 await build({absWorkingDir:root,entryPoints:['src/peer-worker.js'],bundle:true,outdir:out(''),format:'esm',minify:true});
 await build({absWorkingDir:root,entryPoints:['viewer/files-main.js'],bundle:true,outfile:out('files.js'),format:'esm',minify:true});
 await fs.copyFile(path.join(root,'viewer/style.css'),out('files.css'));
 await build({absWorkingDir:root,entryPoints:['src/local-peer-probe-page.js'],bundle:true,outfile:out('peer-check.js'),format:'esm',minify:true});
 await fs.mkdir(out('viewer/_viewer'),{recursive:true});
 await build({absWorkingDir:root,entryPoints:['viewer/main.js'],bundle:true,outfile:out('viewer/_viewer/viewer.js'),format:'esm',minify:true});
 await build({absWorkingDir:root,entryPoints:['viewer/service-worker.js'],bundle:true,outfile:out('viewer/viewer-sw.js'),format:'esm',minify:true});
 await fs.copyFile(out('peer-worker.js'),out('viewer/_viewer/peer-worker.js'));
 await fs.copyFile(path.join(root,'viewer/index.html'),out('viewer/_viewer/index.html'));
 await fs.copyFile(path.join(root,'viewer/style.css'),out('viewer/_viewer/style.css'));
 await fs.copyFile(path.join(root,'public/brand/cellcloud-nova-symbol-flat.png'),out('viewer/_viewer/cellcloud-symbol.png'));
 await fs.copyFile(path.join(root,'public/brand/cellcloud-nova-sidebar.png'),out('viewer/_viewer/cellcloud-logo.png'));
 for(const directory of [out('pdfjs'),out('viewer/_viewer/pdfjs')]){
  await fs.mkdir(directory,{recursive:true});
  for(const name of ['pdf.min.mjs','pdf.worker.min.mjs'])await fs.copyFile(path.join(root,'node_modules/pdfjs-dist/build',name),path.join(directory,name));
  for(const name of ['standard_fonts','cmaps'])await fs.cp(path.join(root,'node_modules/pdfjs-dist',name),path.join(directory,name),{recursive:true});
  await fs.copyFile(path.join(root,'node_modules/pdfjs-dist/LICENSE'),path.join(directory,'LICENSE'));
 }
 await fs.mkdir(out('kaspa-sdk'),{recursive:true});
 for(const name of ['kaspa.js','kaspa_bg.wasm','LICENSE'])await fs.copyFile(path.join(root,'vendor/kaspa-web',name),out('kaspa-sdk',name));
}
const css = await postcss([tailwind({content:[path.join(root,'src/**/*.{jsx,js}')],theme:{extend:{colors:{cyan:teal,teal,slate,emerald:teal,purple:teal,violet:teal,gray:slate}}},plugins:[]})]).process(await fs.readFile(path.join(root,'src/theme.css'),'utf8'),{from:path.join(root,'src/theme.css')});
await fs.writeFile(out('theme.css'),css.css);
const communityAssets=['concept.css','concept.js','operations.css','docs.css','testnet-peers.json','logo-color.png','favicon.ico','apple-touch-icon.png','brand'];
if(runtimeConfig.communityTestnet){for(const entry of communityAssets)await fs.cp(path.join(root,'public',entry),out(entry),{recursive:true});}
else await fs.cp(path.join(root,'public'),out(''),{recursive:true});
await fs.writeFile(out('runtime.js'),'window.CELLCLOUD_CONFIG='+JSON.stringify(runtimeConfig)+';');
await fs.writeFile(out('index.html'),appShell(await fs.readFile(path.join(root,'public/design-preview.html'),'utf8'),runtimeConfig));
if(runtimeConfig.payDemo||runtimeConfig.payCheckout){
 const shell=await fs.readFile(out('index.html'),'utf8');
 const versioned=shell
  .replace(/src="\/runtime\.js"/g,'src="/assets/'+PAY_SHELL_VERSION+'/runtime.js"')
  .replace(/src="\/main\.js"/g,'src="/assets/'+PAY_SHELL_VERSION+'/main.js"')
  .replace('href="/operations.css"','href="/assets/'+PAY_SHELL_VERSION+'/operations.css"');
 await fs.mkdir(out('pay-shell',PAY_SHELL_VERSION),{recursive:true});
 await fs.writeFile(out('pay-shell',PAY_SHELL_VERSION,'index.html'),versioned);
 await fs.mkdir(out('assets',PAY_SHELL_VERSION),{recursive:true});
 await fs.copyFile(out('runtime.js'),out('assets',PAY_SHELL_VERSION,'runtime.js'));
 await fs.copyFile(out('main.js'),out('assets',PAY_SHELL_VERSION,'main.js'));
 await fs.copyFile(out('operations.css'),out('assets',PAY_SHELL_VERSION,'operations.css'));
}
if(!runtimeConfig.communityTestnet){
 const shell=await fs.readFile(out('index.html'));
 for(const route of publicRoutes)await fs.writeFile(out(route),shell);
}
if(!runtimeConfig.communityTestnet&&process.env.WORKERS_CI==='1'){
 // Keep /files.html intact because public file links are validated against that path.
 await fs.writeFile(out('_redirects'),'/ /index.html 200\n'+['overview','nodes','deploy','applications','apps','vaults','receipts','showcase','orbit','guide','documentation','kasorbit','wallet','files','cellpay'].map(route=>'/'+route+' /index.html 200').join('\n')+'\n');
 const {headers}=JSON.parse(await fs.readFile(path.join(root,'cloudflare-headers.json'),'utf8'));
 const rules=headers.map(({source,headers:fields})=>[
  source==='/(.*)'?'/*':source,
  ...fields.map(({key,value})=>'  '+key+': '+value)
 ].join('\n'));
 const routeRules=publicRoutes.map(route=>'/'+route+'\n  Content-Type: text/html; charset=utf-8\n  Cache-Control: no-store').join('\n\n');
 await fs.writeFile(out('_headers'),rules.join('\n\n')+'\n\n'+routeRules+'\n');
}
if(runtimeConfig.communityTestnet){
 const directory=out(''),allowed=new Set(['index.html','main.js','runtime.js','theme.css',...communityAssets]);
 if((await fs.lstat(directory)).isSymbolicLink())throw Error('COMMUNITY_OUTPUT_SYMLINK_REJECTED');
 for(const entry of await fs.readdir(directory))if(!allowed.has(entry))throw Error('COMMUNITY_OUTPUT_UNEXPECTED_FILE');
}
console.log(runtimeConfig.communityTestnet?'Entrada pública de operadores Testnet compilada: operators/dist/':'Preview compilado: dist/');

