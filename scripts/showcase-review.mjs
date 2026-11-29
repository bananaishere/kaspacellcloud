import fs from 'node:fs/promises';
import {lookup} from 'node:dns/promises';
import WebSocket from 'ws';
import {PeerClient} from '../src/peer-client.js';
import {isPublicAddress} from './mail-operator-registry.mjs';
import {parseFileViewerLink} from '../viewer/file-policy.js';
import {parseViewerLink,verifyViewerOrigin} from '../viewer/policy.js';
import {chooseResolvedHead} from '../viewer/heads.js';
import {verifyShowcaseConsent} from '../protocol/showcase-consent.js';
import {hash,isDigest} from '../protocol/integrity.js';
import {K} from '../protocol/codec.js';
import {publicPeerUrl} from '../src/public-testnet.js';

const origin='https://kaspacell.cloud';

export function parseShowcaseSubmission(issue){
 if(!/^\[Vitrine\] /.test(issue.title)||typeof issue.body!=='string'||issue.body.length>12000)throw Error('INVALID_SUBMISSION');
 const blocks=[...issue.body.matchAll(/^\x60\x60\x60json[ \t]*\r?\n([\s\S]*?)^\x60\x60\x60[ \t]*$/gm)];
 if(blocks.length!==1)throw Error('INVALID_SUBMISSION');
 const entry=JSON.parse(blocks[0][1]),url=new URL(entry.url);
 if(!['files','app'].includes(entry.kind)||!isDigest(entry.rootManifestId)||!isDigest(entry.manifestId)||
   url.protocol!=='https:'||url.port||url.username||url.password||url.search||entry.url.length>6500)throw Error('INVALID_PUBLIC_LINK');
 const files=entry.kind==='files';
 if(files?(url.origin!==origin||url.pathname!=='/files.html'):
   (url.hostname!=='tn10-a-'+entry.rootManifestId.slice(0,32)+'.kaspacell.cloud'||url.pathname!=='/_viewer/'))throw Error('INVALID_PUBLIC_LINK');
 const config=files?parseFileViewerLink(url):parseViewerLink(url);
 if(!files)verifyViewerOrigin(url.hostname,config.network,entry.rootManifestId,true);
 if(config.network!=='testnet-10'||entry.network!==config.network||config.path!=='/'||
   config.application?.rootManifestId!==entry.rootManifestId)throw Error('INVALID_PUBLIC_LINK');
 return {entry,url,config};
}

async function connectPublicPeer(descriptor,network,from){
 const endpoint=new URL(publicPeerUrl(descriptor.url));
 const addresses=await lookup(endpoint.hostname,{all:true});
 if(!addresses.length||addresses.some(address=>!isPublicAddress(address)))throw Error('NON_PUBLIC_NODE');
 const {address,family}=addresses[0];
 // Pin the checked public address for this connection while retaining TLS hostname validation.
 const peer=new PeerClient({url:endpoint.href,pin:descriptor.nodeId,network,secureContext:true,timeoutMs:6000,
  socketFactory:url=>{
   const socket=new WebSocket(url,{origin:from,family,handshakeTimeout:6000,followRedirects:false,maxPayload:18*1024**2,
    lookup:(_host,options,callback)=>options.all?callback(null,[{address,family}]):callback(null,address,family)});
   socket.on('error',()=>{});
   return socket;
  }});
 await peer.connect();
 return peer;
}

export async function reviewShowcase(issue,{connect=connectPublicPeer,fetcher=fetch,curated=[]}={}){
 const {entry,url,config}=parseShowcaseSubmission(issue);
 if(curated.some(item=>item.rootManifestId===entry.rootManifestId))return {status:'listed',issue:issue.number};
 verifyShowcaseConsent(entry,config.application.author,Date.parse(issue.created_at));
 const page=await fetcher(url.origin+url.pathname,{method:'HEAD',redirect:'manual',signal:AbortSignal.timeout(6000)});
 if(!page.ok||!page.headers.get('Content-Type')?.startsWith('text/html'))throw Error('VIEWER_UNAVAILABLE');
 const attempts=await Promise.allSettled(config.peers.map(peer=>connect(peer,config.network,url.origin)));
 const peers=attempts.flatMap(result=>result.status==='fulfilled'?[result.value]:[]);
 if(!peers.length)throw Error('PUBLIC_NODE_UNAVAILABLE');
 try {
  const results=await Promise.allSettled(peers.map(peer=>peer.request('resolve',{rootManifestId:entry.rootManifestId})));
  const {head,result}=chooseResolvedHead(results.flatMap(value=>value.status==='fulfilled'?[value.value]:[]),config.application);
  if(!result.records.some(record=>record.body.manifestId===entry.manifestId)||result.publication.manifest.mode==='vault')throw Error('PUBLIC_DEPLOYMENT_REQUIRED');
  const files=result.publication.manifest.files;
  // Read and check a full stripe so an online node with only an index cannot list missing content.
  const sample=files.findIndex(file=>file.stripes.length>0);
  if(sample>=0){
   const {digests}=files[sample].stripes[0];
   let available=0;
   for(let shard=0;shard<digests.length&&available<K;shard++){
    for(const peer of peers){
     try{if(hash(await peer.request('get',{id:head.manifestId,file:sample,stripe:0,shard}))===digests[shard]){available++;break;}}catch{}
    }
   }
   if(available<K)throw Error('PUBLIC_CONTENT_UNAVAILABLE');
  }
  const isFile=entry.kind==='files';
  return {status:'accepted',issue:issue.number,entry:{
   name:head.name,kind:entry.kind,url:url.href,network:'testnet-10',author:issue.user.login,
   rootManifestId:entry.rootManifestId,manifestId:head.manifestId,
   pt:isFile?'Ficheiro publicado na Kaspa Testnet-10.':'App publicada na Kaspa Testnet-10.',
   en:isFile?'File published on Kaspa Testnet-10.':'App published on Kaspa Testnet-10.',
   tags:[isFile?'Ficheiros':'App','Testnet-10'],tagsEn:[isFile?'Files':'App','Testnet-10'],
  },requestHash:hash(issue.title+'\n'+issue.body)};
 }finally{for(const peer of peers)peer.close();}
}

if(import.meta.main){
 const event=JSON.parse(await fs.readFile(process.env.GITHUB_EVENT_PATH,'utf8'));
 const issue=event.issue;
 let result;
 if(event.action==='closed'){
  result={status:'withdrawn',issue:issue.number};
 }else{
  try{
   const curated=JSON.parse(await fs.readFile(new URL('../public/showcase.json',import.meta.url),'utf8'));
   result=await reviewShowcase(issue,{curated});
  }catch(error){result={status:'rejected',issue:issue.number,error:error.message};}
 }
 await fs.writeFile(process.argv[2],JSON.stringify(result));
 console.log('Showcase review:',result.status);
}
