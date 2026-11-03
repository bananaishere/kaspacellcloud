import fs from 'node:fs/promises';
import path from 'node:path';
import {hash} from './integrity.mjs';
import {Storage} from './storage.mjs';
import {RemoteCluster} from './remote-cluster.mjs';
import {createGateway} from './gateway.mjs';
import {resolvePublicationHost} from './publication-link.mjs';
import {verifyOwnershipState,OwnershipReplica,reconcileOwnershipContent} from './ownership-sync.mjs';

// A trusted snapshot digest is provisioned by the operator, never by HTTP clients.
// This replica has no review, broadcast or ownership-write API.
export async function verifyGatewaySnapshot(bytes,ownershipSha256,storage){
  if(hash(bytes)!==ownershipSha256)throw Error('OWNERSHIP_SNAPSHOT_HASH_MISMATCH');
  return verifyOwnershipState(JSON.parse(bytes),storage);
}
export async function startReadGateway({port,nodeFile,directory,ownershipFile,ownershipSha256,domain='localhost',ownershipSync=false}){
  if(!Number.isInteger(port)||port<1024||port>65535||domain!=='localhost'||!/^[a-f0-9]{64}$/.test(ownershipSha256))throw Error('INVALID_READ_GATEWAY_CONFIG');
  const bytes=await fs.readFile(ownershipFile);if(hash(bytes)!==ownershipSha256)throw Error('OWNERSHIP_SNAPSHOT_HASH_MISMATCH');
  const cluster=await RemoteCluster.fromFile(nodeFile);await cluster.startAll();
  const storage=new Storage(cluster,path.join(directory,'manifests'));
  const ownership=await verifyGatewaySnapshot(bytes,ownershipSha256,storage);
  const replica=ownershipSync?new OwnershipReplica({cluster,storage,file:path.join(directory,'ownership-active.json'),bootstrap:JSON.parse(bytes),reconcile:args=>reconcileOwnershipContent({storage,cluster,...args})}):null;
  if(replica){await replica.load();await replica.refresh();replica.start();}
  const ids=await cluster.listManifests();
  const server=createGateway({storage,domain,resolveDeployment:async host=>{
    if(replica)await replica.refresh();
    const app=resolvePublicationHost(replica?replica.apps():ownership.apps(),host,domain),id=app?.current||ids.find(id=>host===id.slice(0,32)+'.'+domain);
    return id?{id}:undefined;
  }});
  await new Promise((resolve,reject)=>server.once('error',reject).listen(port,'127.0.0.1',resolve));
  console.log('Read-only gateway listening on 127.0.0.1:'+port+'; verified ownership records='+ownership.records.length);
  return {server,storage,get apps(){return replica?replica.apps():ownership.apps();},replica,close:async()=>{await replica?.stop();await new Promise(resolve=>{server.close(resolve);server.closeAllConnections();});}};
}
