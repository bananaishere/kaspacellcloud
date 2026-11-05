// Isolated process test runtime. Only unfunded fixture keys / simulated ledger.
// IPC control is available only to the spawning test; no HTTP control endpoint.
import fs from 'node:fs/promises';
import {PeerStore,atomic} from '../../peer/store.mjs';
import {startPeerServer} from '../../peer/server.mjs';
import {PeerReplicator} from '../../peer/replication.mjs';
import {fixtureRpc,publishFixture,key} from './replica-fixtures.mjs';
import {sdk as k} from '../../lab/kaspa/payment.mjs';
const config=JSON.parse(process.argv[2]),log=value=>process.stdout.write(JSON.stringify({at:new Date().toISOString(),...value})+'\n');
const ledger=fixtureRpc({read:async()=>JSON.parse(await fs.readFile(config.ledger,'utf8')),accept:async id=>{const ids=JSON.parse(await fs.readFile(config.ledger,'utf8'));if(!ids.includes(id))await atomic(config.ledger,JSON.stringify([...ids,id]));}}),store=await new PeerStore({directory:config.directory,rpc:ledger.rpc,quotaBytes:64*1024**2}).init();
const server=await startPeerServer({store,port:config.port||0,origins:['http://127.0.0.1:5191'],viewerOrigins:['http://{site}.viewer.localhost:5192'],log});let sync,configured=[];
async function configure(peers){await sync?.close();configured=peers;sync=new PeerReplicator({store,peers,intervalMs:300,repairIntervalMs:600,timeoutMs:1000,log});sync.start();}
await configure(config.peers||[]);
process.send({ready:true,port:server.port,nodeId:store.nodeId});
let commands=Promise.resolve();process.on('message',message=>{commands=commands.then(async()=>{let result;try{
 if(message.operation==='configure'){await configure(message.args.peers);result={configured:true};}
 else if(message.operation==='publish')result=await publishFixture(store,ledger,message.args);
 else if(message.operation==='rollback'){const challenge=store.heads.challenge({...message.args,operation:'ROLLBACK'});result=await store.heads.authorize({body:challenge.body,signature:k.signMessage({message:challenge.message,privateKey:key})});store.replicationWake?.();}
 else if(message.operation==='sync'){await sync.synchronize({force:true});result=sync.status();}
 else if(message.operation==='state')result={nodeId:store.nodeId,jobs:store.jobs.size,heads:[...store.heads.chains.keys()].map(root=>({root,...store.heads.current(root)})),replication:sync.status(),submissions:ledger.state.submissions,usedBytes:store.usedBytes};
 else throw Error('UNKNOWN_FIXTURE_COMMAND');
 process.send({id:message.id,result});
 }catch(error){process.send({id:message.id,error:error.message});}});});
let closing=false;async function close(){if(closing)return;closing=true;await sync.close();await commands;await server.close();await ledger.rpc.close();process.exit(0);}
process.on('SIGTERM',close);process.on('SIGINT',close);
