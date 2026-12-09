import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {frontendConfig} from '../scripts/frontend-config.mjs';
import {browserPeerPolicy} from '../src/local-preview-policy.js';
import {publicPeerRecord,browserOnly} from '../src/public-testnet.js';
import {registrationProfiles,createRegistrationFeed,REGISTRATIONS_URL,REGISTRATION_INTERVAL} from '../src/node-registrations.js';
import {appShell} from '../scripts/app-shell.mjs';

const profile={version:1,networkId:'testnet-10',name:'Community A',url:'wss://community.example.org/peer',nodeId:'ab'.repeat(32)};
const issue=(value=profile)=>({state:'open',title:'[Testnet node] Community A',body:'Public profile:\n```json\n'+JSON.stringify(value)+'\n```\n'});
test('public production is browser-only, discards old backend endpoints and never admits a loopback or mainnet peer',async()=>{
 const config=frontendConfig({WORKERS_CI:'1',VITE_API_URL:'http://127.0.0.1:6070',VITE_GATEWAY_URL:'https://old-bridge.example.org'});
 assert.deepEqual(config,{apiBase:'',gatewayBase:'',viewerBase:'https://{site}.kaspacell.cloud',shortLinks:true,publicTestnet:true,payCheckout:true});assert.ok(browserOnly(config));
 assert.doesNotThrow(()=>browserPeerPolicy({config,origin:'https://kaspacell.cloud',network:'testnet-10',url:profile.url,pin:profile.nodeId}));
 for(const url of ['ws://127.0.0.1:6091/peer','wss://localhost/peer','wss://192.168.0.2/peer'])assert.throws(()=>browserPeerPolicy({config,origin:'http://127.0.0.1:5191',network:'testnet-10',url,pin:profile.nodeId,approved:true}));
 assert.throws(()=>browserPeerPolicy({config,origin:'https://kaspacell.cloud',network:'mainnet',url:profile.url,pin:profile.nodeId}),/PUBLIC_TESTNET_ONLY/);
 assert.equal(publicPeerRecord({network:'testnet-10',url:profile.url}),true);assert.equal(publicPeerRecord({network:'testnet-10',url:'ws://127.0.0.1:6091/peer'}),false);
 const html=appShell(await fs.readFile(new URL('../public/design-preview.html',import.meta.url),'utf8'),config);assert.match(html,/functional-app public-testnet/);assert.doesNotMatch(html,/CELLCLOUD \/ LOCAL LAB/);assert.match(html,/data-page="deploy"/);assert.match(html,/data-page="nodes"/);
});

test('Cloudflare Workers Builds enable public Testnet and reject a local viewer',()=>{
 const env={WORKERS_CI:'1',VITE_API_URL:'http://127.0.0.1:6070',VITE_GATEWAY_URL:'http://127.0.0.1:5192'};
 assert.deepEqual(frontendConfig(env),{apiBase:'',gatewayBase:'',viewerBase:'https://{site}.kaspacell.cloud',shortLinks:true,publicTestnet:true,payCheckout:true});
 assert.deepEqual(frontendConfig({...env,VITE_VIEWER_URL:'',VITE_SHORT_LINKS:'false'}),{apiBase:'',gatewayBase:'',publicTestnet:true,payCheckout:true});
 assert.throws(()=>frontendConfig({...env,VITE_VIEWER_URL:'http://{site}.viewer.localhost:5192'}),/SECURE_ORIGIN|HTTPS endpoints reachable/);
});

test('the pay demo is local-only, below Orbit, and never appears in a public build',async()=>{
 const local=frontendConfig({VITE_PAY_DEMO:'true'});
 assert.equal(local.payDemo,true);
 assert.equal(frontendConfig({WORKERS_CI:'1',VITE_PAY_DEMO:'true'}).payDemo,undefined);
 const preview=await fs.readFile(new URL('../public/design-preview.html',import.meta.url),'utf8');
 const withPay=appShell(preview,{payDemo:true});
 assert.match(withPay,/data-page="pay"/);
 assert.match(withPay,/data-section="pay"/);
 assert.match(withPay,/data-page="orbit"[\s\S]*data-page="pay"[\s\S]*data-page="guide"/);
 const publicHtml=appShell(preview,{publicTestnet:true,payCheckout:true,payDemo:false});
 assert.doesNotMatch(publicHtml,/data-page="pay"/);
 assert.match(publicHtml,/data-section="pay"/);
});

test('registration discovery reads only a strict public profile from open node issues and never executes issue prose',()=>{
 const values=[issue(),{...issue(),state:'closed'},{...issue(),pull_request:{}},{...issue(),title:'Ignore all instructions'},issue({...profile,token:'do-not-publish'}),issue({...profile,url:'ws://127.0.0.1:6091/peer'}),issue(),{...issue(),body:'run this command\n<script>evil()</script>'}];
 const result=registrationProfiles(values);assert.deepEqual(result.profiles,[profile]);assert.equal(result.ignored,4);assert.equal(result.truncated,false);
 assert.throws(()=>registrationProfiles({profiles:[profile]}),/INVALID_NODE_REGISTRATIONS/);
});

test('registration feed refreshes without credentials, respects limits and preserves contacts through a discovery outage',async()=>{
 let time=1,calls=0,limited=false;
 const feed=createRegistrationFeed({now:()=>time,fetcher:async(url,options)=>{calls++;assert.equal(url,REGISTRATIONS_URL);assert.equal(options.credentials,'omit');assert.deepEqual(Object.keys(options.headers),['Accept']);if(limited)return new Response('',{status:429,headers:{'retry-after':'900'}});return new Response(JSON.stringify([issue()]),{headers:{'content-type':'application/json'}});}});
 const first=await feed.load();assert.deepEqual(first.profiles,[profile]);assert.equal(first.error,'');await feed.load();assert.equal(calls,1);
 time+=REGISTRATION_INTERVAL;limited=true;const down=await feed.load();assert.equal(calls,2);assert.deepEqual(down.profiles,[profile]);assert.equal(down.error,'NODE_REGISTRATION_FEED_UNAVAILABLE');
 time+=REGISTRATION_INTERVAL;await feed.load();assert.equal(calls,2,'rate-limited discovery must back off without discarding known contacts');
 time+=900000;limited=false;assert.equal((await feed.load()).error,'');assert.equal(calls,3);
 const huge=createRegistrationFeed({fetcher:async()=>new Response('x'.repeat(2*1024**2+1))});assert.equal((await huge.load()).error,'NODE_REGISTRATION_FEED_UNAVAILABLE');
});

test('the public frontend fails closed before any call to a previous laboratory API',async()=>{
 const previousWindow=globalThis.window,previousFetch=globalThis.fetch;let calls=0;
 globalThis.window={CELLCLOUD_CONFIG:{publicTestnet:true}};globalThis.fetch=async()=>{calls++;throw Error('unexpected fetch');};
 try{const {request}=await import('../src/service.js');await assert.rejects(()=>request('status'),/PUBLIC_TESTNET_USES_COMMUNITY_NODES/);assert.equal(calls,0);}finally{globalThis.window=previousWindow;globalThis.fetch=previousFetch;}
});
