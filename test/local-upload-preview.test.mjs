import test from 'node:test';
import assert from 'node:assert/strict';
import AdmZip from 'adm-zip';
import {inspectZipLocal} from '../src/inspect-zip-local.js';
import {sdk} from '../lab/kaspa/payment.mjs';
import {estimateVaultSize,vaultKeyMessage,vaultMasterKey,encryptVault} from '../src/vault-crypto.js';
test('file selection determines ZIP expanded tier locally without uploading any bytes',async()=>{
 const before=globalThis.fetch;globalThis.fetch=()=>{throw Error('NO_NETWORK_BEFORE_DEPLOY');};
 try{const zip=new AdmZip();zip.addFile('index.html',Buffer.alloc(6*1048576,32));const file=new File([zip.toBuffer()],'site.zip');const result=await inspectZipLocal(file);assert.equal(result.sizeBytes,6*1048576);assert.equal(result.recommendedTier,'STANDARD');assert.equal(result.mode,'web');assert.ok(file.size<5*1048576);}finally{globalThis.fetch=before;}
});
test('private price preview includes exactly the encrypted metadata and tag overhead',async()=>{
 const key=new sdk.PrivateKey('01'.repeat(32)),owner=key.toPublicKey().toString().slice(-64),signature=sdk.signMessage({message:vaultKeyMessage(owner),privateKey:key,noAuxRand:true}),master=await vaultMasterKey(owner,'palavra passe teste seguro',signature);
 const file=new File(['teste'],'fotografia é.txt',{type:'text/plain'}),name='Nome privado á';
 const encrypted=await encryptVault(new Uint8Array(await file.arrayBuffer()),{name,fileName:file.name,type:file.type},master,owner);
 assert.equal(estimateVaultSize(file,name),encrypted.bytes.length);
});
