import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {build} from 'esbuild';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {checkoutStep,publicationIncomplete} from '../src/checkout-flow.js';
import {PAGE_HELP} from '../src/page-help.js';
import {appShell} from '../scripts/app-shell.mjs';

test('payment confirmation alone is not completed publication; CREATE and UPDATE both require authorship',()=>{
 assert.equal(checkoutStep('review'),1);assert.equal(checkoutStep('signature'),2);assert.equal(checkoutStep('signed'),3);assert.equal(checkoutStep('pending'),3);assert.equal(checkoutStep('paid'),4);assert.equal(checkoutStep('ownership'),4);assert.equal(checkoutStep('done'),4);assert.equal(checkoutStep('done',{}),5);
 assert.equal(publicationIncomplete({state:'CONFIRMED'}),true);assert.equal(publicationIncomplete({state:'CONFIRMED',update:{}}),true);assert.equal(publicationIncomplete({state:'CONFIRMED',application:{}}),false);assert.equal(publicationIncomplete({state:'SIGNED',application:{}}),true);
});
test('help is consolidated in the guide and topic content has complete PT/EN instructions',async()=>{
 const html=appShell(await fs.readFile('public/design-preview.html','utf8'));
 for(const [page,content] of Object.entries(PAGE_HELP)){
  for(const language of ['pt','en']){const entry=content[language];assert.ok(entry.purpose&&entry.next&&entry.problem,page+language);assert.equal(entry.steps.length,3);}
 }
 assert.deepEqual([...html.matchAll(/id="page-help-([^"]+)"/g)].map(match=>match[1]),['guide']);
});
test('each checkout screen has one job, exact totals and accessible bilingual page help',async()=>{
 await fs.mkdir(path.resolve('.local'),{recursive:true});
 const directory=await fs.mkdtemp(path.resolve('.local/checkout-render-')),file=path.join(directory,'view.mjs');
 await build({stdin:{contents:"export {PeerCheckout,testMoney} from './src/PeerCheckout.jsx';export {PeerHistory} from './src/PeerHistory.jsx';export {PageHelpContent} from './src/PageHelp.jsx';export {LanguageContext} from './src/ui-language.jsx';",resolveDir:process.cwd(),loader:'jsx'},bundle:true,platform:'node',format:'esm',packages:'external',outfile:file});
 const {PeerCheckout,PeerHistory,PageHelpContent,LanguageContext,testMoney}=await import(pathToFileURL(file).href);
 const props={dialogRef:{current:null},stage:'review',name:'My site',publication:{id:'a'.repeat(64)},summary:{merkleRoot:'b'.repeat(64),entries:[{name:'site.zip'}],sizeBytes:1024},payment:{plan:{tier:'MICRO',totalSompi:'5000000000',feeSompi:'421000',poolSompi:'4750000000',treasurySompi:'250000000',treasuryAddress:'kaspatest:treasury',poolAddress:'kaspatest:pool'},expected:{address:'payer'}},wallet:{address:'payer',messageSigningSupported:true},record:{kind:'app',fileName:'site.zip'},receipt:{transactionId:'tx'},tracking:{lastCheckedAt:1000}};
 const render=(stage,extra={})=>renderToStaticMarkup(React.createElement(LanguageContext.Provider,{value:'en'},React.createElement(PeerCheckout,{...props,stage,...extra})));
 const review=render('review');assert.match(review,/50\.00421 tKAS/);assert.match(review,/1 node selected/);assert.match(review,/Access depends on this node/);assert.match(review,/Single node/);assert.match(review,/rights to this content/);assert.match(review,/type="checkbox"/);assert.match(review,/95% pool/);assert.match(review,/does not yet pay storage operators automatically/);assert.match(review,/Continue to signature/);assert.doesNotMatch(review,/>Sign in wallet<|>Submit test payment</);
 const signing=render('signature');assert.match(signing,/>Sign in wallet</);assert.doesNotMatch(signing,/>Submit test payment</);
 const signed=render('signed');assert.match(signed,/type="checkbox"/);assert.match(signed,/>Submit test payment</);assert.doesNotMatch(signed,/>Sign in wallet</);
 const pending=render('pending');assert.match(pending,/automatically tracks/);assert.match(pending,/Check now/);assert.doesNotMatch(pending,/type="checkbox"|>Submit test payment<|>Sign in wallet</);
 const disconnected=render('pending',{tracking:{error:'PEER_CLOSED',needsConnection:true}});assert.match(disconnected,/Reconnect node/);assert.doesNotMatch(disconnected,/Verification retries automatically/);
 const paid=render('paid');assert.match(paid,/Activate your link/);assert.match(paid,/Review authorship authorization/);assert.doesNotMatch(paid,/Publication complete|Stable link active|href="http/);
 const complete=render('done',{record:{...props.record,application:{}},websiteLink:'https://viewer.example.com/'});assert.match(complete,/Publication complete/);assert.match(complete,/Open publication/);assert.doesNotMatch(complete,/Review authorship authorization/);
 const vault=render('done',{record:{kind:'vault',fileName:'content.ccvault'},websiteLink:'https://viewer.example.com/'});
 assert.match(vault,/Vault saved/);assert.match(vault,/Open Vaults/);assert.doesNotMatch(vault,/viewer\.example\.com|Review authorship authorization/);
 assert.equal(publicationIncomplete({kind:'vault',state:'CONFIRMED'}),false);
 assert.equal(testMoney('100000001'),'1.00000001 tKAS');assert.equal(testMoney(5000421000n),'50.00421 tKAS');
 const history=renderToStaticMarkup(React.createElement(LanguageContext.Provider,{value:'en'},React.createElement(PeerHistory,{wallet:props.wallet,records:[{id:'a',nodeId:'n',name:'<script>My update</script>',transactionId:'existing-tx',state:'CONFIRMED',update:{}},{id:'b',nodeId:'n',name:'Not yet signed',state:'STAGED'}]})));
 assert.match(history,/&lt;script&gt;My update&lt;\/script&gt;/);assert.match(history,/existing-tx/);assert.match(history,/UPDATE/);assert.match(history,/>Continue</);assert.doesNotMatch(history,/Not yet signed|>Submit test payment<|>Sign in wallet</);
 for(const language of ['pt','en'])for(const page of Object.keys(PAGE_HELP)){const help=renderToStaticMarkup(React.createElement(LanguageContext.Provider,{value:language},React.createElement(PageHelpContent,{page})));assert.match(help,/aria-labelledby="page-help-title-/);assert.equal((help.match(/<li>/g)||[]).length,3);assert.match(help,language==='pt'?/Se algo correr mal/:/If something goes wrong/);}
});
