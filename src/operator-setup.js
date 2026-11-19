import {operatorTemplate} from '../protocol/operator-template.js';
import {publicPeerUrl} from './public-testnet.js';
import {nodeProfile} from './community-nodes.js';
import {relayEndpoint,relayPeer} from '../protocol/relay-address.js';

export const PUBLIC_APP_ORIGIN='https://kaspacellcloud.vercel.app';
export const NODE_INSTALLERS={windowsX64:'https://nodejs.org/dist/v24.22.2/node-v24.22.2-x64.msi',windowsArm64:'https://nodejs.org/dist/v24.22.2/node-v24.22.2-arm64.msi',macOS:'https://nodejs.org/dist/v24.22.2/node-v24.22.2.pkg',others:'https://nodejs.org/dist/v24.22.2/'};
export const NODE_INSTALL_COMMANDS='git clone https://github.com/bananaishere/kaspa-cellcloud-node.git\ncd kaspa-cellcloud-node\npnpm install --frozen-lockfile --ignore-scripts\npnpm verify';
export const NODE_START_COMMANDS='node bin/cellcloud-node.mjs check --config cellcloud-node.json\nnode bin/cellcloud-node.mjs start --config cellcloud-node.json';
export const NODE_CHECK_COMMAND='node bin/cellcloud-node.mjs doctor --config cellcloud-node.json';

export function operatorSetup({endpoint,quotaGiB=1,origin=PUBLIC_APP_ORIGIN,publicUploads=false}){
 if(typeof endpoint!=='string'||endpoint.length>2048)throw Error('PUBLIC_ENDPOINT_REQUIRED');
 const text=endpoint.trim(),url=publicPeerUrl(/^[a-z\d.-]+(?::\d{1,5})?$/i.test(text)?'wss://'+text+'/peer':text);
 if(relayPeer(url))throw Error('DIRECT_ENDPOINT_REQUIRED');
 const app=new URL(origin);if(app.origin!==origin||app.protocol!=='https:')throw Error('PUBLIC_APP_ORIGIN_REQUIRED');
 publicPeerUrl('wss://'+app.host+'/peer');
 if(!Number.isInteger(quotaGiB)||quotaGiB<1||quotaGiB>1024)throw Error('OPERATOR_QUOTA_RANGE');
 if(typeof publicUploads!=='boolean')throw Error('INVALID_PUBLIC_UPLOAD_POLICY');
 const config={...operatorTemplate(),origins:[origin],viewerOrigins:[],quotaBytes:quotaGiB*1024**3,publicUrl:url,reverseProxyTls:true,tls:null,publicUploads:{enabled:publicUploads}};
 return {url,config,caddyfile:new URL(url).host+' {\n    reverse_proxy 127.0.0.1:8080\n}\n'};
}
export function operatorRegistration({name,endpoint,nodeId}){
 const url=endpoint.trim().startsWith('wss://')&&relayPeer(endpoint)?publicPeerUrl(endpoint):operatorSetup({endpoint}).url;
 return nodeProfile({version:1,networkId:'testnet-10',name:name.trim(),url,nodeId:nodeId.trim()});
}
export function quickOperatorSetup({relays,quotaGiB=1,publicUploads=false,origin=PUBLIC_APP_ORIGIN}){
 if(!Array.isArray(relays)||relays.length<1||relays.length>3)throw Error('TESTNET_RELAYS_REQUIRED');
 const checked=relays.map(value=>{
  const endpoint=relayEndpoint(value,{secureContext:true}).url;
  publicPeerUrl('wss://'+new URL(endpoint).host+'/peer');
  return endpoint;
 });
 if(new Set(checked).size!==checked.length)throw Error('DUPLICATE_RELAY_ENDPOINT');
 const {config}=operatorSetup({endpoint:'node.example.org',quotaGiB,origin,publicUploads});
 return {...config,publicUrl:null,reverseProxyTls:false,relays:checked};
}
export function operatorSupport({step,endpoint='',nodeId=''}){
 // A support report is an allow-list, never a dump of config, logs or identity files.
 let url;try{url=operatorSetup({endpoint}).url;}catch{}
 const fields={network:'testnet-10',step:Number.isInteger(step)&&step>=0&&step<=3?step+1:'',...(url?{publicEndpoint:url}:{}),...(/^[a-f0-9]{64}$/.test(nodeId)?{publicNodeId:nodeId}:{})};
 return JSON.stringify(fields,null,2);
}
