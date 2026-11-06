import test from 'node:test';
import assert from 'node:assert/strict';
import {browserPeerPolicy} from '../src/local-preview-policy.js';
import {frontendConfig} from '../scripts/frontend-config.mjs';
import {viewerLink,parseViewerLink,verifyViewerOrigin} from '../viewer/policy.js';

const config={privateLocalTestnetPreview:true},pin='ab'.repeat(32),id='cd'.repeat(32);
const args={config,origin:'https://preview.vercel.app',url:'ws://127.0.0.1:6091/peer',network:'testnet-10',pin,approved:true};
test('private loopback preview requires opt-in, Testnet and a pinned node while public HTTPS remains strict',()=>{
 assert.deepEqual(browserPeerPolicy(args),{secureContext:false});
 for(const url of ['ws://localhost:6091/peer','ws://[::1]:6091/peer'])assert.deepEqual(browserPeerPolicy({...args,url}),{secureContext:false});
 assert.throws(()=>browserPeerPolicy({...args,approved:false}),/CONSENT_REQUIRED/);
 assert.throws(()=>browserPeerPolicy({...args,pin:''}),/PIN_REQUIRED/);
 assert.throws(()=>browserPeerPolicy({...args,network:'mainnet'}),/TESTNET_ONLY/);
 assert.throws(()=>browserPeerPolicy({...args,config:{}}),/REQUIRES_WSS/);
 for(const url of ['ws://192.168.1.10:6091/peer','ws://node.example/peer','ws://127.0.0.1:6091/other','ws://secret@127.0.0.1:6091/peer','ws://127.0.0.1:6091/peer?token=secret'])assert.throws(()=>browserPeerPolicy({...args,url}));
 assert.deepEqual(browserPeerPolicy({...args,config:{},url:'wss://node.example/peer',approved:false}),{secureContext:true});
 assert.deepEqual(browserPeerPolicy({...args,config:{},origin:'http://127.0.0.1:5191',approved:false,pin:''}),{secureContext:false});
});
test('private preview build flag cannot enable production, arbitrary local APIs or arbitrary insecure viewers',()=>{
 const env={VERCEL:'1',VERCEL_ENV:'preview',VITE_PRIVATE_LOCAL_TESTNET:'true'},value=frontendConfig(env);
 assert.equal(value.privateLocalTestnetPreview,true);assert.equal(value.viewerBase,'http://{site}.viewer.localhost:5192');
 for(const VERCEL_ENV of ['production','development',undefined])assert.throws(()=>frontendConfig({...env,VERCEL_ENV}),/PREVIEW_ONLY/);
 assert.throws(()=>frontendConfig({VITE_PRIVATE_LOCAL_TESTNET:'true'}),/PREVIEW_ONLY/);
 for(const VITE_VIEWER_URL of ['http://{site}.viewer.localhost:5193','http://{site}.viewer.example','https://{site}.viewer.example'])assert.throws(()=>frontendConfig({...env,VITE_VIEWER_URL}),/TEMPLATE_REQUIRED/);
 assert.throws(()=>frontendConfig({...env,VITE_API_URL:'http://127.0.0.1:6070'}),/HTTPS/);
 assert.equal(frontendConfig({...env,VITE_PRIVATE_LOCAL_TESTNET:'false'}).privateLocalTestnetPreview,undefined);
});
test('private HTTPS preview links preserve publication isolation, exact local viewer and peer identity',()=>{
 const options={base:'http://{site}.viewer.localhost:5192',privateLocalTestnetPreview:true,appOrigin:args.origin,network:'testnet-10',id,name:'Preview',peers:[{url:args.url,nodeId:pin}]};
 const link=new URL(viewerLink(options)),parsed=parseViewerLink(link);
 assert.equal(link.hostname,'tn10-'+id.slice(0,32)+'.viewer.localhost');assert.equal(link.port,'5192');assert.equal(parsed.id,id);assert.deepEqual(parsed.peers,options.peers);
 verifyViewerOrigin(link.hostname,parsed.network,id);
 assert.throws(()=>viewerLink({...options,privateLocalTestnetPreview:false}),/SEPARATE_SECURE_ORIGIN/);
 assert.throws(()=>viewerLink({...options,network:'mainnet'}),/TESTNET_ONLY/);
 assert.throws(()=>viewerLink({...options,base:'http://{site}.evil.example'}),/SEPARATE_SECURE_ORIGIN/);
 assert.throws(()=>viewerLink({...options,peers:[{url:args.url,nodeId:''}]}),/PIN_REQUIRED/);
 const stable=new URL(viewerLink({...options,application:{rootManifestId:id,author:pin}}));
 assert.equal(stable.hostname,'tn10-a-'+id.slice(0,32)+'.viewer.localhost');assert.equal(parseViewerLink(stable).application.author,pin);
});
