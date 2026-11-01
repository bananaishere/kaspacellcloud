import { build } from 'esbuild';
import postcss from 'postcss';
import tailwind from 'tailwindcss';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {appShell} from './scripts/app-shell.mjs';
const root = path.dirname(fileURLToPath(import.meta.url));
const teal = {50:'#effaf8',100:'#d9f2ed',200:'#b3e4db',300:'#8bd5c9',400:'#6fc7ba',500:'#6fc7ba',600:'#4aa99b',700:'#347f74',800:'#245f57',900:'#17423c',950:'#0d2c28'};
const slate = Object.fromEntries([50,100,200,300,400,500,600,700,800,900,950].map(shade => [shade, 'rgb(var(--slate-' + shade + ') / <alpha-value>)']));
await fs.mkdir(path.join(root,'dist'),{recursive:true});
let apiBase=(process.env.CELLCLOUD_PUBLIC_API_URL||'').replace(/\/$/,'');
if(apiBase){const u=new URL(apiBase);if(u.pathname!=='/'||u.search||u.hash||u.username||u.password||!['http:','https:'].includes(u.protocol))throw Error('CELLCLOUD_PUBLIC_API_URL must be an origin');if(process.env.VERCEL&&(u.protocol!=='https:'||u.hostname==='localhost'||u.hostname==='127.0.0.1'||u.hostname.endsWith('.localhost')))throw Error('Public deployment requires an HTTPS backend reachable by visitors');}
await build({absWorkingDir:root,entryPoints:['src/main.jsx'],bundle:true,outdir:'dist',minify:true,define:{'process.env.NODE_ENV':'"production"'},loader:{'.css':'empty'}});
const css = await postcss([tailwind({content:[path.join(root,'src/**/*.{jsx,js}')],theme:{extend:{colors:{cyan:teal,teal,slate,emerald:teal,purple:teal,violet:teal,gray:slate}}},plugins:[]})]).process(await fs.readFile(path.join(root,'src/theme.css'),'utf8'),{from:path.join(root,'src/theme.css')});
await fs.writeFile(path.join(root,'dist/theme.css'),css.css);
await fs.cp(path.join(root,'public'),path.join(root,'dist'),{recursive:true});
await fs.writeFile(path.join(root,'dist/runtime.js'),'window.CELLCLOUD_CONFIG='+JSON.stringify({apiBase})+';');
await fs.writeFile(path.join(root,'dist/index.html'),appShell(await fs.readFile(path.join(root,'public/design-preview.html'),'utf8')));
console.log('Preview compilado: dist/');

