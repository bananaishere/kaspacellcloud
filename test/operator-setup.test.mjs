import test from 'node:test';
import assert from 'node:assert/strict';
import {operatorSetup,operatorRegistration,operatorSupport,PUBLIC_APP_ORIGIN} from '../src/operator-setup.js';
import {validateOperatorConfig,operatorConfigReport} from '../peer/operator-config.mjs';

test('beginner setup generates a complete valid public Testnet config, exact origin and loopback proxy without private data',()=>{
 const optIn=operatorSetup({endpoint:'node.example.org',publicUploads:true});assert.equal(validateOperatorConfig(optIn.config).publicUploads.enabled,true);
 assert.equal(operatorSetup({endpoint:'node.example.org'}).config.publicUploads.enabled,false);
 for(const endpoint of ['node.example.org','wss://node.example.org/peer']){
  const setup=operatorSetup({endpoint,quotaGiB:2}),checked=validateOperatorConfig(setup.config),report=operatorConfigReport(checked);
  assert.equal(setup.url,'wss://node.example.org/peer');assert.equal(setup.config.quotaBytes,2*1024**3);
  assert.equal(setup.config.host,'127.0.0.1');assert.equal(setup.config.reverseProxyTls,true);assert.equal(setup.config.tls,null);
  assert.deepEqual(setup.config.origins,[PUBLIC_APP_ORIGIN]);assert.deepEqual(setup.config.viewerOrigins,['https://{site}.kaspacell.cloud']);assert.equal(report.mainnetPayments,false);assert.equal(report.started,false);assert.equal(report.paymentRequested,false);
  assert.equal(setup.caddyfile,'node.example.org {\n    reverse_proxy 127.0.0.1:8080\n}\n');
  assert.ok(!JSON.stringify(setup.config).includes('5191'));assert.ok(!Object.keys(setup.config).some(k=>/token|password|seed|privateKey/i.test(k)));
 }
});

test('public setup rejects unsafe or injectable endpoints, alternate paths, non-public origins and bad quota before generating files',()=>{
 for(const endpoint of ['', 'localhost','127.0.0.1','wss://node.local/peer','ws://node.example.org/peer','wss://user:secret@node.example.org/peer','wss://node.example.org/peer?token=secret','wss://node.example.org/peer#token','node.example.org { evil }','wss://node.example.org/other'])assert.throws(()=>operatorSetup({endpoint}),endpoint);
 for(const quotaGiB of [0,-1,1.5,1025,Infinity])assert.throws(()=>operatorSetup({endpoint:'node.example.org',quotaGiB}),/QUOTA/);
 for(const origin of ['http://localhost:5191','https://app.example.org/path','https://user:secret@app.example.org','https://localhost'])assert.throws(()=>operatorSetup({endpoint:'node.example.org',origin}));
});

test('registration and support summaries contain only selected public fields, without configuration dumps or private URL credentials',()=>{
 const profile=operatorRegistration({name:' My first node ',endpoint:'node.example.org',nodeId:'ab'.repeat(32)});
 assert.deepEqual(Object.keys(profile),['version','networkId','name','url','nodeId']);assert.equal(profile.name,'My first node');assert.equal(profile.networkId,'testnet-10');
 const support=JSON.parse(operatorSupport({step:2,endpoint:'node.example.org',nodeId:profile.nodeId,token:'secret',seed:'secret',config:{privateKey:'secret'}}));
 assert.deepEqual(support,{network:'testnet-10',step:3,publicEndpoint:profile.url,publicNodeId:profile.nodeId});
 const unsafe=operatorSupport({step:88,endpoint:'wss://name:secret@node.example.org/peer?token=private',nodeId:'not-an-id'});assert.ok(!unsafe.includes('secret'));assert.ok(!unsafe.includes('private'));assert.equal(JSON.parse(unsafe).step,'');
});
