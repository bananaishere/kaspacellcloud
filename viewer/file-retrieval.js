import {PeerClient} from '../src/peer-client.js';
import {retrieveFile} from '../src/peer-transfer.js';
import {validateManifest} from '../protocol/manifest.js';
import {bundleKey} from './cache.js';
import {chooseResolvedHead} from './heads.js';

export async function readPublicFiles(config,{worker,makePeer=options=>new PeerClient({...options,relayReadOnly:true}),targetFactory,progress=()=>{},minimum}={}){
 const peers=[],targets=[],resolutions=[];let publication,lastError,selected,reachable=0;
 try{
  await Promise.allSettled(config.peers.map(async descriptor=>{
   const peer=makePeer({url:descriptor.url,pin:descriptor.nodeId,network:config.network,secureContext:new URL(descriptor.url).protocol==='wss:',timeoutMs:10000});
   try{await peer.connect();reachable++;if(config.application)resolutions.push(await peer.request('resolve',{rootManifestId:config.application.rootManifestId}));else{const result=await peer.request('manifest',{manifestId:config.id});validateManifest(result.manifest,config.id);if(result.manifest.mode==='vault')throw Error('PRIVATE_CONTENT_NOT_ALLOWED_IN_PUBLIC_VIEWER');publication||=result;}peers.push(peer);}catch(error){lastError=error;peer.close();}
  }));
  if(config.application){
   if(!reachable)throw Error('NO_PEERS_AVAILABLE');
   selected=chooseResolvedHead(resolutions,config.application,{minimum});publication=selected.result.publication;
  }
  if(!publication)throw lastError||Error('NO_PEERS_AVAILABLE');
  const id=selected?.head.manifestId||config.id;validateManifest(publication.manifest,id);
  if(publication.manifest.mode==='vault')throw Error('PRIVATE_CONTENT_NOT_ALLOWED_IN_PUBLIC_VIEWER');
  const files=[];
  for(const [index,entry] of publication.manifest.files.entries()){
   const target=await targetFactory(entry.length);targets.push(target);
   await retrieveFile({peers,worker,id,fileIndex:index,write:target.write,progress:value=>progress({...value,name:entry.name})});files.push({index,blob:await target.finish()});
  }
  return {record:{version:1,key:bundleKey(config.network,id),id,network:config.network,manifest:publication.manifest,files,...(selected?{application:{records:selected.result.records}}:{})},head:selected?.head,dispose:async()=>{for(const target of targets)await target.dispose();}};
 }catch(error){for(const target of targets)await target.abort().catch(()=>{});throw error;}
 finally{for(const peer of peers)peer.close();}
}
