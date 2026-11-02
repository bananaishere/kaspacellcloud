import {TestnetSubmissions} from '../../lab/kaspa/submissions.mjs';
const [file,mode]=process.argv.slice(2);
let reads=0;
const forbidden=()=>{process.send?.({forbidden:true});throw Error('PAYMENTS_FORBIDDEN_IN_RECOVERY_TEST');};
const book=new TestnetSubmissions({file,enabled:false,review:{signedDraft:forbidden,validate:forbidden},rpc:{checkpoint:forbidden,submit:forbidden,async acceptance(){reads++;if(mode==='offline')throw Error('SIMULATED_NETWORK_FAILURE');return {accepted:true,confirmations:200,acceptingBlockHash:'04'.repeat(32)};}}});
await book.load();
book.startTracking({intervalMs:5});
process.on('message',async message=>{
  if(message==='snapshot')process.send({receipts:book.list(),reads});
  if(message==='retry'){await book.status({transactionId:book.list()[0].transactionId,force:true});process.send({receipts:book.list(),reads});}
  if(message==='stop'){await book.stopTracking();process.exit(0);}
});
process.send({ready:true});
