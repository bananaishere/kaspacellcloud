import {PeerClient} from './peer-client.js';
import {createUploadAccess} from './upload-access-client.js';
import {publicPeerRecord} from './public-testnet.js';
import {paymentContext} from '../protocol/network.js';
import {canonicalJson} from '../protocol/integrity.js';
import {verifyPlacementReceipts} from '../protocol/cell-placement.js';
import {verifyRecoveredReceipt} from './peer-recovery.js';

function canDistribute(peer,size){
 return peer.trusted&&peer.socket&&peer.network==='testnet-10'&&new URL(peer.url).protocol==='wss:'&&
  peer.hello.cellPlacementVersion===1&&peer.hello.paymentContext===paymentContext(peer.network)&&peer.hello.writesEnabled&&peer.hello.publicUploads?.enabled&&
  size<=peer.hello.publicUploads.maxFileBytes;
}

export function createDistributedDeploy({connectionRef,origin,primary,makePeer=options=>new PeerClient(options)}){
 const links=new Map();
 const access=createUploadAccess({connectionRef,origin,isCurrent:peer=>links.get(peer.hello.nodeId)===peer});
 async function connect(descriptor,size){
  const prior=links.get(descriptor.nodeId);
  if(prior?.url===descriptor.url&&canDistribute(prior,size))return prior;
  prior?.close();
  const peer=makePeer({url:descriptor.url,pin:descriptor.nodeId,network:'testnet-10',secureContext:true,timeoutMs:6000});
  try{
   await peer.connect();
   if(!canDistribute(peer,size)||peer.hello.nodeId!==descriptor.nodeId)throw Error('CELL_PLACEMENT_UNAVAILABLE');
   links.set(descriptor.nodeId,peer);
   return peer;
  }catch(error){peer.close();throw error;}
 }
 async function choose(candidates,size,{preferred=[]}={}){
  const first=primary();
  const result=first&&canDistribute(first,size)?[{url:first.url,nodeId:first.hello.nodeId}]:[];
  const hosts=new Set(result.map(peer=>new URL(peer.url).hostname));
  const pool=preferred.length?candidates.filter(candidate=>preferred.includes(candidate.nodeId)):candidates;
  for(const descriptor of pool.slice(0,16)){
   if(descriptor.cellPlacementVersion!==1||!publicPeerRecord({...descriptor,network:'testnet-10'})||hosts.has(new URL(descriptor.url).hostname)||
      descriptor.nodeId===first?.hello.nodeId||result.some(peer=>peer.nodeId===descriptor.nodeId))continue;
   try{
    const peer=await connect(descriptor,size);
    result.push({url:peer.url,nodeId:peer.hello.nodeId});hosts.add(new URL(peer.url).hostname);
   }catch{}
   if(result.length===3)break;
  }
  return result.length>1?result:null;
 }
 async function targets(record,write,{prompt=true}={}){
  if(!record.distributed)return [];
  const first=primary();
  if(!first||!canDistribute(first,record.sizeBytes)||first.hello.nodeId!==record.nodeId||first.url!==record.url)
   throw Error('UPLOAD_NODE_CONNECTION_REQUIRED');
  const result=[{nodeId:record.nodeId,request:write}];
  for(const descriptor of record.peers.slice(1)){
   const peer=await connect(descriptor,record.sizeBytes);
   const account=await connectionRef.current?.current();
   if(account?.address!==record.address||account.network!==record.network||primary()!==first)throw Error('WALLET_CHANGED');
   if(prompt)await access.ensure(peer);
   else if(!access.valid(peer,account))throw Error('PLACEMENT_RECONNECT_REQUIRED');
   result.push({
    nodeId:descriptor.nodeId,
    request:(method,args,bytes)=>prompt?access.request(peer,method,args,bytes):peer.request(method,args,bytes)
   });
  }
  return result;
 }
 function close(){
  for(const peer of links.values())peer.close();
  links.clear();
 }
 return {choose,targets,close};
}

export async function placementEvidence(targets,record){
 if(!targets.length)return {};
 const placementReceipts=await Promise.all(targets.map(peer=>peer.request('placementReceipt',{id:record.id})));
 verifyPlacementReceipts(placementReceipts,{
  networkId:record.network,manifestId:record.id,nodes:record.peers.map(peer=>peer.nodeId),acceptedAt:Date.now()
 });
 return {placementReceipts};
}

export function checkPlacementResult(response,record){
 if(record.distributed&&canonicalJson(response.placement||null)!==canonicalJson(record.peers.map(peer=>peer.nodeId)))
  throw Error('CELL_PLACEMENT_CHANGED');
 return response;
}

export async function recoverPlacementPayment(targets,record,restored,wallet){
 if(!targets.length||restored.state!=='STAGED')return restored;
 let prior;
 for(const target of targets.slice(1)){
  const candidate=await target.request('resume',{manifestId:record.id}).catch(error=>{
   if(error.message==='PUBLICATION_NOT_FOUND')return null;
   throw error;
  });
  if(!candidate||candidate.state==='STAGED')continue;
  verifyRecoveredReceipt(candidate,record,wallet);
  if(candidate.state!=='SIGNED'||candidate.submissionIntentAt||prior&&prior.transactionId!==candidate.transactionId)throw Error('TRANSACTION_ID_CHANGED');
  prior=candidate;
 }
 if(!prior)return restored;
 const evidence=await placementEvidence(targets,record);
 for(const target of [...targets].reverse()){
  const result=await target.request('authorize',{id:record.id,plan:prior.plan,expected:prior.expected,signedJson:prior.signedJson,...evidence});
  if(result.transactionId!==prior.transactionId)throw Error('TRANSACTION_ID_CHANGED');
 }
 return targets[0].request('resume',{manifestId:record.id});
}
