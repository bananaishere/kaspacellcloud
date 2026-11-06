import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import WebSocket from 'ws';
import {probeDescriptor,probeLocalPeer} from '../src/local-peer-probe.js';
import {PeerClient} from '../src/peer-client.js';
import {PeerStore} from '../peer/store.mjs';
import {startPeerServer} from '../peer/server.mjs';
import {reconstructStripe} from '../protocol/manifest.js';
import {fixtureRpc,publishFixture,author} from './helpers/replica-fixtures.mjs';

test('preview diagnostic requires a user click, Testnet and an exact pinned loopback endpoint before opening any socket',async()=>{
 const pin='ab'.repeat(32);assert.equal(probeDescriptor('ws://127.0.0.1:6192/peer',pin).nodeId,pin);
 for(const url of ['ws://example.com:6192/peer','ws://192.168.1.2:6192/peer','ws://0.0.0.0:6192/peer','ws://127.0.0.1:6192/peer?token=x','ws://user:pass@127.0.0.1:6192/peer','ws://localhost/peer','wss://example.com/peer','ws://127.0.0.1:6192/other'])assert.throws(()=>probeDescriptor(url,pin),/PINNED_LOOPBACK/);
 let sockets=0;const options={url:'ws://127.0.0.1:6192/peer',nodeId:pin,application:{rootManifestId:pin,author:pin},makePeer:()=>{sockets++;throw Error('UNEXPECTED_SOCKET');}};
 await assert.rejects(()=>probeLocalPeer(options),/USER_CLICK_REQUIRED/);await assert.rejects(()=>probeLocalPeer({...options,approved:true,network:'mainnet'}),/TESTNET_ONLY/);assert.equal(sockets,0);
});

test('HTTPS preview probe reads a signed publication through an authorised origin and reconstructs exact hashes without grants or payments',async t=>{
 const directory=await fs.mkdtemp(path.join(os.tmpdir(),'cellcloud-preview-probe-')),accepted=new Set(),ledger=fixtureRpc({read:async()=>[...accepted],accept:async id=>accepted.add(id)}),store=await new PeerStore({directory,rpc:ledger.rpc}).init(),publication=await publishFixture(store,ledger),origin='https://preview.example',server=await startPeerServer({store,origins:[origin]});
 t.after(async()=>{await server.close();await ledger.rpc.close();await fs.rm(directory,{recursive:true,force:true});});
 const transcript=[];let workerClosed=false;
 const options={url:`ws://127.0.0.1:${server.port}/peer`,nodeId:store.nodeId,application:{rootManifestId:publication.id,author},approved:true,makePeer:args=>{const peer=new PeerClient({...args,socketFactory:url=>new WebSocket(url,{headers:{Origin:origin}})}),request=peer.request.bind(peer);peer.request=(operation,...rest)=>{transcript.push(operation);return request(operation,...rest);};return peer;},makeWorker:()=>({call:async(operation,args)=>{assert.equal(operation,'decode');return reconstructStripe(args.stripe,args.available);},close:()=>{workerClosed=true;}})};
 const report=await probeLocalPeer(options);assert.equal(report.verified,true);assert.equal(report.manifestId,publication.id);assert.equal(report.files[0].sha256,publication.manifest.files[0].sha256);assert.equal(report.files[0].bytes,publication.manifest.files[0].length);assert.equal(report.walletRequests,0);assert.equal(report.paymentSubmissions,0);assert.equal(report.currentL1ConfirmationChecked,false);assert.equal(ledger.state.submissions,0);assert.equal(workerClosed,true);assert.ok(transcript.every(op=>['hello','resolve','manifest','get'].includes(op)));
 await assert.rejects(()=>probeLocalPeer({...options,nodeId:'ff'.repeat(32)}),/IDENTITY_CHANGED/);
 await assert.rejects(()=>probeLocalPeer({...options,application:{...options.application,author:'ff'.repeat(32)}}));
});
