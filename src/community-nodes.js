import {isDigest} from '../protocol/integrity.js';
import {publicPeerUrl} from './public-testnet.js';
import {probeNode} from './node-topology.js';

export const DIRECTORY_LIMIT=16,STATUS_MAX_AGE=90000;
const storageKey='cellcloud-community-nodes-v1:testnet-10';
const relayHosts=new Map([
 ['cellcloud-banana.duckdns.org','banana.kaspacell.cloud'],
 ['kaspanode.duckdns.org','kakaroto.kaspacell.cloud']
]);
export function sameSiteNodeUrl(value){
 try{
  const url=new URL(value);
  if(url.protocol!=='wss:'||url.pathname!=='/peer')return value;
  const relay=relayHosts.get(url.hostname.toLowerCase());
  return relay?`wss://${relay}/peer`:value;
 }catch{return value;}
}
export function nodeProfile(input){
 if(!input||Array.isArray(input)||typeof input!=='object'||Object.keys(input).some(key=>!['version','networkId','name','url','nodeId'].includes(key)))throw Error('PUBLIC_PROFILE_FIELDS_ONLY');
 if(input.version!==1||input.networkId!=='testnet-10')throw Error('TESTNET_PROFILE_REQUIRED');
 if(typeof input.name!=='string'||!input.name.trim()||input.name.length>60||!isDigest(input.nodeId))throw Error('NODE_NAME_AND_ID_REQUIRED');
 const endpoint=sameSiteNodeUrl(publicPeerUrl(input.url));
 // Community announcements use public DNS names with TLS. Local/LAN endpoints
 // remain in the separate laboratory connection, never in the public directory.
 return {version:1,networkId:'testnet-10',name:input.name.trim(),url:endpoint,nodeId:input.nodeId};
}
export function nodeDirectory(input){
 if(!input||input.version!==1||input.networkId!=='testnet-10'||Object.keys(input).some(key=>!['version','networkId','peers'].includes(key))||!Array.isArray(input.peers)||input.peers.length>DIRECTORY_LIMIT)throw Error('INVALID_TESTNET_DIRECTORY');
 const ids=new Set(),urls=new Set();return input.peers.map(value=>{const profile=nodeProfile(value);if(ids.has(profile.nodeId)||urls.has(profile.url))throw Error('DUPLICATE_DIRECTORY_NODE');ids.add(profile.nodeId);urls.add(profile.url);return profile;});
}
export function storedNodeProfiles(storage){try{const text=storage.getItem(storageKey)||'[]';if(text.length>32768)return [];return nodeDirectory({version:1,networkId:'testnet-10',peers:JSON.parse(text)});}catch{return [];}}
export function storeNodeProfiles(storage,profiles){const checked=nodeDirectory({version:1,networkId:'testnet-10',peers:profiles});storage.setItem(storageKey,JSON.stringify(checked));return checked;}
export function parseNodeProfile(text){if(typeof text!=='string'||text.length>4096)throw Error('PUBLIC_PROFILE_LIMIT');let value;try{value=JSON.parse(text);}catch{throw Error('INVALID_PUBLIC_PROFILE_JSON');}return nodeProfile(value);}
export function nodeSubmissionUrl(value){
 const profile=nodeProfile(value),url=new URL('https://github.com/bananaishere/Kaspa-CellCloud-Storage-Node/issues/new');
 url.search=new URLSearchParams({title:'[Testnet node] '+profile.name,body:'CellCloud Testnet-10 node candidate\n\nPublic profile (no token, private key or seed):\n```json\n'+JSON.stringify(profile,null,2)+'\n```\n\nThis is a public node registration, not automatic admission to trusted replication or a promise of rewards. The app discovers open registrations and independently verifies each signed handshake and pinned identity.\n'}).toString();return url.href;
}
export async function checkCommunityNode(value,{approved=false,makePeer,now=Date.now,signal}={}){
 const profile=nodeProfile(value);if(!approved)throw Error('NODE_CHECK_CLICK_REQUIRED');if(signal?.aborted)throw Error('NODE_CHECK_CANCELLED');
 return probeNode(profile,{makePeer,now,signal});
}
