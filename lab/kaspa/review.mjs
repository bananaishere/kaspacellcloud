import {randomUUID} from 'node:crypto';
import {prepareTestnetPayment,validateSignedPaymentSignatures,requiredFeeForReview,sdk as k} from './payment.mjs';
import {publicationBilling} from '../lib/billing-policy.mjs';
export class TestnetReview {
  constructor({rpc,storage,treasuryAddress='',poolAddress='',now=()=>Date.now(),updatePolicy=null}){this.rpc=rpc;this.storage=storage;this.treasuryAddress=treasuryAddress;this.poolAddress=poolAddress;this.now=now;this.updatePolicy=updatePolicy;this.drafts=new Map();this.signedDrafts=new Map();
    for(const value of [treasuryAddress,poolAddress])if(value&&(!k.Address.validate(value)||new k.Address(value).prefix!=='kaspatest'||new k.Address(value).version!=='PubKey'))throw Error('TESTNET_DESTINATION_REQUIRED');
    if(treasuryAddress&&treasuryAddress===poolAddress)throw Error('DISTINCT_TESTNET_DESTINATIONS_REQUIRED');
  }
  config(){return {networkId:'testnet-10',rpcConfigured:Boolean(this.rpc.url),destinationsConfigured:Boolean(this.treasuryAddress&&this.poolAddress),treasuryAddress:this.treasuryAddress,poolAddress:this.poolAddress,billingPolicy:'MANIFEST_SIZE',updatePaymentsEnabled:Boolean(this.updatePolicy),broadcastEnabled:false,paymentsEnabled:false};}
  async billing(address,manifestId,tier,intent){const manifest=await this.storage.manifest(manifestId);if(tier==='UPDATE'||intent){if(!this.updatePolicy||tier!=='UPDATE'||!intent)throw Error('UPDATE_PAYMENT_DISABLED_UNTIL_OWNERSHIP_IS_IMPLEMENTED');return this.updatePolicy({address,manifest,manifestId,intent});}return publicationBilling(manifest,tier);}
  async prepare({address,manifestId,tier,updateIntent}){
    if(!this.config().destinationsConfigured)throw Error('TESTNET_DESTINATIONS_NOT_CONFIGURED');
    for(const [id,draft] of this.drafts)if(draft.expiresAt<=this.now()){this.drafts.delete(id);this.signedDrafts.delete(id);}
    if(this.drafts.size>=100)throw Error('DRAFT_LIMIT');
    const billing=await this.billing(address,manifestId,tier,updateIntent);
    const existing=this.existingPayment?.({address,manifestId,billing});if(existing)throw Error('PAYMENT_ALREADY_TRACKED: '+existing.transactionId);
    const snapshot=await this.rpc.snapshot(address);
    const plan={...prepareTestnetPayment({...snapshot,address,networkId:'testnet-10',treasuryAddress:this.treasuryAddress,poolAddress:this.poolAddress,manifestId,tier,sizeBytes:billing.sizeBytes,update:billing.operation==='UPDATE'?billing:undefined}),billing:{...billing,manifestId},mode:'RPC_TESTNET_DRAFT',chainVerified:true,expiresAt:this.now()+120000,draftId:randomUUID(),snapshotCheckedAt:snapshot.checkedAt};
    this.drafts.set(plan.draftId,structuredClone(plan));return plan;
  }
  async validate({draftId,signedJson}){
    const plan=this.drafts.get(draftId);if(!plan||plan.expiresAt<=this.now())throw Error('DRAFT_EXPIRED_OR_UNKNOWN');
    const billing=await this.billing(plan.address,plan.manifestId,plan.tier,plan.billing.operation==='UPDATE'?plan.billing:undefined);
    const {manifestId,...savedBilling}=plan.billing;
    if(JSON.stringify(billing)!==JSON.stringify(savedBilling))throw Error('BILLING_MANIFEST_CHANGED');
    const shape=validateSignedPaymentSignatures(plan,signedJson),snapshot=await this.rpc.snapshot(plan.address),unsigned=JSON.parse(plan.unsignedJson);
    for(const input of unsigned.inputs){const live=snapshot.utxos.find(u=>u.outpoint.transactionId===input.transactionId&&u.outpoint.index===input.index);if(!live||live.amount!==input.utxo.amount||'0000'+live.scriptPublicKey.script!==input.utxo.scriptPublicKey)throw Error('FUNDING_UTXO_CHANGED');}
    if(BigInt(plan.feeSompi)<requiredFeeForReview(plan.unsignedJson,snapshot.feeRate))throw Error('FEE_RATE_CHANGED_PREPARE_AGAIN');
    if(plan.expiresAt<=this.now())throw Error('DRAFT_EXPIRED_OR_UNKNOWN');
    const transaction=k.Transaction.deserializeFromSafeJSON(signedJson);let transactionId;
    try{transaction.finalize();transactionId=transaction.id;}finally{transaction.free();}
    this.signedDrafts.set(draftId,{plan,signedJson,transactionId});
    return {...shape,transactionId,utxosRechecked:true,networkId:'testnet-10',broadcastEnabled:false,paymentConfirmed:false};
  }
  signedDraft(draftId){const signed=this.signedDrafts.get(draftId);if(!signed||signed.plan.expiresAt<=this.now())throw Error('SIGNED_REVIEW_EXPIRED_OR_UNKNOWN');return structuredClone(signed);}
}
