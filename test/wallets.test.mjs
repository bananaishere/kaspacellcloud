import {test} from 'node:test';
import assert from 'node:assert/strict';
import {EventEmitter} from 'node:events';
import {sdk as k,prepareTestnetPayment,validateSignedPaymentSignatures} from '../lab/kaspa/payment.mjs';
import {WalletConnection,detectWallets,normalizeNetwork} from '../src/wallets.js';
import {accountScript,verifyPaymentReview} from '../src/wallet-verifier.js';
// Public test fixtures. No funded accounts or real wallet extensions are used.
const key=new k.PrivateKey('01'.repeat(32)),address=key.toPublicKey().toAddress('testnet').toString(),treasuryAddress=new k.PrivateKey('02'.repeat(32)).toPublicKey().toAddress('testnet').toString(),poolAddress=new k.PrivateKey('03'.repeat(32)).toPublicKey().toAddress('testnet').toString();
const args={networkId:'testnet-10',address,treasuryAddress,poolAddress,manifestId:'ab'.repeat(32),tier:'STANDARD',virtualDaaScore:'100',utxos:[{outpoint:{transactionId:'11'.repeat(32),index:0},amount:'100000000000',scriptPublicKey:k.payToAddressScript(address).toJSON(),blockDaaScore:'10',isCoinbase:false}]};
const expected={address,treasuryAddress,poolAddress,manifestId:args.manifestId,tier:args.tier};
const fixture=()=>({...prepareTestnetPayment(args),mode:'RPC_TESTNET_DRAFT',chainVerified:true,expiresAt:Date.now()+120000});
function provider(kind){const p=new EventEmitter();p.address=address;p.network=kind==='kasware'?'kaspa_testnet_10':'testnet-10';p.signCalls=0;p.broadcastCalls=0;
  p.getNetwork=async()=>p.network;p.getAccounts=async()=>[p.address];
  if(kind==='kasware'){p.requestAccounts=async()=>[p.address];p.signPskt=async input=>{p.signCalls++;assert.deepEqual(input.options.signInputs,[{index:0,sighashType:1}]);return k.signTransaction(k.Transaction.deserializeFromSafeJSON(input.txJsonString),[key],true).serializeToSafeJSON();};}
  else {p.connect=async()=>true;p.getAccount=async()=>({address:p.address,publicKey:key.toPublicKey().toString()});delete p.getAccounts;p.signTx=async(network,json)=>{p.signCalls++;assert.equal(network,'testnet-10');return k.signTransaction(k.Transaction.deserializeFromSafeJSON(json),[key],true).serializeToSafeJSON();};}
  for(const method of ['sendKaspa','pushTx','signAndBroadcastTx'])p[method]=()=>{p.broadcastCalls++;throw Error('MUST_NOT_BROADCAST');};return p;
}
test('Kaspire uses the injected request API for binding the account and signing reviewed PSKT without broadcasting',async()=>{
  const p=new EventEmitter(),calls=[];
  p.isKaspire=true;
  let network='testnet-10';
  const plan=fixture();
  p.request=async({method,params})=>{
    calls.push(method);
    switch(method){
      case 'requestAccounts':case 'getAccounts':return [address];
      case 'getNetwork':return network;
      case 'getPublicKey':return key.toPublicKey().toString().slice(-64);
      case 'signPskt':
        assert.deepEqual(params,{psktTransactionJson:plan.unsignedJson,signInputs:plan.signInputs,submitTransaction:false});
        return {psktTransactionJson:k.signTransaction(k.Transaction.deserializeFromSafeJSON(params.psktTransactionJson),[key],true).serializeToSafeJSON()};
      default:throw Error('Unexpected provider request: '+method);
    }
  };
  const c=new WalletConnection({kaspire:p});
  assert.equal(detectWallets({kaspire:{request:p.request}}).length,0);
  assert.deepEqual(detectWallets({kaspire:p}).map(w=>w.id),['kaspire']);assert.equal(calls.length,0);
  const snapshot=await c.connect('kaspire');
  assert.equal(snapshot.messageSigningSupported,true);assert.equal(snapshot.signingSupported,true);
  assert.equal(p.listenerCount('networkChanged'),1);
  await assert.rejects(c.signReview(plan,expected),/Confirma/);
  const signed=await c.signReview(plan,expected,{approved:true});
  assert.equal(signed.broadcast,false);
  assert.equal(validateSignedPaymentSignatures(plan,signed.signedJson).verifiedInputCount,1);
  await assert.rejects(c.signVaultFactor({approved:true}),/Kaspire.*Cofres/);
  p.emit('networkChanged','kasplex');
  assert.equal(p.listenerCount('networkChanged'),0);
  await assert.rejects(c.current(),/Liga primeiro/);
  network='kasplex';
  await assert.rejects(c.connect('kaspire'),/Kaspa L1/);
  assert.equal(calls.filter(method=>method==='signPskt').length,1);
  c.dispose();
});
test('native discovery detects KasWare and Kastle independently, including late injection',async()=>{
  const host={};assert.deepEqual(detectWallets(host),[]);host.kastle=provider('kastle');assert.equal(detectWallets(host)[0].id,'kastle');host.kasware=provider('kasware');assert.deepEqual(detectWallets(host).map(w=>w.id),['kasware','kastle']);
  const c=new WalletConnection(host);await c.connect('kasware');assert.equal(host.kasware.listenerCount('accountsChanged'),1);await c.connect('kastle');assert.equal(host.kasware.listenerCount('accountsChanged'),0);assert.equal((await c.current()).name,'Kastle');c.dispose();assert.equal(host.kastle.listenerCount('accountsChanged'),0);
  assert.equal(normalizeNetwork('kaspa_testnet_10'),'testnet-10');assert.notEqual(normalizeNetwork('testnet'),'testnet-10');assert.notEqual(normalizeNetwork('testnet-11'),'testnet-10');
});
test('both native signing APIs preserve the independently reviewed transaction and never broadcast',async()=>{
  for(const kind of ['kasware','kastle']){const p=provider(kind),c=new WalletConnection({[kind]:p});await c.connect(kind);const plan=fixture();
    assert.equal(verifyPaymentReview(plan,expected).verified,true);await assert.rejects(()=>c.signReview(plan,expected),/Confirma/);
    const signed=await c.signReview(plan,expected,{approved:true});assert.equal(signed.broadcast,false);assert.equal(p.signCalls,1);assert.equal(p.broadcastCalls,0);c.dispose();}
});

test('two-input STANDARD review preserves SDK ordinal sequences through both wallets and native verification',async()=>{
 const sizeBytes=13682866,context={...expected,sizeBytes};
 const makePlan=()=>({...prepareTestnetPayment({...args,utxos:[0,1].map(index=>({...args.utxos[0],amount:'6000000000',outpoint:{...args.utxos[0].outpoint,index}}))}),mode:'RPC_TESTNET_DRAFT',chainVerified:true,expiresAt:Date.now()+120000,billing:{operation:'PUBLISH',manifestId:args.manifestId,tier:'STANDARD',sizeBytes}});
 for(const kind of ['kasware','kastle']){
  const p=provider(kind);
  if(kind==='kasware')p.signPskt=async input=>{p.signCalls++;assert.deepEqual(input.options.signInputs,[{index:0,sighashType:1},{index:1,sighashType:1}]);return k.signTransaction(k.Transaction.deserializeFromSafeJSON(input.txJsonString),[key],true).serializeToSafeJSON();};
  const c=new WalletConnection({[kind]:p});await c.connect(kind);const plan=makePlan();
  assert.deepEqual(JSON.parse(plan.unsignedJson).inputs.map(i=>i.sequence),['0','1']);assert.equal(verifyPaymentReview(plan,context).verified,true);
  const signed=await c.signReview(plan,context,{approved:true});assert.equal(validateSignedPaymentSignatures(plan,signed.signedJson).verifiedInputCount,2);assert.equal(p.signCalls,1);assert.equal(p.broadcastCalls,0);
  for(const sequence of ['0','2','18446744073709551615']){const altered=makePlan(),tx=JSON.parse(altered.unsignedJson);tx.inputs[1].sequence=sequence;altered.unsignedJson=JSON.stringify(tx);await assert.rejects(()=>c.signReview(altered,context,{approved:true}),/entradas da transação/);}
  assert.equal(p.signCalls,1);c.dispose();
 }
});

test('stalled native signatures time out, never retry and discard late results even after reconnect',async()=>{
  for(const kind of ['kasware','kastle']){
    const p=provider(kind),method=kind==='kasware'?'signPskt':'signTx';let resolveSignature;
    p[method]=()=>{p.signCalls++;return new Promise(resolve=>{resolveSignature=resolve;});};
    const c=new WalletConnection({[kind]:p},()=>{},{signingTimeoutMs:15});await c.connect(kind);
    const plan=fixture(),first=c.signReview(plan,expected,{approved:true});
    await assert.rejects(first,/não respondeu/);
    const late=k.signTransaction(k.Transaction.deserializeFromSafeJSON(plan.unsignedJson),[key],true).serializeToSafeJSON();
    resolveSignature(late);await new Promise(resolve=>setTimeout(resolve,0));
    c.clear();await c.connect(kind);
    await assert.rejects(()=>c.signReview(fixture(),expected,{approved:true}),/Já existe/);
    assert.equal(p.signCalls,1);assert.equal(p.broadcastCalls,0);c.dispose();
  }
});

test('concurrent signature requests are blocked and explicit rejection releases the request lock',async()=>{
  const p=provider('kasware');let rejectSignature;
  p.signPskt=()=>{p.signCalls++;return new Promise((_,reject)=>{rejectSignature=reject;});};
  const c=new WalletConnection({kasware:p});await c.connect('kasware');
  const first=c.signReview(fixture(),expected,{approved:true});
  await new Promise(resolve=>setTimeout(resolve,0));
  await assert.rejects(()=>c.signReview(fixture(),expected,{approved:true}),/Já existe/);
  rejectSignature(Object.assign(Error('Rejected'),{code:4001}));await assert.rejects(first,e=>e.message==='Rejected'&&e.code===4001&&e.source==='wallet');
  assert.equal(c.signatureRequest,null);assert.equal(p.signCalls,1);assert.equal(p.broadcastCalls,0);c.dispose();
});

test('native RPC disconnection identifies the wallet as its source without retrying or broadcasting',async()=>{
  const p=provider('kasware');p.signPskt=async()=>{p.signCalls++;throw Error('RPC Server (remote error) -> WebSocket disconnected');};
  const c=new WalletConnection({kasware:p});await c.connect('kasware');
  await assert.rejects(()=>c.signReview(fixture(),expected,{approved:true}),error=>error.source==='wallet'&&error.message.includes('WebSocket disconnected'));
  assert.equal(p.signCalls,1);assert.equal(p.broadcastCalls,0);assert.equal(c.signatureRequest,null);c.dispose();
});
test('disconnect then reconnect works repeatedly for both providers without stale listeners or automatic prompts',async()=>{
  for(const kind of ['kasware','kastle']){
    const p=provider(kind),method=kind==='kastle'?'connect':'requestAccounts',original=p[method];let requests=0;
    p[method]=async(...args)=>{requests++;return original(...args);};
    const host={[kind]:p},changes=[],c=new WalletConnection(host,value=>changes.push(value));
    detectWallets(host);assert.equal(requests,0);
    for(let attempt=0;attempt<3;attempt++){
      const connected=await c.connect(kind);assert.equal(connected.id,kind);assert.equal((await c.current()).address,address);assert.equal(p.listenerCount('accountsChanged'),1);
      c.clear();assert.equal(changes.at(-1),null);assert.equal(p.listenerCount('accountsChanged'),0);await assert.rejects(()=>c.current(),/Liga primeiro/);
    }
    assert.equal(requests,3);assert.equal(p.broadcastCalls,0);c.dispose();
  }
});
test('wallet changes, mainnet, refused connections, missing capabilities and altered signatures fail closed',async()=>{
  const p=provider('kasware'),c=new WalletConnection({kasware:p});await c.connect('kasware');p.emit('accountsChanged',[]);await assert.rejects(()=>c.current(),/Liga primeiro/);
  await c.connect('kasware');p.network='kaspa_mainnet';await assert.rejects(()=>c.current(),/alterada/);assert.equal(p.signCalls,0);
  p.network='kaspa_testnet_10';p.requestAccounts=async()=>{throw Object.assign(Error('Rejected'),{code:4001});};await assert.rejects(()=>c.connect('kasware'),e=>e.code===4001);
  const old=provider('kastle');delete old.signTx;const legacy=new WalletConnection({kastle:old});assert.equal((await legacy.connect('kastle')).signingSupported,false);await assert.rejects(()=>legacy.signReview(fixture(),expected,{approved:true}),/sem enviar/);assert.equal(old.broadcastCalls,0);legacy.dispose();
  const changed=provider('kasware');changed.signPskt=async input=>{const signed=JSON.parse(k.signTransaction(k.Transaction.deserializeFromSafeJSON(input.txJsonString),[key],true).serializeToSafeJSON());signed.outputs[1].value='1';return JSON.stringify(signed);};const bad=new WalletConnection({kasware:changed});await bad.connect('kasware');await assert.rejects(()=>bad.signReview(fixture(),expected,{approved:true}));bad.dispose();c.dispose();
});
test('independent browser review rejects modified prices, recipients, funding, payload, expiry and mainnet',()=>{
  assert.equal(accountScript(address),'0000'+k.payToAddressScript(address).toJSON().script);
  const oldSplit=fixture(),oldTx=JSON.parse(oldSplit.unsignedJson);
  oldSplit.treasurySompi=String(BigInt(oldSplit.totalSompi)*3n/100n);oldSplit.poolSompi=String(BigInt(oldSplit.totalSompi)-BigInt(oldSplit.treasurySompi));
  oldTx.outputs[0].value=oldSplit.treasurySompi;oldTx.outputs[1].value=oldSplit.poolSompi;oldSplit.unsignedJson=JSON.stringify(oldTx);
  assert.throws(()=>verifyPaymentReview(oldSplit,expected));
  const legacy=fixture(),legacyTx=JSON.parse(legacy.unsignedJson);
  legacy.split='95/5';legacy.treasurySompi=String(BigInt(legacy.totalSompi)*5n/100n);legacy.poolSompi=String(BigInt(legacy.totalSompi)-BigInt(legacy.treasurySompi));
  legacyTx.outputs[0].value=legacy.treasurySompi;legacyTx.outputs[1].value=legacy.poolSompi;legacy.unsignedJson=JSON.stringify(legacyTx);
  assert.equal(verifyPaymentReview(legacy,{...expected,split:'95/5'}).verified,true);
  assert.throws(()=>verifyPaymentReview(legacy,expected));
  for(const mutate of [p=>p.tier='UPDATE',p=>p.expiresAt=0,p=>p.networkId='mainnet',p=>p.poolAddress=address,p=>p.totalSompi='1',p=>{const tx=JSON.parse(p.unsignedJson);tx.outputs.push(tx.outputs[0]);p.unsignedJson=JSON.stringify(tx);},p=>{const tx=JSON.parse(p.unsignedJson);tx.payload='';p.unsignedJson=JSON.stringify(tx);},p=>{const tx=JSON.parse(p.unsignedJson);tx.inputs[0].utxo.scriptPublicKey='000051';p.unsignedJson=JSON.stringify(tx);},p=>p.signInputs[0].sighashType=2]){const plan=fixture();mutate(plan);assert.throws(()=>verifyPaymentReview(plan,expected));}
});

test('KaspaCell Pay sends a direct merchant payment on testnet-10 and returns the txid',async()=>{
  const p=provider('kasware'),calls=[],txid='cd'.repeat(32);
  p.sendKaspa=async(to,amount,options)=>{calls.push({to,amount,options});return JSON.stringify({id:txid});};
  const c=new WalletConnection({kasware:p});await c.connect('kasware');
  const result=await c.sendKaspa({toAddress:treasuryAddress,sompi:'100000000',payload:'cellcloud-pay:pay_demo',approved:true});
  assert.deepEqual(result.txid,txid);
  assert.deepEqual(calls,[{to:treasuryAddress,amount:100000000,options:{payload:'cellcloud-pay:pay_demo'}}]);
  await assert.rejects(()=>c.sendKaspa({toAddress:treasuryAddress,sompi:'100000000',payload:'x'}),/Confirma primeiro/);
});

test('Kastle receives the payment payload as hex and a plain txid',async()=>{
  const p=provider('kastle'),calls=[],txid='ef'.repeat(32);
  p.sendKaspa=async(to,amount,options)=>{calls.push({to,amount,options});return txid;};
  const c=new WalletConnection({kastle:p});await c.connect('kastle');
  const result=await c.sendKaspa({toAddress:treasuryAddress,sompi:'25000000',payload:'cellcloud-pay:pay_demo',approved:true});
  assert.equal(result.txid,txid);
  assert.equal(calls[0].options.payload,Buffer.from('cellcloud-pay:pay_demo','utf8').toString('hex'));
  assert.equal(calls[0].amount,25000000);
});

test('KaspaCell Pay rejects wallets without direct send support and malformed txids',async()=>{
  const unsupported=provider('kasware');
  unsupported.sendKaspa=async()=>{throw Error('PAY_WALLET_UNSUPPORTED');};
  const c=new WalletConnection({kasware:unsupported});await c.connect('kasware');
  await assert.rejects(()=>c.sendKaspa({toAddress:treasuryAddress,sompi:'1',payload:'x',approved:true}),/UNSUPPORTED/);
  const malformed=provider('kasware');malformed.sendKaspa=async()=>JSON.stringify({id:'not-a-txid'});
  const d=new WalletConnection({kasware:malformed});await d.connect('kasware');
  await assert.rejects(()=>d.sendKaspa({toAddress:treasuryAddress,sompi:'1',payload:'x',approved:true}),/txid válido/);
});
