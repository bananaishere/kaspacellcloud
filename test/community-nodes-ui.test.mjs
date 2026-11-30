import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {build} from 'esbuild';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
test('operator entry is bilingual, distinguishes local profiles from public admission and does not invent online nodes or expose payment/token fields',async()=>{
 await fs.mkdir(path.resolve('.local'),{recursive:true});
 const directory=await fs.mkdtemp(path.resolve('.local/community-render-')),file=path.join(directory,'view.mjs');
 await build({stdin:{contents:"export {CommunityNodes} from './src/CommunityNodes.jsx';export {PrivateNodeCard} from './src/NodeCard.jsx';export {PeerOperatorTools} from './src/PeerOperatorTools.jsx';export {LanguageContext} from './src/ui-language.jsx';",resolveDir:process.cwd(),loader:'jsx'},bundle:true,platform:'node',format:'esm',packages:'external',outfile:file,banner:{js:'const testStorage={getItem(){return null}};'},define:{localStorage:'testStorage','location.origin':'"https://operators.example.com"','window.CELLCLOUD_CONFIG':'{"communityTestnet":true}'}});
 const {CommunityNodes,PrivateNodeCard,PeerOperatorTools,LanguageContext}=await import(pathToFileURL(file).href);
 const render=(language,wallet,showMailAvailability=false)=>renderToStaticMarkup(React.createElement(LanguageContext.Provider,{value:language},React.createElement(React.Fragment,null,
  React.createElement(CommunityNodes,{showMailAvailability},React.createElement(PrivateNodeCard,{local:true,wallet},'Private connection form')),
  React.createElement(PeerOperatorTools,{}))));
 const pt=render('pt'),en=render('en');
 assert.match(pt,/Disponibilidade dos nós de armazenamento.*Ligar um nó de armazenamento público.*O meu nó de armazenamento privado/);
 assert.match(en,/Storage node availability.*Connect a public storage node.*My private storage node/);
 assert.doesNotMatch(pt+en,/k@sMail|Manual file replication|Replicação manual de ficheiros/);
 assert.match(render('pt',null,true),/mail-operator-metric"><strong aria-live="polite">—<\/strong><span>Nós k@sMail verificados/);
 assert.match(render('en',null,true),/Verified k@sMail nodes/);
 assert.match(pt,/Ainda não há nós de armazenamento conhecidos/);assert.match(en,/No storage nodes are known yet/);assert.match(en,/Check nodes/);assert.match(en,/does not enrol/);assert.match(en,/Auto-refresh · 30 s/);assert.doesNotMatch(pt,/Descarregar configuração local/);assert.match(pt,/bin\/cellcloud-node.mjs/);assert.match(pt,/issues\?q=/);assert.match(pt,/sem credenciais|sem token/);
 assert.doesNotMatch(en,/Use this node|Private connection form/);
 assert.doesNotMatch(render('en',{network:'mainnet'}),/Private connection form/);
 assert.match(render('en',{network:'testnet-10',address:'fixture'}),/Private connection form/);
 assert.doesNotMatch(pt,/type="password"|Sign in wallet|Enviar pagamento|Assinar autoria/);assert.doesNotMatch(en,/Online · identity verified/);assert.match(en,/public WSS|Public WSS/);assert.doesNotMatch(pt,/href="https:\/\/github.com\/bananaishere\/Kaspa-CellCloud-Storage-Node\/issues\/new/);
});
