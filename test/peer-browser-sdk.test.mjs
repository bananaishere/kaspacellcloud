import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';
import * as browser from '../vendor/kaspa-web/kaspa.js';
import {sdk as node} from '../lab/kaspa/payment.mjs';
import {paymentEngine} from '../protocol/payment-engine.js';
import {NETWORKS} from '../protocol/network.js';

test('official browser WASM artefacts match pinned checksums and produce the same reviewed transaction as Node bindings',async()=>{
 const sums=JSON.parse(await fs.readFile(new URL('../vendor/kaspa-web/SHA256SUMS.json',import.meta.url)));
 for(const [name,expected] of Object.entries(sums))assert.equal(createHash('sha256').update(await fs.readFile(new URL('../vendor/kaspa-web/'+name,import.meta.url))).digest('hex'),expected);
 browser.initSync({module:await fs.readFile(new URL('../vendor/kaspa-web/kaspa_bg.wasm',import.meta.url))});
 const key=new node.PrivateKey('01'.repeat(32)),address=key.toPublicKey().toAddress('testnet').toString(),config=NETWORKS['testnet-10'];
 const args={networkId:'testnet-10',address,treasuryAddress:config.treasury,poolAddress:config.pool,manifestId:'ab'.repeat(32),tier:'MICRO',sizeBytes:20,virtualDaaScore:'100',feeRate:2,utxos:[{outpoint:{transactionId:'11'.repeat(32),index:0},amount:'100000000000',scriptPublicKey:node.payToAddressScript(address).toJSON(),blockDaaScore:'10',isCoinbase:false}]};
 const native=paymentEngine(node).prepareTestnetPayment(args),web=paymentEngine(browser).prepareTestnetPayment(args);assert.deepEqual(web,native);
 const unsigned=node.Transaction.deserializeFromSafeJSON(web.unsignedJson),signed=node.signTransaction(unsigned,[key],true),signedJson=signed.serializeToSafeJSON();
 assert.equal(paymentEngine(browser).validateSignedPaymentSignatures(web,signedJson).cryptographicSignaturesVerified,true);signed.free();unsigned.free();key.free();
});
