import {DirectKaspaClient} from '../protocol/kaspa-client.js';
let loading;
async function loadSdk(){
 if(!loading)loading=(async()=>{const url=globalThis.CELLCLOUD_KASPA_SDK_URL||'/kaspa-sdk/kaspa.js';const sdk=await import(url);await sdk.default();sdk.initConsolePanicHook();return sdk;})().catch(error=>{loading=null;throw error;});
 return loading;
}
// SDK 2.1.0 workflow-core persistent timers require a real Window. Do not run
// RpcClient in a DedicatedWorker (upstream overrides.rs unwraps window()).
// File/RS processing remains in its separate worker; RPC and <=32-input payment
// operations use the upstream-supported browser realm, without a backend API.
export class BrowserKaspaClient{
 constructor(){this.client=null;this.closed=false;this.busy=false;}
 async call(operation,{network='testnet-10',url='',args=[]}={}){
  if(this.closed)throw Error('RPC_CLIENT_CLOSED');if(this.busy)throw Error('KASPA_OPERATION_IN_PROGRESS');this.busy=true;
  try{
   const sdk=await loadSdk();if(this.closed)throw Error('RPC_CLIENT_CLOSED');
   if(this.client&&(this.client.network!==network||this.client.url!==url)){await this.client.close();this.client=null;}
   this.client||=new DirectKaspaClient({sdk,network,url});
   if(!['status','snapshot','prepare','validate','checkpoint','submit','acceptance','orbitPlan','verifyOrbit','directPlan','directValidate','directSubmit'].includes(operation))throw Error('INVALID_RPC_OPERATION');
   return await this.client[operation](...args);
  }finally{this.busy=false;if(this.closed)await this.client?.close();}
 }
 close(){this.closed=true;if(!this.busy)this.client?.close().catch(()=>{});}
}
