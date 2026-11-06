import {PeerClient,WorkerClient} from './peer-client.js';
import {isDigest} from '../protocol/integrity.js';
import {verifyResolvedHead} from '../viewer/heads.js';
import {retrieveFile} from './peer-transfer.js';

export function probeDescriptor(url,nodeId){
 const parsed=new URL(url);
 if(parsed.protocol!=='ws:'||!['127.0.0.1','localhost','[::1]'].includes(parsed.hostname)||!parsed.port||parsed.pathname!=='/peer'||parsed.username||parsed.password||parsed.search||parsed.hash||!isDigest(nodeId))throw Error('PROBE_REQUIRES_PINNED_LOOPBACK');
 return {url:parsed.href,nodeId};
}
// A deliberately separate read-only diagnostic. It does not change the main
// app's HTTPS/WSS policy. The browser remains responsible for LNA permission.
export async function probeLocalPeer({url,nodeId,application,network='testnet-10',approved=false,progress=()=>{},makePeer=options=>new PeerClient(options),makeWorker=()=>new WorkerClient('/peer-worker.js')}){
 if(!approved)throw Error('PROBE_USER_CLICK_REQUIRED');
 if(network!=='testnet-10')throw Error('PROBE_TESTNET_ONLY');
 const descriptor=probeDescriptor(url,nodeId);
 if(!isDigest(application?.rootManifestId)||!isDigest(application?.author))throw Error('PROBE_APPLICATION_REQUIRED');
 const peer=makePeer({url:descriptor.url,pin:descriptor.nodeId,network,secureContext:false,timeoutMs:20000});let worker;
 const reader={request:(operation,args)=>{if(!['resolve','manifest','get'].includes(operation))throw Error('PROBE_READ_ONLY');return peer.request(operation,args);}};
 try{
  progress({phase:'connect'});await peer.connect();
  progress({phase:'resolve'});const resolved=await reader.request('resolve',{rootManifestId:application.rootManifestId}),head=verifyResolvedHead(resolved,application);
  const entries=resolved.publication.manifest.files;if(entries.reduce((n,f)=>n+f.length,0)>32*1024**2)throw Error('PROBE_SMALL_TEST_FILE_REQUIRED');
  worker=makeWorker();const files=[];
  for(let fileIndex=0;fileIndex<entries.length;fileIndex++)files.push(await retrieveFile({peers:[reader],worker,id:head.manifestId,fileIndex,write:()=>{},progress:value=>progress({...value,phase:'retrieve',file:entries[fileIndex].name})}));
  return {verified:true,network,nodeId:descriptor.nodeId,revision:head.revision,operation:head.operation,manifestId:head.manifestId,rootManifestId:head.rootManifestId,files,walletRequests:0,paymentSubmissions:0,currentL1ConfirmationChecked:false};
 }finally{worker?.close();peer.close();}
}
