import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {build} from 'esbuild';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {sdk} from '../lab/kaspa/payment.mjs';
import {WalletConnection} from '../src/wallets.js';

test('Kastle vault rejects before requesting a key signature, while normal message signing remains available',async()=>{
 const key=new sdk.PrivateKey('01'.repeat(32)),publicKey=key.toPublicKey().toString().slice(-64),address=key.toPublicKey().toAddress('testnet').toString();let prompts=0;
 const provider={async connect(){return true;},async getAccount(){return {address,publicKey};},async getNetwork(){return 'testnet-10';},async signMessage(){prompts++;assert.fail('NO_SECRET_SIGNATURE_PROMPT');},async signTx(){assert.fail('NO_TRANSACTION');}};
 const connection=new WalletConnection({kastle:provider});await connection.connect('kastle');
 assert.equal((await connection.current()).messageSigningSupported,true);
 await assert.rejects(()=>connection.signVaultFactor({approved:true}),/Kastle não é compatível/);
 assert.equal(prompts,0);connection.dispose();
});
test('private creation and unlock explain Kastle compatibility before showing password fields; KasWare retains both factors',async()=>{
 const dir=await fs.mkdtemp(path.resolve('lab/.local/vault-compat-ui-')),file=path.join(dir,'panel.mjs');
 await build({stdin:{contents:"export {VaultPanel} from './src/VaultPanel.jsx'; export {LanguageContext} from './src/ui-language.jsx';",resolveDir:process.cwd(),loader:'jsx'},bundle:true,platform:'node',format:'esm',packages:'external',outfile:file,define:{'window.CELLCLOUD_CONFIG':'{}'}});
 const {VaultPanel,LanguageContext}=await import(pathToFileURL(file).href),owner='ab'.repeat(32);
 const render=(id,createOnly,language='pt')=>renderToStaticMarkup(React.createElement(LanguageContext.Provider,{value:language},React.createElement(VaultPanel,{wallet:{id,network:'testnet-10',publicKey:owner},createOnly,service:{apps:[],deployments:[]}})));
 for(const creating of [true,false]){const html=render('kastle',creating);assert.match(html,/Kastle não é compatível/);assert.doesNotMatch(html,/type="password"/);assert.match(html,/Escolher KasWare/);}
 assert.match(render('kastle',true,'en'),/Kastle is incompatible/);
 assert.match(render('kasware',true),/type="password"/);assert.match(render('kasware',true),/assinaturas da chave/);
});
