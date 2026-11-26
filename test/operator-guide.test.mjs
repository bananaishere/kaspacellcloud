import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {build} from 'esbuild';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';

test('the operator guide renders four separate bilingual steps with expected results, copy controls and no wallet or secret input',async t=>{
 const root=path.resolve('.local');await fs.mkdir(root,{recursive:true});const directory=await fs.mkdtemp(path.join(root,'operator-guide-render-')),file=path.join(directory,'guide.mjs');
 t.after(async()=>{if(!directory.startsWith(root+path.sep+'operator-guide-render-'))throw Error('UNSAFE_TEST_CLEANUP');await fs.rm(directory,{recursive:true,force:true});});
 await build({stdin:{contents:"export {DirectOperatorGuide,OperatorGuide} from './src/OperatorGuide.jsx';export {OperatorWindowsSteps} from './src/OperatorWindowsSteps.jsx';export {UploadAccess} from './src/UploadAccess.jsx';export {LanguageContext} from './src/ui-language.jsx';",resolveDir:process.cwd(),loader:'jsx'},bundle:true,platform:'node',format:'esm',packages:'external',outfile:file,define:{'location.protocol':'"https:"','location.origin':'"https://kaspacellcloud.vercel.app"'}});
 const {DirectOperatorGuide,OperatorGuide,OperatorWindowsSteps,LanguageContext,UploadAccess}=await import(pathToFileURL(file).href),render=(language,initialStep)=>renderToStaticMarkup(React.createElement(LanguageContext.Provider,{value:language},React.createElement(DirectOperatorGuide,{initialStep})));
 for(const language of ['pt','en'])for(let step=0;step<4;step++){
  const html=render(language,step);assert.equal((html.match(/aria-current="step"/g)||[]).length,1);assert.match(html,/operator-guide-heading/);assert.doesNotMatch(html,/type="password"|Sign in wallet|Assinar na carteira|requestAccounts/);
  if(step===0){assert.match(html,/pnpm verify/);assert.match(html,/href="https:\/\/nodejs\.org\/dist\/v24\.22\.2\/node-v24\.22\.2-x64\.msi"/);assert.match(html,/node --version\nnpm --version/);assert.doesNotMatch(html,/value="My CellCloud node"/);}
  if(step===1){assert.match(html,/Caddyfile/);assert.match(html,/CGNAT/);assert.match(html,/nslookup meu-no\.duckdns\.org/);assert.match(html,/https:\/\/www\.duckdns\.org\//);assert.match(html,/firewall/i);assert.doesNotMatch(html,/pnpm verify/);assert.match(html,/type="checkbox"/);assert.doesNotMatch(html,/checked=""/);}
  if(step===2){assert.match(html,/signedHandshake:true/);assert.match(html,/doctor --config/);assert.doesNotMatch(html,/value="My CellCloud node"/);}
  if(step===3){assert.match(html,/maxLength="64"/);assert.match(html,/My CellCloud node/);assert.doesNotMatch(html,/pnpm verify/);}
 }
 for(const language of ['pt','en']){
  const modes=renderToStaticMarkup(React.createElement(LanguageContext.Provider,{value:language},React.createElement(OperatorGuide)));
  assert.match(modes,/Nó público|Public node/);assert.match(modes,/Nó privado neste computador|Private node on this computer/);
  assert.doesNotMatch(modes,/Início rápido|Quick start/);
  const windows=privateMode=>renderToStaticMarkup(React.createElement(LanguageContext.Provider,{value:language},React.createElement(OperatorWindowsSteps,{privateMode})));
  assert.match(windows(false),/TCP 80 e 443|TCP 80 and 443/);
  assert.match(windows(false),/https:\/\/www\.duckdns\.org\//);
  assert.match(windows(false),/firewall/i);
  assert.match(windows(false),/Abrir registo público|Open public registration/);
  assert.match(windows(true),/Privado neste computador|Private on this computer/);
  assert.doesNotMatch(windows(true),/TCP 80|DuckDNS|Open public registration|Abrir registo público/);
  const renderAccess=props=>renderToStaticMarkup(React.createElement(LanguageContext.Provider,{value:language},React.createElement(UploadAccess,{token:'',...props})));
  const old=renderAccess({});assert.match(old,/publicUploads.enabled/);assert.doesNotMatch(old,/no payment<|sem pagamento</);
  const active=renderAccess({policy:{enabled:true,maxFileBytes:52428800,maxPendingPerWallet:2},wallet:{network:'testnet-10',messageSigningSupported:true}});assert.match(active,/50 MiB/);assert.match(active,/<button type="button">/);
  const disconnected=renderAccess({policy:{enabled:true,maxFileBytes:52428800,maxPendingPerWallet:2}});assert.match(disconnected,/<button type="button" disabled/);
 }
});
