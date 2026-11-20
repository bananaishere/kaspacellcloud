import test from 'node:test';
import assert from 'node:assert/strict';
import {EventEmitter} from 'node:events';
import fs from 'node:fs/promises';
import path from 'node:path';
import AdmZip from 'adm-zip';
import {sdk} from '../lab/kaspa/payment.mjs';
import {Storage} from '../lab/lib/storage.mjs';
import {OwnershipRegistry} from '../lab/lib/ownership.mjs';
import {WalletConnection} from '../src/wallets.js';
import {ownershipPublicKey,ownershipSignature,verifyOwnershipManifest,verifyOwnershipChallenge,ownershipError} from '../src/ownership-client.js';
const key=new sdk.PrivateKey('01'.repeat(32)),other=new sdk.PrivateKey('02'.repeat(32)),pub=key.toPublicKey().toString().slice(-64),address=key.toPublicKey().toAddress('testnet').toString(),domain='http://127.0.0.1:5191';

test('busy wallet queries recover with bounded retries; signing is never automatically retried',async()=>{
  const f=await fixture(),p=provider('kastle'),c=new WalletConnection({kastle:p});await c.connect('kastle');
  const challenge=await f.book.challenge(f.expected),sign=p.signMessage;let busyReads=1;
  p.getNetwork=async()=>{if(busyReads-->0)throw Error('OPERATION_IN_PROGRESS');return p.network;};
  p.signMessage=async message=>{const signature=await sign(message);busyReads=1;return signature;};
  const proof=await c.signOwnership(challenge,f.expected,{approved:true});assert.equal(p.calls,1);assert.equal(sdk.verifyMessage({message:challenge.message,signature:proof.signature,publicKey:pub}),true);
  let failedSignCalls=0;p.signMessage=async()=>{failedSignCalls++;throw Object.assign(Error('Wallet busy'),{code:'OPERATION_IN_PROGRESS'});};
  await assert.rejects(()=>c.signOwnership(challenge,f.expected,{approved:true}),{code:'OPERATION_IN_PROGRESS'});assert.equal(failedSignCalls,1);
  let reads=0;p.getNetwork=async()=>{reads++;throw Error('OPERATION_IN_PROGRESS');};await assert.rejects(()=>c.current(),/OPERATION_IN_PROGRESS/);assert.equal(reads,4);
  assert.match(ownershipError({code:'OPERATION_IN_PROGRESS'}),/carteira ainda está ocupada/);
  assert.match(ownershipError({message:'OPERATION_IN_PROGRESS',status:409,source:'storage'}),/armazenamento está/);
  assert.match(ownershipError({message:'STORAGE_OPERATION_IN_PROGRESS',status:409,source:'storage'}),/armazenamento está/);
  reads=0;p.getNetwork=async()=>{reads++;throw Error('USER_REJECTED');};await assert.rejects(()=>c.current(),/USER_REJECTED/);assert.equal(reads,1);c.dispose();
});
async function fixture(){const parent=path.join(import.meta.dirname,'../lab/.local');await fs.mkdir(parent,{recursive:true});const root=await fs.mkdtemp(path.join(parent,'ownership-wallet-')),storage=new Storage({async put(){}},path.join(root,'manifests'));const book=new OwnershipRegistry({file:path.join(root,'ownership.json'),storage,ownedAliases:true,domain});await book.load();const zip=new AdmZip();zip.addFile('index.html',Buffer.from('owned'));const {id,manifest}=await storage.publish({'index.html':Buffer.from('owned')},{author_pubkey:pub,originalArchive:{name:'owned.zip',bytes:zip.toBuffer()}});const merkleRoot=await verifyOwnershipManifest(manifest,id,pub),expected={operation:'CREATE',manifestId:id,rootManifestId:id,originalMerkleRoot:merkleRoot,merkleRoot,author_pubkey:pub,domain,instanceId:book.instanceId,previousManifestId:null,revision:1,appId:'owned-'+id.slice(0,48),name:'Owned wallet test'};return {book,storage,id,manifest,expected};}
function provider(kind){const p=new EventEmitter();p.address=address;p.network='testnet-10';p.calls=0;p.getNetwork=async()=>p.network;p.getPublicKey=async()=>key.toPublicKey().toString();p.getAccounts=async()=>[p.address];p.requestAccounts=p.getAccounts;p.connect=async()=>true;p.getAccount=async()=>({address:p.address,publicKey:key.toPublicKey().toString()});p.signMessage=async message=>{p.calls++;return sdk.signMessage({message,privateKey:key});};for(const name of ['signTx','signPskt','sendKaspa','pushTx','signAndBroadcastTx'])p[name]=()=>{throw Error('TRANSACTION_API_MUST_NOT_BE_USED');};return p;}
test('both native message-signing APIs bind wallet, manifest and intent; no approval never prompts, no transaction API is used',async()=>{
  for(const kind of ['kasware','kastle']){
    const f=await fixture(),p=provider(kind),c=new WalletConnection({[kind]:p});const connected=await c.connect(kind);assert.equal(connected.publicKey,pub);assert.equal(connected.messageSigningSupported,true);
    const challenge=await f.book.challenge({...f.expected,networkId:'testnet-10'});assert.equal(verifyOwnershipChallenge(challenge,f.expected).merkleRoot,(await f.book.publication(f.id)).merkleRoot);
    await assert.rejects(()=>c.signOwnership(challenge,f.expected),/APPROVAL/);assert.equal(p.calls,0);
    await assert.rejects(()=>c.signOwnership(challenge,{...f.expected,domain:'https://evil.example'},{approved:true}),/REVIEW_CHANGED/);assert.equal(p.calls,0);
    for(const [field,value] of Object.entries({domain:'https://evil.example',instanceId:'another-instance',operation:'UPDATE',name:'Another app',manifestId:'ab'.repeat(32),rootManifestId:'cd'.repeat(32),merkleRoot:'ef'.repeat(32),originalMerkleRoot:'12'.repeat(32),author_pubkey:other.toPublicKey().toString().slice(-64),revision:2,appId:'another-app',previousManifestId:'34'.repeat(32)})){const body={...JSON.parse(challenge.message.split('\n')[1]),[field]:value};const modified={...challenge,...body,message:'Kaspa CellCloud ownership authorization\n'+JSON.stringify(body)};await assert.rejects(()=>c.signOwnership(modified,f.expected,{approved:true}),/REVIEW_CHANGED/);assert.equal(p.calls,0);}
    const proof=await c.signOwnership(challenge,f.expected,{approved:true});assert.equal(p.calls,1);assert.equal(sdk.verifyMessage({message:challenge.message,signature:proof.signature,publicKey:pub}),true);const result=await f.book.authorize(proof);assert.equal(result.stableAliasChanged,true);assert.equal(result.paymentEnabled,false);c.dispose();
  }
});

test('ownership challenge derives its exact expiry from one clock sample even when the clock advances on every read',async()=>{
 const f=await fixture();let clock=Date.now();f.book.now=()=>clock++;
 const challenge=await f.book.challenge(f.expected);assert.equal(challenge.expiresAt-challenge.issuedAt,120000);
 assert.equal(verifyOwnershipChallenge(challenge,f.expected,{now:challenge.issuedAt}).manifestId,f.id);
});
test('Kaspire signs the displayed ownership message through request and verifies the returned account',async()=>{
  const f=await fixture(),p=new EventEmitter();
  p.isKaspire=true;
  const challenge=await f.book.challenge(f.expected);
  let signer=address,calls=0;
  p.request=async({method,params})=>{
    switch(method){
      case 'requestAccounts':case 'getAccounts':return [address];
      case 'getNetwork':return 'testnet-10';
      case 'getPublicKey':return pub;
      case 'signMessage':
        calls++;
        assert.deepEqual(params,{message:challenge.message,address});
        return {address:signer,publicKey:pub,signedMessage:sdk.signMessage({message:params.message,privateKey:key})};
      default:throw Error('Unexpected provider request: '+method);
    }
  };
  const c=new WalletConnection({kaspire:p});
  await c.connect('kaspire');
  signer=other.toPublicKey().toAddress('testnet').toString();
  await assert.rejects(()=>c.signOwnership(challenge,f.expected,{approved:true}),/OWNERSHIP_KEY_ACCOUNT_MISMATCH/);
  signer=address;
  const proof=await c.signOwnership(challenge,f.expected,{approved:true});
  assert.equal((await f.book.authorize(proof)).stableAliasChanged,true);
  assert.equal(calls,2);
  c.dispose();
});
test('ownership signer rejects modified messages, expired challenges, mainnet and wallet changes during the prompt',async()=>{
  const f=await fixture(),p=provider('kasware'),c=new WalletConnection({kasware:p});await c.connect('kasware');const challenge=await f.book.challenge(f.expected);
  await assert.rejects(()=>c.signOwnership({...challenge,message:challenge.message+' '},f.expected,{approved:true}),/CANONICAL/);
  assert.throws(()=>verifyOwnershipChallenge(challenge,f.expected,{now:challenge.expiresAt}),/EXPIRED/);
  p.network='mainnet';await assert.rejects(()=>c.signOwnership(challenge,f.expected,{approved:true}));assert.equal(p.calls,0);p.network='testnet-10';await c.connect('kasware');
  p.signMessage=async message=>{p.calls++;p.emit('accountsChanged');return sdk.signMessage({message,privateKey:key});};await assert.rejects(()=>c.signOwnership(challenge,f.expected,{approved:true}),/WALLET_CHANGED/);assert.equal(f.book.records.length,0);
  assert.throws(()=>ownershipPublicKey(address,other.toPublicKey().toString()),/MISMATCH/);
  assert.equal(ownershipSignature(Buffer.alloc(64,1).toString('base64')),'01'.repeat(64));assert.throws(()=>ownershipSignature('not-a-signature'),/SIGNATURE_REQUIRED/);
  await assert.rejects(()=>verifyOwnershipManifest({...f.manifest,uploadBytes:99},f.id,pub),/HASH_MISMATCH/);
});
