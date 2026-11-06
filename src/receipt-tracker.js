// Read-only tracking. The callback must query the EXISTING receipt; this module
// deliberately has no wallet, upload, preparation or transaction-submit API.
export function startReceiptTracker({check,canCheck=()=>true,onError=()=>{},intervalMs=5000,maxDelayMs=30000,schedule=setTimeout,cancel=clearTimeout}){
 let stopped=false,running=false,timer=null,failures=0;
 const queue=delay=>{if(!stopped)timer=schedule(tick,delay);};
 async function tick(){
  timer=null;
  if(stopped||running)return;
  if(!canCheck()){queue(intervalMs);return;}
  running=true;
  try{
   const state=await check(()=>!stopped);
   if(stopped)return;
   failures=0;
   if(state==='CONFIRMED'){stopped=true;return;}
  }catch(error){
   if(stopped)return;
   failures++;
   onError(error);
   if(['TRANSACTION_ID_CHANGED','WALLET_CHANGED'].includes(error.message)){stopped=true;return;}
  }finally{running=false;}
  queue(Math.min(maxDelayMs,intervalMs*2**Math.min(failures,4)));
 }
 queue(intervalMs);
 return {stop(){stopped=true;if(timer!==null)cancel(timer);},wake(){if(stopped||running)return;if(timer!==null)cancel(timer);timer=null;void tick();}};
}
