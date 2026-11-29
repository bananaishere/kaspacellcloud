import {viewerLink,parseViewerLink,validatePeers} from './policy.js';
import {isDigest} from '../protocol/integrity.js';
import {publicPeerUrl} from '../src/public-testnet.js';
import {compactFileHash,expandCompactFileHash} from './compact-file-link.js';

const local=hostname=>['localhost','127.0.0.1','[::1]'].includes(hostname)||hostname.endsWith('.localhost');
export function fileViewerLink({appOrigin,network,id,application,name='',peers,language='en'}){
 const origin=new URL(appOrigin);if(origin.origin!==appOrigin||origin.protocol!=='https:'&&!local(origin.hostname)||network!=='testnet-10')throw Error('PUBLIC_FILE_VIEWER_TESTNET_ONLY');
 if(application){id=application.rootManifestId;if(!isDigest(application.author))throw Error('INVALID_HEAD_LINK');}
 if(!isDigest(id))throw Error('INVALID_MANIFEST');
 const selected=validatePeers(peers,{secureContext:origin.protocol==='https:'});if(!local(origin.hostname))for(const peer of selected)publicPeerUrl(peer.url);
 const url=new URL('/files.html',origin);url.hash=compactFileHash({id,application,name,peers:selected,language});return url.href;
}
export function parseFileViewerLink(location){
 const url=new URL(location.href);if(url.pathname!=='/files.html')throw Error('INVALID_FILE_VIEWER_PATH');
 if(/^#[^&=~]*~c\d+\./.test(url.hash))url.hash=expandCompactFileHash(url.hash);
 const value=parseViewerLink(url);if(value.network!=='testnet-10'||value.path!=='/')throw Error('PUBLIC_FILE_VIEWER_TESTNET_ONLY');
 if(url.protocol!=='https:'&&!local(url.hostname))throw Error('PUBLIC_FILE_VIEWER_REQUIRES_HTTPS');
 if(!local(url.hostname))for(const peer of value.peers)publicPeerUrl(peer.url);
 return value;
}
export function publicationLink(args){
 if(args.kind==='vault')throw Error('PRIVATE_CONTENT_NOT_ALLOWED_IN_PUBLIC_VIEWER');
 if(args.kind==='files'&&args.appOrigin==='https://kaspacell.cloud')return fileViewerLink(args);
 try{return viewerLink(args);}catch(error){
  // A same-origin file explorer never executes uploaded HTML or JavaScript.
  // Web apps still require the isolated per-publication viewer origin.
  if(error.message!=='P2P_VIEWER_ORIGIN_NOT_CONFIGURED'||args.kind==='app')throw error;
  return fileViewerLink(args);
 }
}
