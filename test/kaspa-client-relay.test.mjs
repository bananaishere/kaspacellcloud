import test from 'node:test';
import assert from 'node:assert/strict';
import {DirectKaspaClient,TESTNET_RPC_RELAY} from '../protocol/kaspa-client.js';

function fakeSdk(attempts, failing){
 return {
  Encoding:{Borsh:'borsh'},
  Resolver:class{
   async getUrl(){return 'wss://resolver.example/peer';}
   free(){}
  },
  RpcClient:class{
   constructor(options){this.options=options;}
   async connect(){attempts.push(this.options.url);if(failing.has(this.options.url))throw Error('RPC_DOWN');}
   async disconnect(){}
   async getServerInfo(){return {networkId:'testnet-10',isSynced:true,hasUtxoIndex:true,virtualDaaScore:123,serverVersion:'test'};}
  }
 };
}

test('testnet-10 tries the same-site RPC relay before resolver and direct endpoints',async()=>{
 const attempts=[],failing=new Set([TESTNET_RPC_RELAY]);
 const client=new DirectKaspaClient({sdk:fakeSdk(attempts,failing),resolverTimeoutMs:100});
 const status=await client.status();
 assert.equal(status.url,'wss://resolver.example/peer');
 assert.deepEqual(attempts,[TESTNET_RPC_RELAY,'wss://resolver.example/peer']);
});

test('testnet-10 uses the same-site RPC relay when it is available',async()=>{
 const attempts=[],failing=new Set();
 const client=new DirectKaspaClient({sdk:fakeSdk(attempts,failing),resolverTimeoutMs:100});
 const status=await client.status();
 assert.equal(status.url,TESTNET_RPC_RELAY);
 assert.deepEqual(attempts,[TESTNET_RPC_RELAY]);
});

test('a custom RPC URL is used without extra candidates',async()=>{
 const attempts=[],failing=new Set();
 const client=new DirectKaspaClient({sdk:fakeSdk(attempts,failing),url:'wss://custom.example/peer'});
 const status=await client.status();
 assert.equal(status.url,'wss://custom.example/peer');
 assert.deepEqual(attempts,['wss://custom.example/peer']);
});
