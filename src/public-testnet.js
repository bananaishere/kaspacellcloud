import {peerUrl} from '../protocol/wire.js';

export function publicPeerUrl(value){
 const endpoint=peerUrl(value,{secureContext:true}),host=new URL(endpoint).hostname.replace(/\.$/,'');
 if(!host.includes('.')||host.startsWith('[')||/^[\d.]+$/.test(host)||/(^|\.)(localhost|local|internal|lan|home|invalid|test)$/.test(host))throw Error('PUBLIC_WSS_HOSTNAME_REQUIRED');
 return endpoint;
}
export function publicPeerRecord(record){try{return record?.network==='testnet-10'&&Boolean(publicPeerUrl(record.url));}catch{return false;}}
export const browserOnly=config=>Boolean(config?.publicTestnet||config?.privateLocalTestnetPreview||config?.communityTestnet);
