import fs from 'node:fs/promises';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
const hex=value=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);
export const REQUIRED_CONFIRMATIONS=10,TRACKING_WINDOW_MS=15*60*1000;
export class TestnetSubmissions {
  constructor({file,review,rpc,enabled=false,now=()=>Date.now()}){Object.assign(this,{file,review,rpc,enabled,now});this.receipts=[];this.queue=Promise.resolve();}
  async load(){try{this.receipts=JSON.parse(await fs.readFile(this.file,'utf8'));}catch(e){if(e.code!=='ENOENT')throw e;}
    if(!Array.isArray(this.receipts)||this.receipts.length>1000||new Set(this.receipts.map(r=>r.transactionId)).size!==this.receipts.length||this.receipts.some(r=>!hex(r.transactionId)||!hex(r.anchor)||r.networkId!=='testnet-10'||!Number.isFinite(r.createdAt)||!Array.isArray(r.inputs)||r.inputs.some(i=>typeof i!=='string')))throw Error('INVALID_TESTNET_RECEIPTS');
  }
  async save(){await fs.mkdir(path.dirname(this.file),{recursive:true});const temp=this.file+'.'+randomUUID()+'.tmp';await fs.writeFile(temp,JSON.stringify(this.receipts,null,2),{mode:0o600});await fs.rename(temp,this.file);}
  serial(action){const next=this.queue.then(action);this.queue=next.catch(()=>{});return next;}
  view(receipt){const {inputs,...publicReceipt}=receipt;const stale=receipt.paymentConfirmed&&(!receipt.checkedAt||this.now()-receipt.checkedAt>30000);return {...publicReceipt,...(stale?{paymentConfirmed:false,state:'RECHECK_REQUIRED'}:{}),requiredConfirmations:REQUIRED_CONFIRMATIONS,testnetOnly:true};}
  list(){return this.receipts.slice(-100).reverse().map(r=>this.view(r));}
  existingIntent(plan){return this.receipts.find(r=>r.address===plan.address&&r.manifestId===plan.manifestId);}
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
    const receipt={transactionId,anchor,inputs,networkId:'testnet-10',address:plan.address,manifestId:plan.manifestId,tier:plan.tier,totalSompi:plan.totalSompi,treasurySompi:plan.treasurySompi,poolSompi:plan.poolSompi,feeSompi:plan.feeSompi,treasuryAddress:plan.treasuryAddress,poolAddress:plan.poolAddress,createdAt:this.now(),state:'SUBMISSION_UNKNOWN',accepted:false,paymentConfirmed:false,confirmations:0,checkedAt:null};
    receipt.billing=structuredClone(plan.billing);
    this.receipts.push(receipt);
    // Durable reservation BEFORE the network write. A crash/timeout never triggers resend.
    try{await this.save();}catch(e){this.receipts.pop();throw e;}
    try{
      const result=await this.rpc.submit(signedJson);
      if(result.transactionId!==transactionId)throw Error('RPC_TRANSACTION_ID_MISMATCH');
      receipt.state='SUBMITTED';
    }catch{receipt.state='SUBMISSION_UNKNOWN';receipt.checkError='RPC_SUBMISSION_UNCERTAIN';}
    await this.save();return this.view(receipt);
  }
  status({transactionId}){return this.serial(()=>this.statusOne(transactionId));}
  async statusOne(transactionId){
    const receipt=this.receipts.find(r=>r.transactionId===transactionId);if(!receipt)throw Error('TESTNET_RECEIPT_NOT_FOUND');
    if(this.now()-receipt.createdAt>TRACKING_WINDOW_MS){receipt.state='TRACKING_EXPIRED';receipt.paymentConfirmed=false;receipt.checkError='AUTOMATIC_TRACKING_WINDOW_EXPIRED';await this.save();return this.view(receipt);}
    try{
      const proof=await this.rpc.acceptance(receipt.anchor,receipt.transactionId);
      if(typeof proof.accepted!=='boolean'||!Number.isSafeInteger(proof.confirmations)||proof.confirmations<0||!proof.accepted&&proof.confirmations!==0||proof.accepted&&!hex(proof.acceptingBlockHash))throw Error('INVALID_ACCEPTANCE_PROOF');
      const wasAccepted=receipt.accepted;receipt.accepted=proof.accepted;receipt.confirmations=proof.confirmations;receipt.acceptingBlockHash=proof.acceptingBlockHash||null;
      receipt.paymentConfirmed=proof.accepted&&proof.confirmations>=REQUIRED_CONFIRMATIONS;
      receipt.state=receipt.paymentConfirmed?'CONFIRMED':proof.accepted?'ACCEPTED':wasAccepted?'REORGED':'PENDING';
      delete receipt.checkError;receipt.checkedAt=this.now();
    }catch{receipt.paymentConfirmed=false;receipt.state='CHECK_UNAVAILABLE';receipt.checkError='CONFIRMATION_CHECK_FAILED';}
    await this.save();return this.view(receipt);
  }
}
