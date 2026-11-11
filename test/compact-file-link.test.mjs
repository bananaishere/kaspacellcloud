import test from 'node:test';
import assert from 'node:assert/strict';
import {compactFileHash,expandCompactFileHash} from '../viewer/compact-file-link.js';
import {fileViewerLink,parseFileViewerLink} from '../viewer/file-policy.js';
const root='6c66124b2bad75403210f96e8effc2daaee14c2830febe16bc136c00b4de3925',author='07f24b766a0332a48a92b271e5ff964385e7e72f135cd7adc7e1f93e586f9d93',pin='5a8679c1f28cdad1cac698923773b818a01598159b4868612fd4ee095fb628e9',peer={url:'wss://kaspanode.duckdns.org/peer',nodeId:pin};
const args={appOrigin:'https://kaspacellcloud.vercel.app',network:'testnet-10',id:root,application:{rootManifestId:root,author},name:'KasRegister',peers:[peer],language:'en'};
const legacy=new URL(args.appOrigin+'/files.html');legacy.hash=new URLSearchParams({network:'testnet-10',app:root,author,name:args.name,peers:JSON.stringify(args.peers),lang:'en'}).toString();
test('KasRegister compact link is self-contained and substantially shorter, without truncating root, author or pinned node identity',()=>{
 const compact=new URL(fileViewerLink(args));assert.match(compact.hash,/^#KasRegister~c1\./);assert.ok(compact.href.length<legacy.href.length*0.60);
 assert.deepEqual(parseFileViewerLink(compact),parseFileViewerLink(legacy));const parsed=parseFileViewerLink(compact);assert.equal(parsed.application.rootManifestId,root);assert.equal(parsed.application.author,author);assert.equal(parsed.peers[0].nodeId,pin);assert.equal(parsed.peers[0].url,peer.url);
 const reordered=new URL(legacy);reordered.hash='lang=en&'+legacy.hash.slice(1).replace('&lang=en','');assert.deepEqual(parseFileViewerLink(reordered),parsed);
});
test('compact immutable/stable links retain language, Unicode names and multiple peers, including permitted local laboratory endpoints',()=>{
 for(const language of ['pt','en'])for(const application of [undefined,args.application])for(const name of ['Fotos da viagem','Álbum 🖼️ ~ ? & # = % /','', '🖼️'.repeat(35)]){
  const input={...args,language,application,name,peers:[peer,{url:'wss://other.example.org:9443/peer',nodeId:'ff'.repeat(32)}]},parsed=parseFileViewerLink(new URL(fileViewerLink(input)));
  assert.equal(parsed.name,new TextDecoder().decode(new TextEncoder().encode(name.slice(0,80)))||'CellCloud');assert.equal(parsed.language,language);assert.deepEqual(parsed.peers,input.peers);assert.equal(parsed.application?.rootManifestId,application?.rootManifestId);assert.equal(parsed.id,application?null:root);
 }
 const local={...args,appOrigin:'http://127.0.0.1:5191',peers:[{url:'ws://[::1]:6091/peer',nodeId:pin}]};assert.equal(parseFileViewerLink(new URL(fileViewerLink(local))).peers[0].url,local.peers[0].url);
});
test('damaged, truncated, non-canonical and unknown-version compact links are rejected; legacy links keep their existing security checks',()=>{
 const hash=compactFileHash(args),token=hash.split('~c1.')[1],prefix='#KasRegister~c1.';
 for(const fragment of [prefix+token.slice(0,-2),prefix+token+'A',prefix+token+'=',prefix+'A',prefix+'!invalid',hash.replace('~c1.','~c2.'),'#Other-name~c1.'+token])assert.throws(()=>expandCompactFileHash(fragment));
 const body=Uint8Array.from(atob(token.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0));body[2]^=1;const corrupt=btoa(String.fromCharCode(...body)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');assert.throws(()=>expandCompactFileHash(prefix+corrupt),/CHECKSUM/);
 assert.throws(()=>expandCompactFileHash('#x~c1.'+'a'.repeat(6000)),/COMPACT/);
 const invalid=new URL(legacy);invalid.hash=invalid.hash.replace('testnet-10','mainnet');assert.throws(()=>parseFileViewerLink(invalid),/TESTNET_ONLY/);
});
