import {sdk} from './payment.mjs';
import {deadline} from './rpc.mjs';
const hex=value=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);
// A separate, explicitly gated adapter. The read-only adapter never submits.
export class TestnetBroadcastRpc {
  constructor({readOnly,enabled=false}){this.readOnly=readOnly;this.enabled=enabled;}
  async client(){await this.readOnly.status();return this.readOnly.connect();}
  async checkpoint(){
    const rpc=await this.client(),{sink}=await deadline(rpc.getSink());
    if(!hex(sink))throw Error('INVALID_TESTNET_CHECKPOINT');
    // Check that this RPC supports accepted-transaction tracking before sending.
    await deadline(rpc.getVirtualChainFromBlock({startHash:sink,includeAcceptedTransactionIds:true,minConfirmationCount:0}));
    return sink;
  }
  async submit(signedJson){
    if(!this.enabled)throw Error('TESTNET_BROADCAST_DISABLED');
    const rpc=await this.client(),transaction=sdk.Transaction.deserializeFromSafeJSON(signedJson);
    let pending;
    try{pending=rpc.submitTransaction({transaction,allowOrphan:false});}catch(e){transaction.free();throw e;}
    // On timeout the native request may still be pending. Free only after it settles.
    return deadline(Promise.resolve(pending).finally(()=>transaction.free()));
  }
  async acceptance(anchor,transactionId){
    if(!hex(anchor)||!hex(transactionId))throw Error('INVALID_TRACKING_ID');
    const rpc=await this.client(),response=await deadline(rpc.getVirtualChainFromBlock({startHash:anchor,includeAcceptedTransactionIds:true,minConfirmationCount:0}));
    const {addedChainBlockHashes:added,removedChainBlockHashes:removed,acceptedTransactionIds:groups}=response;
    if(!Array.isArray(added)||!Array.isArray(removed)||!Array.isArray(groups)||added.length>20000||removed.length>20000||groups.length>20000||added.some(h=>!hex(h))||removed.some(h=>!hex(h))||new Set(added).size!==added.length)throw Error('INVALID_CHAIN_RESPONSE');
    for(const group of groups){
      if(!hex(group.acceptingBlockHash)||!Array.isArray(group.acceptedTransactionIds)||group.acceptedTransactionIds.length>100000||group.acceptedTransactionIds.some(id=>!hex(id)))throw Error('INVALID_ACCEPTANCE_RESPONSE');
      if(group.acceptedTransactionIds.includes(transactionId)){
        const index=added.indexOf(group.acceptingBlockHash);
        if(index<0||removed.includes(group.acceptingBlockHash))throw Error('ACCEPTING_BLOCK_NOT_ON_CHAIN');
        return {accepted:true,acceptingBlockHash:group.acceptingBlockHash,confirmations:added.length-1-index};
      }
    }
    return {accepted:false,confirmations:0};
  }
}
