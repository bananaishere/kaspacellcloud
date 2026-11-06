import {isDigest} from '../protocol/integrity.js';
import {peerUrl} from '../protocol/wire.js';
import {publicPeerUrl} from './public-testnet.js';

export function browserPeerPolicy({config,origin,url,network,pin,approved=false}){
 const secureContext=new URL(origin).protocol==='https:',localPreview=config?.privateLocalTestnetPreview===true;
 if(config?.publicTestnet){if(network!=='testnet-10')throw Error('PUBLIC_TESTNET_ONLY');publicPeerUrl(url);}
 if(localPreview&&network!=='testnet-10')throw Error('LOCAL_PREVIEW_TESTNET_ONLY');
 const endpoint=new URL(url);
 if(secureContext&&endpoint.protocol==='ws:'&&localPreview){
  if(!approved)throw Error('LOCAL_PREVIEW_CONSENT_REQUIRED');
  if(!isDigest(pin))throw Error('LOCAL_PREVIEW_PIN_REQUIRED');
  // peerUrl still rejects LAN/public WS, credentials, queries and other paths.
  peerUrl(url);return {secureContext:false};
 }
 peerUrl(url,{secureContext});return {secureContext};
}
