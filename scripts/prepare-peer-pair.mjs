import fs from 'node:fs/promises';
import path from 'node:path';
import {parseArgs} from 'node:util';
import {PeerStore} from '../peer/store.mjs';
import {isDigest} from '../protocol/integrity.js';

const {values}=parseArgs({options:{'a-data':{type:'string',default:'.local/browser-peer-node'},'b-data':{type:'string',default:'.local/browser-peer-node-b'},'a-port':{type:'string',default:'6091'},'b-port':{type:'string',default:'6092'},out:{type:'string',default:'.local/peer-pair'}}});
const aData=path.resolve(values['a-data']),bData=path.resolve(values['b-data']),aPort=Number(values['a-port']),bPort=Number(values['b-port']);
if(aData===bData||aData.startsWith(bData+path.sep)||bData.startsWith(aData+path.sep)||!Number.isInteger(aPort)||!Number.isInteger(bPort)||aPort<1||bPort<1||aPort>65535||bPort>65535||aPort===bPort)throw Error('SEPARATE_PEER_DIRECTORIES_AND_PORTS_REQUIRED');
// Read the running A identity from its public endpoint; do not open its store
// or touch its key, grant, receipts or in-progress atomic files.
const response=await fetch('http://127.0.0.1:'+aPort+'/health',{signal:AbortSignal.timeout(5000)}),info=await response.json();
if(!response.ok||info.networkId!=='testnet-10'||!isDigest(info.nodeId))throw Error('RUNNING_TESTNET_PEER_A_REQUIRED');
let locked=false;try{await fs.access(path.join(bData,'testnet-10','node.lock'));locked=true;}catch(error){if(error.code!=='ENOENT')throw error;}
if(locked)throw Error('PEER_B_ALREADY_LOCKED');
const b=await new PeerStore({directory:bData,quotaBytes:1024**3}).init();const nodeB=b.nodeId;b.close();
if(info.nodeId===nodeB)throw Error('DISTINCT_PEER_IDENTITIES_REQUIRED');
const out=path.resolve(values.out);await fs.mkdir(out,{recursive:true,mode:0o700});
const aFile=path.join(out,'peers-a.json'),bFile=path.join(out,'peers-b.json'),a={url:'ws://127.0.0.1:'+aPort+'/peer',nodeId:info.nodeId},other={url:'ws://127.0.0.1:'+bPort+'/peer',nodeId:nodeB};
await fs.writeFile(aFile,JSON.stringify({version:1,networkId:'testnet-10',peers:[other]},null,2));await fs.writeFile(bFile,JSON.stringify({version:1,networkId:'testnet-10',peers:[a]},null,2));
console.log(JSON.stringify({network:'testnet-10',a:{...a,directory:aData,config:aFile},b:{...other,directory:bData,config:bFile},logDirectory:out,mainnetPayments:false,paymentRequested:false}));
