import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import WebSocket from 'ws';
import {PeerStore} from '../peer/store.mjs';
import {startPeerServer} from '../peer/server.mjs';
import {PeerClient} from '../src/peer-client.js';
import {nodeProfile,checkCommunityNode} from '../src/community-nodes.js';
import {scanNodeTopology,probeNode,sessionNodeProfile} from '../src/node-topology.js';

test('real signed topology discovers a neighbour, detects its outage and return without writes or an upload token',async t=>{
 const directory=await fs.mkdtemp(path.join(os.tmpdir(),'cellcloud-topology-')),origin='http://127.0.0.1:5191';
 const a=await new PeerStore({directory:path.join(directory,'a'),quotaBytes:8*1024**2}).init();let b=await new PeerStore({directory:path.join(directory,'b'),quotaBytes:8*1024**2}).init();
 let serverA,serverB;t.after(async()=>{await serverA?.close();await serverB?.close();a.close();b.close();await fs.rm(directory,{recursive:true,force:true});});
 serverA=await startPeerServer({store:a,origins:[origin]});serverB=await startPeerServer({store:b,origins:[origin]});
 const pa={version:1,networkId:'testnet-10',name:'Entry',url:'ws://127.0.0.1:'+serverA.port+'/peer',nodeId:a.nodeId},pb={url:'ws://127.0.0.1:'+serverB.port+'/peer',nodeId:b.nodeId};
 a.replicaPeers=[pb];b.replicaPeers=[{url:pa.url,nodeId:a.nodeId}];
 const grants=await Promise.all([fs.readFile(a.grantPath,'utf8'),fs.readFile(b.grantPath,'utf8')]),operations=[];
 const normalize=value=>sessionNodeProfile(value,{origin}),makePeer=options=>new PeerClient({...options,socketFactory:url=>{const socket=new WebSocket(url,{headers:{Origin:origin}}),send=socket.send.bind(socket);socket.send=(data,...args)=>{operations.push(JSON.parse(data).operation);return send(data,...args);};return socket;}}),probe=(profile,{signal})=>probeNode(profile,{signal,secureContext:false,makePeer});
 const first=await scanNodeTopology([pa],{normalize,probe});assert.equal(first.profiles.length,2);assert.ok(first.profiles[1].discoveredFrom===a.nodeId);assert.ok(Object.values(first.reports).every(r=>r.online&&r.identityVerified));
 assert.ok(Object.values(first.reports).every(r=>r.writesEnabled===false));
 await serverB.close();serverB=null;
 const offline=await scanNodeTopology(first.profiles,{normalize,probe});assert.equal(offline.reports[a.nodeId].online,true);assert.equal(offline.reports[b.nodeId].online,false);
 b=await new PeerStore({directory:path.join(directory,'b'),quotaBytes:8*1024**2}).init();b.replicaPeers=[{url:pa.url,nodeId:a.nodeId}];serverB=await startPeerServer({store:b,origins:[origin],port:Number(new URL(pb.url).port)});
 const restored=await scanNodeTopology(offline.profiles,{normalize,probe});assert.equal(restored.reports[b.nodeId].online,true);assert.deepEqual([...new Set(operations)].sort(),['hello','replicaStatus']);assert.equal(a.jobs.size+b.jobs.size,0);assert.deepEqual(await Promise.all([fs.readFile(a.grantPath,'utf8'),fs.readFile(b.grantPath,'utf8')]),grants);
});

test('public discovery uses signed neighbour hints but independently rejects a wrong identity, conflicts and unsafe addresses',async t=>{
 const directory=await fs.mkdtemp(path.join(os.tmpdir(),'cellcloud-public-topology-')),origin='https://operators.example.com',stores=[],servers=[];
 t.after(async()=>{for(const server of servers)await server.close();for(const store of stores)store.close();await fs.rm(directory,{recursive:true,force:true});});
 for(const name of ['a','b']){const store=await new PeerStore({directory:path.join(directory,name),quotaBytes:8*1024**2}).init();stores.push(store);servers.push(await startPeerServer({store,origins:[origin]}));}
 const profiles=stores.map((store,i)=>({version:1,networkId:'testnet-10',name:'Public '+i,url:'wss://node-'+i+'.example.com/peer',nodeId:store.nodeId}));stores[0].replicaPeers=[{url:profiles[1].url,nodeId:profiles[1].nodeId}];
 const makePeer=options=>new PeerClient({...options,socketFactory:url=>new WebSocket('ws://127.0.0.1:'+servers[profiles.findIndex(p=>p.url===url)].port+'/peer',{headers:{Origin:origin}})});
 const probe=(profile,{signal})=>checkCommunityNode(profile,{approved:true,signal,makePeer});
 const found=await scanNodeTopology([profiles[0]],{normalize:nodeProfile,probe});assert.equal(found.profiles.length,2);assert.ok(found.reports[profiles[1].nodeId].online);
 stores[0].replicaPeers=[{url:profiles[1].url,nodeId:'ff'.repeat(32)}];
 const forged=await scanNodeTopology([profiles[0]],{normalize:nodeProfile,probe});assert.equal(forged.reports['ff'.repeat(32)].online,false);assert.equal(forged.reports['ff'.repeat(32)].error,'PEER_IDENTITY_CHANGED');
 stores[0].replicaPeers=[{url:profiles[0].url,nodeId:profiles[1].nodeId},{url:'ws://127.0.0.1:1/peer',nodeId:'ee'.repeat(32)}];
 const refused=await scanNodeTopology([profiles[0]],{normalize:nodeProfile,probe});assert.equal(refused.profiles.length,1);assert.equal(refused.conflicts.length,1);assert.equal(refused.skipped,1);
});

test('topology scans are bounded, cancellable, preserve seed pins and do not follow claims from an unverified node',async()=>{
 const profile=i=>({version:1,networkId:'testnet-10',name:'Node '+i,nodeId:i.toString(16).padStart(64,'0'),url:'wss://n'+i+'.example.com/peer'}),normalize=nodeProfile;
 let active=0,peak=0,calls=0;
 const probe=async profile=>{active++;peak=Math.max(peak,active);calls++;await new Promise(resolve=>setImmediate(resolve));active--;const i=Number(BigInt('0x'+profile.nodeId));return {nodeId:profile.nodeId,identityVerified:true,online:true,checkedAt:Date.now(),neighbours:[i+1,i+2,i+3].map(n=>({url:('wss://n'+n+'.example.com/peer'),nodeId:n.toString(16).padStart(64,'0')}))};};
 const bounded=await scanNodeTopology([profile(1)],{normalize,probe,limit:5});assert.equal(bounded.profiles.length,5);assert.equal(calls,5);assert.ok(peak<=2);assert.ok(bounded.skipped>0);
 const abort=new AbortController();let forbidden=0;abort.abort();await scanNodeTopology([profile(1)],{normalize,signal:abort.signal,probe:()=>{forbidden++;}});assert.equal(forbidden,0);
 const bad=await scanNodeTopology([profile(1)],{normalize,probe:async p=>({nodeId:p.nodeId,online:true,identityVerified:false,neighbours:[profile(2)]})});assert.equal(bad.profiles.length,1);assert.equal(bad.reports[profile(1).nodeId].online,false);
 assert.throws(()=>sessionNodeProfile({...profile(1),url:'ws://192.168.0.2:8080/peer'},{origin:'https://app.example.com'}));
 assert.throws(()=>sessionNodeProfile({...profile(1),url:'ws://127.0.0.1:8080/peer'},{origin:'https://app.example.com',config:{privateLocalTestnetPreview:true}}),/CONSENT/);
});
