import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {build} from 'esbuild';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';

test('library cards expose named versions, escape user content and require the original testnet author for management',async()=>{
  const dir=await fs.mkdtemp(path.resolve('lab/.local/library-ui-')),moduleFile=path.join(dir,'library.mjs');
  await build({stdin:{contents:"export {ApplicationLibrary} from './src/ApplicationLibrary.jsx'; export {WalletPicker} from './src/WalletPicker.jsx'; export {LanguageContext} from './src/ui-language.jsx';",resolveDir:process.cwd(),loader:'jsx'},bundle:true,platform:'node',format:'esm',packages:'external',outfile:moduleFile,define:{'window.CELLCLOUD_CONFIG':'{}'}});
  const {ApplicationLibrary,WalletPicker,LanguageContext}=await import(pathToFileURL(moduleFile).href),author='ab'.repeat(32),first='cd'.repeat(32),next='ef'.repeat(32);
  const app={id:'owned-'+first.slice(0,48),name:'<script>test</script>',rootManifestId:first,current:next,revision:2,ownershipVerified:true,author_pubkey:author,url:'http://app.localhost:6071/',history:[{deploymentId:first,at:'2026-11-01T10:00:00Z'},{deploymentId:next,at:'2026-11-01T11:00:00Z'}]};
  const service={apps:[app],deployments:[{id:first,files:[{name:'antes.png',bytes:10}],mode:'drive',author_pubkey:author},{id:next,files:[{name:'depois.png',bytes:10}],mode:'drive',author_pubkey:author}]};
  const render=(wallet,language='pt')=>renderToStaticMarkup(React.createElement(LanguageContext.Provider,{value:language},React.createElement(ApplicationLibrary,{service,wallet,drafts:[],onResume(){},onNew(){}})));
  const owner=render({publicKey:author,network:'testnet-10'});assert.match(owner,/&lt;script&gt;test&lt;\/script&gt;/);assert.doesNotMatch(owner,/<script>/);assert.match(owner,/>antes.png</);assert.match(owner,/>depois.png</);assert.doesNotMatch(owner,/<select/);
  assert.match(owner,/<button type="button">Carregar atualização<\/button>/);assert.match(owner,/<button type="button">Restaurar esta versão<\/button>/);
  for(const wallet of [null,{publicKey:'00'.repeat(32),network:'testnet-10'},{publicKey:author,network:'mainnet'}]){const html=render(wallet);assert.doesNotMatch(html,/Carregar atualização|Restaurar esta versão|antes.png|depois.png|&lt;script&gt;test/);}
  const english=render({publicKey:author,network:'testnet-10'},'en');assert.match(english,/>Upload update<\/button>/);assert.match(english,/>Restore this version<\/button>/);assert.match(english,/antes.png/);
  const picker=props=>renderToStaticMarkup(React.createElement(LanguageContext.Provider,{value:'en'},React.createElement(WalletPicker,{detected:[{id:'kasware'},{id:'kastle'},{id:'kaspire'}],...props})));
  const empty=picker({detected:[]});assert.match(empty,/Wallet not detected: KasWare/);assert.match(empty,/Wallet not detected: Kastle/);assert.match(empty,/Wallet not detected: Kaspire/);assert.match(empty,/Extension not detected/);
  const connected=picker({wallet:{id:'kasware',name:'KasWare',address:'kaspatest:'+author,network:'testnet-10'}});assert.match(connected,/Connected wallet: KasWare/);assert.match(connected,/Disconnect from this app/);assert.match(connected,/aria-label="Ligar Kastle"|aria-label="Connect Kastle"/);assert.doesNotMatch(connected,/Wallet not detected:/);
  assert.match(connected,/aria-label="Connect Kaspire"/);
  const pending=picker({busy:true});assert.equal((pending.match(/disabled=""/g)||[]).length,3);assert.match(pending,/Waiting for authorization/);
});
