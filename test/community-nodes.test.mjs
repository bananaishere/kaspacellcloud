import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import WebSocket from 'ws';
import {nodeProfile,nodeDirectory,storedNodeProfiles,storeNodeProfiles,parseNodeProfile,nodeSubmissionUrl,checkCommunityNode,sameSiteNodeUrl} from '../src/community-nodes.js';
import {PeerClient} from '../src/peer-client.js';
import {PeerStore} from '../peer/store.mjs';
import {startPeerServer} from '../peer/server.mjs';
import {frontendConfig} from '../scripts/frontend-config.mjs';
import {requirePublicationMode} from '../src/community-mode.js';
import {appShell} from '../scripts/app-shell.mjs';

const profile={version:1,networkId:'testnet-10',name:'Community node',url:'wss://node.example.com/peer',nodeId:'ab'.repeat(32)};
test('community profiles reject credentials, secret fields, private transports/networks, duplicates and oversized input before any registration',()=>{
 assert.deepEqual(nodeProfile(profile),profile);
 const relayKey='1'.repeat(44);
 assert.throws(()=>nodeProfile({...profile,url:'wss://node.example.com/peer/'+relayKey+'/'+relayKey}),/DIRECT_ENDPOINT_REQUIRED/);
 for(const url of ['ws://127.0.0.1:8080/peer','wss://localhost/peer','wss://localhost./peer','wss://node.local./peer','wss://127.0.0.1/peer','wss://192.168.0.10/peer','wss://[::1]/peer','wss://user:secret@node.example.com/peer','wss://node.example.com/peer?token=secret','wss://node.example.com/other','wss://node.example.com/peer#private'])assert.throws(()=>nodeProfile({...profile,url}));
 for(const extra of [{token:'private'},{secret:'private'},{seed:'private'},{password:'private'}])assert.throws(()=>nodeProfile({...profile,...extra}),/PUBLIC_PROFILE_FIELDS_ONLY/);
 assert.throws(()=>nodeProfile({...profile,networkId:'mainnet'}),/TESTNET/);assert.throws(()=>nodeProfile({...profile,nodeId:''}),/ID_REQUIRED/);
 assert.throws(()=>nodeDirectory({version:1,networkId:'testnet-10',peers:[profile,profile]}),/DUPLICATE/);
 assert.throws(()=>nodeDirectory({version:1,networkId:'testnet-10',peers:Array(17).fill(profile)}),/DIRECTORY/);
 assert.throws(()=>parseNodeProfile('seed-not-json'),error=>error.message==='INVALID_PUBLIC_PROFILE_JSON');assert.throws(()=>parseNodeProfile('x'.repeat(4097)),/LIMIT/);
 const issue=new URL(nodeSubmissionUrl(profile));assert.equal(issue.hostname,'github.com');assert.equal(issue.pathname,'/bananaishere/Kaspa-CellCloud-Storage-Node/issues/new');assert.match(issue.searchParams.get('body'),/"networkId": "testnet-10"/);assert.match(issue.searchParams.get('body'),/not automatic admission/);
});
test('known node hosts use the same-site relay',()=>{
 assert.equal(sameSiteNodeUrl('wss://cellcloud-banana.duckdns.org/peer'),'wss://banana.kaspacell.cloud/peer');
 assert.equal(sameSiteNodeUrl('wss://kaspanode.duckdns.org/peer'),'wss://kakaroto.kaspacell.cloud/peer');
 assert.equal(sameSiteNodeUrl('wss://node.example.com/peer'),'wss://node.example.com/peer');
 assert.equal(nodeProfile({...profile,url:'wss://kaspanode.duckdns.org/peer'}).url,'wss://kakaroto.kaspacell.cloud/peer');
});
test('local directory persists only explicitly accepted public profiles and corrupted storage cannot advertise nodes',()=>{
 const values=new Map(),storage={getItem:key=>values.get(key),setItem:(key,value)=>values.set(key,value)};
 assert.deepEqual(storedNodeProfiles(storage),[]);assert.deepEqual(storeNodeProfiles(storage,[profile]),[profile]);assert.deepEqual(storedNodeProfiles(storage),[profile]);
 const prior=[...values.values()][0];assert.throws(()=>storeNodeProfiles(storage,[{...profile,token:'sensitive'}]));assert.equal([...values.values()][0],prior);
 storage.setItem('cellcloud-community-nodes-v1:testnet-10','{"unexpected":"data"}');assert.deepEqual(storedNodeProfiles(storage),[]);
});
test('community diagnostic verifies a real signed handshake and pinned identity, only reads replica status and never authenticates or pays',async t=>{
 const directory=await fs.mkdtemp(path.join(os.tmpdir(),'cellcloud-community-')),store=await new PeerStore({directory,quotaBytes:8*1024**2}).init();
 const origin='https://operators.example.com',server=await startPeerServer({store,port:0,origins:[origin]});
 t.after(async()=>{await server.close();store.close();await fs.rm(directory,{recursive:true,force:true});});
 const operations=[],makePeer=options=>new PeerClient({...options,socketFactory:()=>{const socket=new WebSocket('ws://127.0.0.1:'+server.port+'/peer',{headers:{Origin:origin}}),send=socket.send.bind(socket);socket.send=(data,...args)=>{operations.push(JSON.parse(data).operation);return send(data,...args);};return socket;}});
 const actual={...profile,nodeId:store.nodeId};let called=false;
 await assert.rejects(()=>checkCommunityNode(actual,{makePeer:()=>{called=true;}}),/CLICK_REQUIRED/);assert.equal(called,false);
 const report=await checkCommunityNode(actual,{approved:true,makePeer});assert.equal(report.online,true);assert.equal(report.identityVerified,true);assert.equal(report.nodeId,store.nodeId);assert.deepEqual(report.sync,{available:true,configured:0,online:0,pending:0});assert.deepEqual(operations,['hello','replicaStatus']);assert.equal(store.jobs.size,0);
 await assert.rejects(()=>checkCommunityNode(profile,{approved:true,makePeer}),/IDENTITY_CHANGED/);
 const abort=new AbortController();abort.abort();await assert.rejects(()=>checkCommunityNode(actual,{approved:true,signal:abort.signal,makePeer:()=>{throw Error('SHOULD_NOT_CONNECT');}}),/CANCELLED/);
});
test('public operator mode is separate from local lab and blocks publication while preserving the normal application',async()=>{
 const config=frontendConfig({WORKERS_CI:'1',VITE_COMMUNITY_TESTNET:'true'});assert.deepEqual(config,{apiBase:'',gatewayBase:'',communityTestnet:true});
 assert.throws(()=>frontendConfig({VITE_COMMUNITY_TESTNET:'true',VITE_PRIVATE_LOCAL_TESTNET:'true'}),/SEPARATE/);
 assert.throws(()=>frontendConfig({VITE_COMMUNITY_TESTNET:'true',VITE_API_URL:'https://private.example.com'}),/NO_LEGACY_API/);
 assert.throws(()=>requirePublicationMode(config),/ONBOARDING_ONLY/);assert.doesNotThrow(()=>requirePublicationMode({}));assert.doesNotThrow(()=>requirePublicationMode({privateLocalTestnetPreview:true}));
 const preview=await fs.readFile(new URL('../public/design-preview.html',import.meta.url),'utf8'),html=appShell(preview,config);assert.match(html,/functional-app community-mode/);assert.match(html,/Operator registration and diagnostics/);assert.match(html,/<title>Kaspa CellCloud · Testnet operators<\/title>/);assert.doesNotMatch(appShell(preview),/functional-app community-mode/);
 const bundled=JSON.parse(await fs.readFile(new URL('../public/testnet-peers.json',import.meta.url),'utf8'));
 const fallback=nodeDirectory(bundled);
 assert.ok(fallback.length>0);
 assert.deepEqual(fallback,bundled.peers);
});
