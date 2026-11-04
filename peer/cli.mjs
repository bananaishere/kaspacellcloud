import fs from 'node:fs/promises';
import {parseArgs} from 'node:util';
import {sdk} from '../lab/kaspa/payment.mjs';
import {DirectKaspaClient} from '../protocol/kaspa-client.js';
import {PeerStore} from './store.mjs';
import {startPeerServer} from './server.mjs';

const {values}=parseArgs({options:{network:{type:'string',default:'testnet-10'},host:{type:'string',default:'127.0.0.1'},port:{type:'string',default:'6091'},data:{type:'string',default:'.local/peer-node'},quota:{type:'string',default:String(1024**3)},origin:{type:'string',multiple:true},'viewer-origin-template':{type:'string',multiple:true},rpc:{type:'string'},'tls-cert':{type:'string'},'tls-key':{type:'string'},help:{type:'boolean'}}});
if(values.help){console.log('node peer/cli.mjs --network testnet-10 --port 6091 --data .local/peer-node --quota 1073741824 --origin http://127.0.0.1:5191\nRemote: configure --tls-cert/--tls-key or a WSS reverse proxy and an explicit --origin https://your-app.example. Upload token stays private in the data directory. Mainnet payments are disabled.');process.exit(0);}
const port=Number(values.port),quotaBytes=Number(values.quota);if(!Number.isInteger(port)||port<1||port>65535)throw Error('INVALID_PORT');
if(Boolean(values['tls-cert'])!==Boolean(values['tls-key']))throw Error('TLS_CERT_AND_KEY_REQUIRED');
const tls=values['tls-cert']?{cert:await fs.readFile(values['tls-cert']),key:await fs.readFile(values['tls-key'])}:undefined;
const rpc=new DirectKaspaClient({sdk,network:values.network,url:values.rpc||''});
const store=await new PeerStore({directory:values.data,network:values.network,quotaBytes,rpc}).init();
// One process owns a store; fail closed instead of racing quota/job/identity writes.
const lock=store.base('node.lock');let lockHandle;
try{lockHandle=await fs.open(lock,'wx',0o600);await lockHandle.writeFile(String(process.pid));}catch{throw Error('NODE_DATA_DIRECTORY_ALREADY_LOCKED: verify the process before removing node.lock after an unclean shutdown.');}
const log=record=>console.log(JSON.stringify({at:new Date().toISOString(),...record}));
let server;try{server=await startPeerServer({store,host:values.host,port,origins:values.origin||['http://127.0.0.1:5191','http://localhost:5191'],viewerOrigins:values['viewer-origin-template']||['http://{site}.viewer.localhost:5192'],tls,log});}catch(error){await lockHandle.close();await fs.rm(lock,{force:true});throw error;}
log({event:'listening',networkId:store.network,nodeId:store.nodeId,host:values.host,port:server.port,tls:Boolean(tls),uploadTokenFile:store.grantPath,mainnetPayments:false});
let closing=false;async function close(){if(closing)return;closing=true;await server.close();await rpc.close();await lockHandle.close();await fs.rm(lock,{force:true});}
process.on('SIGINT',()=>close().then(()=>process.exit(0)));process.on('SIGTERM',()=>close().then(()=>process.exit(0)));
