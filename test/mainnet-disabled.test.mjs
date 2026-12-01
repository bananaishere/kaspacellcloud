import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {WalletConnection} from '../src/wallets.js';

const treasury='kaspa:qqrlyjmkdgpn9fy2j2e8re0ljepctel89uf4e4adclslj0jcd7wexjekzpn9g';

test('a mainnet wallet can be inspected but cannot sign in the app',async()=>{
 const provider={getNetwork:async()=>'mainnet',getAccount:async()=>({address:treasury,publicKey:null}),signTx:async()=>({})};
 const connection=new WalletConnection({});
 const snapshot=await connection.readOnce({id:'kastle',name:'Kastle',provider});
 assert.equal(snapshot.network,'mainnet');
 assert.equal(snapshot.signingSupported,false);
 connection.dispose();
});

test('the peer panel forces Testnet-10 when a link requests mainnet',()=>{
 const source=fs.readFileSync(new URL('../src/PeerPanel.jsx',import.meta.url),'utf8');
 assert.match(source,/network:'testnet-10',mainnetRequested:args\.get\('network'\)==='mainnet'/);
 assert.match(source,/Mainnet não está ativada/);
 assert.doesNotMatch(source,/args\.get\('network'\)==='mainnet'\?'mainnet':'testnet-10'/);
});
