import fs from 'node:fs/promises';
import path from 'node:path';
import {hash} from './integrity.mjs';
import {Storage} from './storage.mjs';
import {RemoteCluster} from './remote-cluster.mjs';
import {OwnershipRegistry} from './ownership.mjs';
import {createGateway} from './gateway.mjs';

// A trusted snapshot digest is provisioned by the operator, never by HTTP clients.
// This replica has no review, broadcast or ownership-write API.
export async function verifyGatewaySnapshot(bytes,ownershipSha256,storage){
  if(hash(bytes)!==ownershipSha256)throw Error('OWNERSHIP_SNAPSHOT_HASH_MISMATCH');
  const snapshot=JSON.parse(bytes);if(snapshot.version!==1||!Array.isArray(snapshot.records)||snapshot.records.length>1000||typeof snapshot.instanceId!=='string')throw Error('INVALID_OWNERSHIP_SNAPSHOT');
  const ownership=new OwnershipRegistry({storage,domain:snapshot.domain,ownedAliases:true});ownership.instanceId=snapshot.instanceId;
  const roots=new Map(),nonces=new Set();for(const record of snapshot.records)await ownership.verifyRecord(record,roots,nonces);
  ownership.records=snapshot.records;ownership.roots=roots;ownership.nonces=nonces;
  return ownership;
}
export async function startReadGateway({port,nodeFile,directory,ownershipFile,ownershipSha256,domain='localhost'}){
  if(!Number.isInteger(port)||port<1024||port>65535||domain!=='localhost'||!/^[a-f0-9]{64}$/.test(ownershipSha256))throw Error('INVALID_READ_GATEWAY_CONFIG');
  const bytes=await fs.readFile(ownershipFile);if(hash(bytes)!==ownershipSha256)throw Error('OWNERSHIP_SNAPSHOT_HASH_MISMATCH');
  const cluster=await RemoteCluster.fromFile(nodeFile);await cluster.startAll();
  const storage=new Storage(cluster,path.join(directory,'manifests'));
  const ownership=await verifyGatewaySnapshot(bytes,ownershipSha256,storage);
  const ids=await cluster.listManifests(),apps=ownership.apps();
  const server=createGateway({storage,domain,resolveDeployment:host=>{
    const app=apps.find(app=>host==='app-'+app.id+'.'+domain),id=app?.current||ids.find(id=>host===id.slice(0,32)+'.'+domain);
    return id?{id}:undefined;
  }});
  await new Promise((resolve,reject)=>server.once('error',reject).listen(port,'127.0.0.1',resolve));
  console.log('Read-only gateway listening on 127.0.0.1:'+port+'; verified ownership records='+ownership.records.length);
  return {server,storage,apps,close:()=>new Promise(resolve=>{server.close(resolve);server.closeAllConnections();})};
}
