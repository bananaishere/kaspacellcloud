import test from 'node:test';
import assert from 'node:assert/strict';
import {sdk} from '../lab/kaspa/payment.mjs';
import {vaultKeyMessage,vaultMasterKey,encryptVault} from '../src/vault-crypto.js';
import {createGateway} from '../lab/lib/gateway.mjs';
import {inspectUpload} from '../lab/lib/archive.mjs';
import {storedVaultHeader} from '../lab/lib/vault-header.mjs';
import {VAULT_FILE} from '../lab/lib/vault-format.mjs';
import {Storage} from '../lab/lib/storage.mjs';
import {hash} from '../lab/lib/integrity.mjs';
import fs from 'node:fs/promises';
import path from 'node:path';
test('private gateway and archive inspection expose ciphertext only, require matching owner and never reveal metadata',async()=>{
 const key=new sdk.PrivateKey('01'.repeat(32)),owner=key.toPublicKey().toString().slice(-64),signature=sdk.signMessage({message:vaultKeyMessage(owner),privateKey:key,noAuxRand:true}),password='palavra passe apenas de teste';
 const master=await vaultMasterKey(owner,password,signature),sealed=await encryptVault(new TextEncoder().encode('conteudo secreto'),{name:'NOME PRIVADO',fileName:'ficheiro-secreto.txt',type:'text/plain'},master,owner);
 const inspected=inspectUpload(Buffer.from(sealed.bytes),VAULT_FILE);assert.equal(inspected.mode,'vault');assert.equal(inspected.vault.owner,owner);assert.deepEqual(Object.keys(inspected.files),[VAULT_FILE]);
 const manifest={mode:'vault',author_pubkey:owner,files:[{name:VAULT_FILE,stripes:[{}]}]},id='ab'.repeat(32),storage={async manifest(){return manifest;},async stripe(){return sealed.bytes;},async read(){return Buffer.from(sealed.bytes);}};
 const server=createGateway({storage,domain:'localhost',resolveDeployment:()=>({id})});await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 try{
  const base='http://127.0.0.1:'+server.address().port,root=await fetch(base).then(r=>r.text()),header=await fetch(base+'/?__cellcloud=vault-header').then(r=>r.json());
  for(const secret of ['NOME PRIVADO','ficheiro-secreto.txt',password,signature,'conteudo secreto']){assert.equal(root.includes(secret),false);assert.equal(JSON.stringify(header).includes(secret),false);}
  assert.match(root,/\/\_cellcloud\/vault.js/);assert.deepEqual(header.header,sealed.header);
  const bytes=new Uint8Array(await fetch(base+'/'+VAULT_FILE).then(r=>r.arrayBuffer()));assert.deepEqual(bytes,sealed.bytes);
  // Legacy uploads omitted mode. The immutable hash and encrypted bytes stay
  // unchanged; gateway recognition still requires the validated header/owner.
  delete manifest.mode;
  const legacyRoot=await fetch(base).then(r=>r.text());assert.match(legacyRoot,/\/\_cellcloud\/vault.js/);
  assert.deepEqual((await fetch(base+'/?__cellcloud=vault-header').then(r=>r.json())).header,sealed.header);
  manifest.author_pubkey='00'.repeat(32);await assert.rejects(()=>storedVaultHeader(storage,id),/OWNER_MISMATCH/);
  assert.equal((await fetch(base)).status,503);
 }finally{await new Promise(resolve=>server.close(resolve));}
});

test('encrypted publication persists vault mode through Storage reload and recognises legacy bytes without rewriting them',async()=>{
 const root=await fs.mkdtemp(path.join(import.meta.dirname,'../lab/.local/vault-mode-')),cells=new Map(),cluster={async put(node,digest,bytes){cells.set(node+digest,Buffer.from(bytes));},async get(node,digest){const b=cells.get(node+digest);if(!b)throw Error('MISSING');return b;}};
 const owner='01'.repeat(32),header={v:1,network:'testnet-10',owner,salt:'02'.repeat(32),metadataIv:'03'.repeat(12),dataIv:'04'.repeat(12),metadataCipher:'05'.repeat(16)};
 const {vaultPrefix}=await import('../lab/lib/vault-format.mjs'),bytes=Buffer.concat([vaultPrefix(header),Buffer.alloc(16)]),inspected=inspectUpload(bytes,VAULT_FILE);
 const storage=new Storage(cluster,root),published=await storage.publish(inspected.files,{mode:inspected.mode,author_pubkey:owner});assert.equal(published.manifest.mode,'vault');
 const reloaded=new Storage(cluster,root);assert.equal((await reloaded.manifest(published.id)).mode,'vault');assert.deepEqual(await storedVaultHeader(reloaded,published.id),header);
 const legacy={...published.manifest};delete legacy.mode;const raw=JSON.stringify(legacy),legacyId=hash(raw),file=path.join(root,legacyId+'.json');await fs.writeFile(file,raw);
 assert.deepEqual(await storedVaultHeader(reloaded,legacyId),header);assert.equal(await fs.readFile(file,'utf8'),raw);assert.equal(hash(await fs.readFile(file)),legacyId);
});
