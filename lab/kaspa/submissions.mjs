import fs from 'node:fs/promises';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {samePaymentIntent} from '../lib/payment-intent.mjs';
const hex=value=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);
export const REQUIRED_CONFIRMATIONS=10,TRACKING_WINDOW_MS=15*60*1000;
export const RECEIPT_FRESH_MS=30000,MAX_CHECK_BACKOFF_MS=300000;
const states=new Set(['SUBMISSION_UNKNOWN','SUBMITTED','PENDING','ACCEPTED','CONFIRMED','REORGED','CHECK_UNAVAILABLE','RECHECK_REQUIRED','TRACKING_EXPIRED']);
function recordTransition(next,previous,at){
  const changed=!previous||next.state!==previous.state||next.checkError!==previous.checkError||next.acceptingBlockHash!==previous.acceptingBlockHash;
  if(!changed)return;
  next.historySequence=(previous?.historySequence||0)+1;
  next.history=[...(previous?.history||[]),{sequence:next.historySequence,at,state:next.state,confirmations:next.confirmations,paymentConfirmed:next.paymentConfirmed,...(next.checkError?{error:next.checkError}:{})}].slice(-64);
  next.historyTruncated=Math.max(0,next.historySequence-next.history.length);
}
function historicalConfirmation(receipt){
  return receipt.accepted===true&&receipt.confirmations>=REQUIRED_CONFIRMATIONS&&hex(receipt.acceptingBlockHash)&&Number.isFinite(receipt.checkedAt)?{at:receipt.checkedAt,confirmations:receipt.confirmations,acceptingBlockHash:receipt.acceptingBlockHash}:null;
}
export class TestnetSubmissions {
  constructor({file,review,rpc,enabled=false,now=()=>Date.now()}){Object.assign(this,{file,review,rpc,enabled,now});this.receipts=[];this.queue=Promise.resolve();this.sessionChecked=new Set();this.trackerGeneration=0;}
  async load(){try{this.receipts=JSON.parse(await fs.readFile(this.file,'utf8'));}catch(e){if(e.code!=='ENOENT')throw e;}
    if(!Array.isArray(this.receipts)||this.receipts.length>1000||new Set(this.receipts.map(r=>r.transactionId)).size!==this.receipts.length||this.receipts.some(r=>!hex(r.transactionId)||!hex(r.anchor)||r.networkId!=='testnet-10'||!Number.isFinite(r.createdAt)||!Array.isArray(r.inputs)||r.inputs.some(i=>typeof i!=='string')))throw Error('INVALID_TESTNET_RECEIPTS');
    let changed=false;const migrated=this.receipts.map(receipt=>{
      if(!states.has(receipt.state)||receipt.trackingVersion!==undefined&&receipt.trackingVersion!==2)throw Error('INVALID_TESTNET_RECEIPT_TRACKING');
      const next=structuredClone(receipt);
      if(next.trackingVersion!==2){
        next.trackingVersion=2;next.everAccepted=next.accepted===true;next.lastConfirmed=historicalConfirmation(next);next.checkFailures=0;next.nextCheckAt=this.now();next.history=[];next.historySequence=0;
        if(next.state==='TRACKING_EXPIRED'){next.state='RECHECK_REQUIRED';next.paymentConfirmed=false;delete next.checkError;}
        recordTransition(next,null,this.now());
      }
      if(next.lastConfirmed&&(!Number.isFinite(next.lastConfirmed.at)||!Number.isSafeInteger(next.lastConfirmed.confirmations)||next.lastConfirmed.confirmations<REQUIRED_CONFIRMATIONS||!hex(next.lastConfirmed.acceptingBlockHash)))throw Error('INVALID_RECEIPT_CONFIRMATION_HISTORY');
      if(!Array.isArray(next.history)||next.history.length>64||!Number.isSafeInteger(next.historySequence)||next.history.some((event,index)=>!states.has(event.state)||!Number.isFinite(event.at)||!Number.isSafeInteger(event.sequence)||event.sequence<=0||index>0&&event.sequence<=next.history[index-1].sequence)||next.history.length&&next.history.at(-1).sequence!==next.historySequence)throw Error('INVALID_RECEIPT_HISTORY');
      if(!Number.isSafeInteger(next.checkFailures)||next.checkFailures<0||!Number.isFinite(next.nextCheckAt))throw Error('INVALID_RECEIPT_RETRY_STATE');
      if(next.state==='CONFIRMED')next.nextCheckAt=this.now();
      next.nextCheckAt=Math.min(next.nextCheckAt,this.now()+MAX_CHECK_BACKOFF_MS);
      if(JSON.stringify(next)!==JSON.stringify(receipt))changed=true;return next;
    });
    if(changed)await this.save(migrated);this.receipts=migrated;this.sessionChecked.clear();
  }
  async save(receipts=this.receipts){await fs.mkdir(path.dirname(this.file),{recursive:true});const temp=this.file+'.'+randomUUID()+'.tmp';await fs.writeFile(temp,JSON.stringify(receipts,null,2),{mode:0o600});await fs.rename(temp,this.file);}
  async commitReceipt(index,receipt){const next=[...this.receipts];next[index]=receipt;await this.save(next);this.receipts=next;}
  serial(action){const next=this.queue.then(action);this.queue=next.catch(()=>{});return next;}
  view(receipt){const {inputs,...publicReceipt}=receipt;const verificationFresh=this.sessionChecked.has(receipt.transactionId)&&Number.isFinite(receipt.checkedAt)&&this.now()>=receipt.checkedAt&&this.now()-receipt.checkedAt<=RECEIPT_FRESH_MS;return {...structuredClone(publicReceipt),...(receipt.paymentConfirmed&&!verificationFresh?{paymentConfirmed:false,accepted:false,confirmations:0,acceptingBlockHash:null,state:'RECHECK_REQUIRED'}:{}),verificationFresh,requiredConfirmations:REQUIRED_CONFIRMATIONS,testnetOnly:true};}
  list(){return this.receipts.slice(-100).reverse().map(r=>this.view(r));}
  existingIntent(plan){return this.receipts.find(r=>samePaymentIntent(r,plan));}
  send(args){return this.serial(()=>this.sendOne(args));}
  async sendOne({draftId,transactionId,confirmTestnetBroadcast}){
    if(!this.enabled)throw Error('TESTNET_BROADCAST_DISABLED');
    if(confirmTestnetBroadcast!==true)throw Error('EXPLICIT_TESTNET_SEND_CONFIRMATION_REQUIRED');
    if(!hex(transactionId))throw Error('INVALID_TRANSACTION_ID');
    const existing=this.receipts.find(r=>r.transactionId===transactionId);if(existing)return this.view(existing);
    const signed=this.review.signedDraft(draftId);
    if(signed.transactionId!==transactionId)throw Error('REVIEWED_TRANSACTION_ID_MISMATCH');
    const {plan,signedJson}=signed,previous=this.existingIntent(plan);
    if(previous)throw Error('PAYMENT_ALREADY_TRACKED: '+previous.transactionId);
    if(this.receipts.length>=1000)throw Error('TESTNET_RECEIPT_LIMIT');
    const inputs=JSON.parse(plan.unsignedJson).inputs.map(i=>i.transactionId+':'+i.index);
    if(this.receipts.some(r=>r.inputs.some(input=>inputs.includes(input))))throw Error('INPUT_ALREADY_RESERVED_BY_TESTNET_SUBMISSION');
    await this.review.validate({draftId,signedJson});
    const anchor=await this.rpc.checkpoint();
    // Re-read expiry after RPC preflight. Never submit an expired approval.
    this.review.signedDraft(draftId);
    const receipt={transactionId,anchor,inputs,networkId:'testnet-10',address:plan.address,manifestId:plan.manifestId,tier:plan.tier,totalSompi:plan.totalSompi,treasurySompi:plan.treasurySompi,poolSompi:plan.poolSompi,feeSompi:plan.feeSompi,treasuryAddress:plan.treasuryAddress,poolAddress:plan.poolAddress,createdAt:this.now(),state:'SUBMISSION_UNKNOWN',accepted:false,paymentConfirmed:false,confirmations:0,checkedAt:null,trackingVersion:2,everAccepted:false,lastConfirmed:null,checkFailures:0,nextCheckAt:this.now(),history:[],historySequence:0};
    recordTransition(receipt,null,this.now());
    receipt.billing=structuredClone(plan.billing);
    this.receipts.push(receipt);
    // Durable reservation BEFORE the network write. A crash/timeout never triggers resend.
    try{await this.save();}catch(e){this.receipts.pop();throw e;}
    const updated=structuredClone(receipt);try{
      const result=await this.rpc.submit(signedJson);
      if(result.transactionId!==transactionId)throw Error('RPC_TRANSACTION_ID_MISMATCH');
      updated.state='SUBMITTED';
    }catch{updated.state='SUBMISSION_UNKNOWN';updated.checkError='RPC_SUBMISSION_UNCERTAIN';}
    recordTransition(updated,receipt,this.now());await this.commitReceipt(this.receipts.indexOf(receipt),updated);return this.view(updated);
  }
  status({transactionId,force=false}){return this.serial(()=>this.statusOne(transactionId,force===true));}
  async statusOne(transactionId,force=false){
    const receipt=this.receipts.find(r=>r.transactionId===transactionId);if(!receipt)throw Error('TESTNET_RECEIPT_NOT_FOUND');
    if(!force&&receipt.nextCheckAt>this.now())return this.view(receipt);
    const next=structuredClone(receipt);next.lastAttemptAt=this.now();this.sessionChecked.delete(transactionId);let verified=false;
    try{
      const proof=await this.rpc.acceptance(receipt.anchor,receipt.transactionId);
      if(typeof proof.accepted!=='boolean'||!Number.isSafeInteger(proof.confirmations)||proof.confirmations<0||!proof.accepted&&proof.confirmations!==0||proof.accepted&&!hex(proof.acceptingBlockHash))throw Error('INVALID_ACCEPTANCE_PROOF');
      next.accepted=proof.accepted;next.confirmations=proof.confirmations;next.acceptingBlockHash=proof.acceptingBlockHash||null;
      next.paymentConfirmed=proof.accepted&&proof.confirmations>=REQUIRED_CONFIRMATIONS;
      next.state=next.paymentConfirmed?'CONFIRMED':proof.accepted?'ACCEPTED':receipt.everAccepted?'REORGED':'PENDING';
      next.everAccepted=receipt.everAccepted||proof.accepted;delete next.checkError;next.checkedAt=this.now();next.checkFailures=0;
      if(next.paymentConfirmed)next.lastConfirmed=historicalConfirmation(next);
      next.nextCheckAt=this.now()+(next.paymentConfirmed?20000:5000);verified=true;
    }catch{next.paymentConfirmed=false;next.accepted=false;next.confirmations=0;next.acceptingBlockHash=null;next.state='CHECK_UNAVAILABLE';next.checkError='CONFIRMATION_CHECK_FAILED';next.checkFailures=Math.min(receipt.checkFailures+1,16);next.nextCheckAt=this.now()+Math.min(MAX_CHECK_BACKOFF_MS,5000*2**(next.checkFailures-1));}
    recordTransition(next,receipt,this.now());await this.commitReceipt(this.receipts.indexOf(receipt),next);if(verified)this.sessionChecked.add(transactionId);return this.view(next);
  }
  startTracking({intervalMs=1000}={}){
    if(this.trackerActive)return;if(!Number.isSafeInteger(intervalMs)||intervalMs<5)throw Error('INVALID_TRACKING_INTERVAL');
    this.trackerActive=true;const generation=++this.trackerGeneration;
    const tick=async()=>{if(!this.trackerActive||generation!==this.trackerGeneration)return;
      const due=this.receipts.filter(receipt=>receipt.nextCheckAt<=this.now()).sort((a,b)=>a.nextCheckAt-b.nextCheckAt)[0];
      if(due){this.tracking=this.status({transactionId:due.transactionId});try{await this.tracking;}catch{/* Disk/RPC recovery never triggers a payment. */}}
      if(this.trackerActive&&generation===this.trackerGeneration){this.trackerTimer=setTimeout(tick,intervalMs);this.trackerTimer.unref?.();}
    };this.trackerTimer=setTimeout(tick,0);this.trackerTimer.unref?.();
  }
  async stopTracking(){this.trackerActive=false;this.trackerGeneration++;clearTimeout(this.trackerTimer);await this.tracking?.catch(()=>{});}
}
