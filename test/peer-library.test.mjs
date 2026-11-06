import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {build} from 'esbuild';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {walletRecords} from '../src/peer-journal.js';

test('P2P library renders wallet-scoped pending and confirmed records, escapes names and exposes public viewer links only for confirmed records',async()=>{
 const directory=await fs.mkdtemp(path.resolve('.local/peer-library-render-')),file=path.join(directory,'library.mjs');
 await build({stdin:{contents:"export {PeerLibrary} from './src/PeerLibrary.jsx'; export {LanguageContext} from './src/ui-language.jsx';",resolveDir:process.cwd(),loader:'jsx'},bundle:true,platform:'node',format:'esm',packages:'external',outfile:file,define:{'window.CELLCLOUD_CONFIG':'{}','location.origin':'"http://127.0.0.1:5191"'}});
 const {PeerLibrary,LanguageContext}=await import(pathToFileURL(file).href);
 const wallet={address:'kaspatest:public-owner',network:'testnet-10'},base={...wallet,nodeId:'ab'.repeat(32),url:'ws://127.0.0.1:6091/peer',fileName:'public.txt'};
 const records=[{...base,id:'11'.repeat(32),name:'<script>pending</script>',state:'SIGNED',transactionId:'22'.repeat(32)},{...base,id:'33'.repeat(32),name:'Completed public file',state:'CONFIRMED',submitted:true,application:{rootManifestId:'33'.repeat(32),author:'55'.repeat(32),revision:1,proof:'66'.repeat(32)}},{...base,id:'44'.repeat(32),name:'Other wallet hidden',address:'kaspatest:other-owner',state:'CONFIRMED'}];
 const render=language=>renderToStaticMarkup(React.createElement(LanguageContext.Provider,{value:language},React.createElement(PeerLibrary,{records:walletRecords(records,wallet),wallet,onResume(){},onNew(){}})));
 const pt=render('pt');assert.match(pt,/Pendentes/);assert.match(pt,/Concluídos/);assert.match(pt,/&lt;script&gt;pending&lt;\/script&gt;/);assert.doesNotMatch(pt,/<script>|Other wallet hidden/);
 assert.equal((pt.match(/href=/g)||[]).length,1);assert.match(pt,/app=333333/);assert.doesNotMatch(pt,/manifest=111111/);assert.match(pt,/rel="noopener noreferrer"/);
 assert.match(render('en'),/Signed · not submitted/);assert.match(render('en'),/View receipt/);assert.match(render('en'),/>Continue</);assert.doesNotMatch(render('en'),/Submit test payment|Sign in wallet/);
});
