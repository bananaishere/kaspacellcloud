import test from 'node:test';
import assert from 'node:assert/strict';
import {sdk} from '../lab/kaspa/payment.mjs';
import {vaultKeyMessage,verifyVaultSignature,vaultMasterKey,encryptVault,decryptVault,decryptVaultMetadata} from '../src/vault-crypto.js';
import {readVaultHeader} from '../lab/lib/vault-format.mjs';
import {WalletConnection} from '../src/wallets.js';
const key=new sdk.PrivateKey('01'.repeat(32)),owner=key.toPublicKey().toString().slice(-64),password='ficheiros de teste privados';
const signature=sdk.signMessage({message:vaultKeyMessage(owner),privateKey:key,noAuxRand:true});
test('browser verifies native Kaspa Schnorr without sending its private vault signature',()=>{
 assert.equal(verifyVaultSignature(owner,signature).length,64);
 assert.equal(sdk.verifyMessage({message:vaultKeyMessage(owner),signature,publicKey:owner}),true);
 assert.throws(()=>verifyVaultSignature(owner,'00'.repeat(64)),/SIGNATURE/);
});
test('KasWare vault factor requests deterministic signing explicitly and never calls transaction or network APIs',async()=>{
 const address=key.toPublicKey().toAddress('testnet').toString();let prompts=0,network='testnet-10';
 const provider={async requestAccounts(){return [address];},async getAccounts(){return [address];},async getNetwork(){return network;},async getPublicKey(){return owner;},async signMessage(message,options){assert.deepEqual(options,{noAuxRand:true});prompts++;return sdk.signMessage({message,privateKey:key,noAuxRand:true});},async signPskt(){throw Error('TRANSACTION_API_NOT_ALLOWED');}};
 const connection=new WalletConnection({kasware:provider});await connection.connect('kasware');
 await assert.rejects(()=>connection.signVaultFactor(),/APPROVAL/);assert.equal(prompts,0);
 const first=await connection.signVaultFactor({approved:true}),second=await connection.signVaultFactor({approved:true});assert.equal(first.signature,second.signature);assert.equal(prompts,2);assert.equal(first.owner,owner);
 network='mainnet';await assert.rejects(()=>connection.signVaultFactor({approved:true}));assert.equal(prompts,2);connection.dispose();
});
test('vault needs both factors after reload; metadata and data reject a wrong password, wrong wallet or tampering',async()=>{
 const input=new TextEncoder().encode('CONTEUDO CONFIDENCIAL DE TESTE'),info={name:'Nome que não pode ser público',fileName:'notas-secretas.txt',type:'text/plain'};
 const master=await vaultMasterKey(owner,password,signature),sealed=await encryptVault(input,info,master,owner);
 assert.equal(new TextDecoder().decode(sealed.bytes).includes(info.fileName),false);assert.equal(new TextDecoder().decode(sealed.bytes).includes(info.name),false);assert.equal(new TextDecoder().decode(sealed.bytes).includes('CONTEUDO CONFIDENCIAL'),false);
 const restored=await vaultMasterKey(owner,password,sdk.signMessage({message:vaultKeyMessage(owner),privateKey:key,noAuxRand:true}));
 const header=readVaultHeader(sealed.bytes).header;assert.equal((await decryptVaultMetadata(header,restored)).name,info.name);assert.deepEqual((await decryptVault(sealed.bytes,restored)).bytes,input);
 const wrong=await vaultMasterKey(owner,password+' errado',signature);await assert.rejects(()=>decryptVault(sealed.bytes,wrong));
 const other=new sdk.PrivateKey('02'.repeat(32)),otherOwner=other.toPublicKey().toString().slice(-64),otherSig=sdk.signMessage({message:vaultKeyMessage(otherOwner),privateKey:other,noAuxRand:true});
 const wrongWallet=await vaultMasterKey(otherOwner,password,otherSig);await assert.rejects(()=>decryptVault(sealed.bytes,wrongWallet));
 const modified=sealed.bytes.slice();modified[modified.length-1]^=1;await assert.rejects(()=>decryptVault(modified,restored));
 await assert.rejects(()=>decryptVaultMetadata({...header,owner:otherOwner},restored));
 assert.throws(()=>readVaultHeader(new Uint8Array(12)),/CONTAINER/);
});
