import {PeerClient} from './peer-client.js';
import {replicaPeers} from '../protocol/replicas.js';
import {isDigest} from '../protocol/integrity.js';
import {browserPeerPolicy} from './local-preview-policy.js';

export function sessionNodeProfile(input,{config,origin,approved=false}){
 if(input?.version!==1||input.networkId!=='testnet-10'||!isDigest(input.nodeId))throw Error('TESTNET_PROFILE_REQUIRED');
 browserPeerPolicy({config,origin,url:input.url,network:input.networkId,pin:input.nodeId,approved});
 return {version:1,networkId:'testnet-10',nodeId:input.nodeId,url:new URL(input.url).href,name:String(input.name||'Node '+input.nodeId.slice(0,8)).slice(0,60)};
}

// Neighbours come from a nonce-bound, signed hello. Every discovered neighbour
// must still answer its OWN pinned handshake before it can count as online.
export async function probeNode(profile,{makePeer=options=>new PeerClient(options),secureContext=true,signal,now=Date.now}={}){
 if(signal?.aborted)throw Error('NODE_CHECK_CANCELLED');
 const peer=makePeer({url:profile.url,pin:profile.nodeId,network:'testnet-10',secureContext,timeoutMs:8000}),abort=()=>peer.close('NODE_CHECK_CANCELLED');
 signal?.addEventListener('abort',abort,{once:true});
 try{
  const hello=await peer.connect();
  if(!peer.trusted||hello.nodeId!==profile.nodeId||hello.networkId!=='testnet-10')throw Error('NODE_IDENTITY_NOT_VERIFIED');
  if(!Number.isSafeInteger(hello.quotaBytes)||!Number.isSafeInteger(hello.usedBytes)||hello.usedBytes<0||hello.quotaBytes<hello.usedBytes)throw Error('INVALID_NODE_CAPACITY');
  const neighbours=replicaPeers(hello.replicas||[],profile.nodeId);
  let sync={available:false};
  try{const report=await peer.request('replicaStatus');if(report?.networkId!=='testnet-10'||!Array.isArray(report.peers)||report.peers.length>3)throw Error('INVALID_REPLICA_STATUS');sync={available:true,configured:report.peers.length,online:report.peers.filter(p=>p.online===true).length,pending:report.peers.filter(p=>p.pending===true).length};}catch{}
  if(signal?.aborted)throw Error('NODE_CHECK_CANCELLED');
  if(!peer.socket||peer.socket.readyState!==1)throw Error('PEER_DISCONNECTED');
  return {nodeId:profile.nodeId,url:profile.url,online:true,checkedAt:now(),startedAt:Number.isSafeInteger(hello.startedAt)?hello.startedAt:null,paymentContext:typeof hello.paymentContext==='string'?hello.paymentContext:null,identityVerified:true,writesEnabled:hello.writesEnabled===true,publicUploads:hello.publicUploads?.enabled===true,cellPlacementVersion:hello.cellPlacementVersion===1?1:0,quotaBytes:hello.quotaBytes,freeBytes:hello.quotaBytes-hello.usedBytes,sync,neighbours};
 }finally{signal?.removeEventListener('abort',abort);peer.close();}
}

export async function scanNodeTopology(seeds,{normalize,probe=probeNode,signal,now=Date.now,limit=16,onReport=()=>{}}){
 const profiles=[],reports={},byId=new Map(),byUrl=new Map(),conflicts=[];
 let skipped=0,index=0;
 function add(input,source){
  if(signal?.aborted)return;
  let profile;try{profile=normalize(input);}catch{skipped++;return;}
  const prior=byId.get(profile.nodeId),owner=byUrl.get(profile.url);
  if(prior||owner){if(prior?.url!==profile.url||owner?.nodeId!==profile.nodeId)conflicts.push({nodeId:profile.nodeId,url:profile.url});return;}
  if(profiles.length>=limit){skipped++;return;}
  const item={...profile,...(source?{discoveredFrom:source}:{})};byId.set(item.nodeId,item);byUrl.set(item.url,item);profiles.push(item);
 }
 for(const seed of seeds){const {discoveredFrom,...fields}=seed;add(fields,discoveredFrom);}
 const work=async()=>{
  while(index<profiles.length&&!signal?.aborted){
   const profile=profiles[index++];let report;
   try{
    const {discoveredFrom,...fields}=profile;
    report=await probe(fields,{signal});
    if(!report?.online||!report.identityVerified||report.nodeId!==profile.nodeId)throw Error('NODE_IDENTITY_NOT_VERIFIED');
    if(signal?.aborted)return;
    for(const descriptor of report.neighbours||[])add({version:1,networkId:'testnet-10',name:'Node '+descriptor.nodeId.slice(0,8),url:descriptor.url,nodeId:descriptor.nodeId},profile.nodeId);
   }catch(error){if(signal?.aborted)return;report={nodeId:profile.nodeId,url:profile.url,online:false,checkedAt:now(),error:error.message||String(error)};}
   reports[profile.nodeId]=report;onReport(profile,report);
  }
 };
 await Promise.all([work(),work()]);
 return {profiles,reports,conflicts,skipped};
}
