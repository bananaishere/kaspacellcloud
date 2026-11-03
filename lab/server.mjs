import {ResumableUploads} from './lib/resumable-uploads.mjs';
import {LEGACY_UPLOAD_LIMIT,UPLOAD_CHUNK_BYTES,LARGE_UPLOAD_LIMIT} from './lib/large-policy.mjs';
import {readEntryStream} from './lib/stream-storage.mjs';
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Cluster } from './lib/cluster.mjs';
import { Storage } from './lib/storage.mjs';
import { Versions } from './lib/versions.mjs';
import { inspectUpload } from './lib/archive.mjs';
import {TIER_LIMITS,PILOT_UPLOAD_LIMIT,UPLOAD_TIMEOUT_MS} from './lib/upload-policy.mjs';
import {publicationSize} from './lib/billing-policy.mjs';
import {OwnershipRegistry} from './lib/ownership.mjs';
import {OwnershipPropagation} from './lib/ownership-sync.mjs';
import {manifestEntries} from './lib/manifest-entries.mjs';
import {createGateway} from './lib/gateway.mjs';
import {publicationLabel,resolvePublicationHost} from './lib/publication-link.mjs';
import {storedVaultHeader,isVaultManifest} from './lib/vault-header.mjs';
import {VAULT_FILE} from './lib/vault-format.mjs';
import {recommendedTier} from './lib/upload-policy.mjs';
import { RemoteCluster } from './lib/remote-cluster.mjs';
import { Maintenance } from './lib/maintenance.mjs';
import {ReadOnlyKaspaRpc} from './kaspa/rpc.mjs';
import {TestnetReview} from './kaspa/review.mjs';
import {updateBilling,requireUpdatePayment} from './kaspa/update-billing.mjs';
import {TestnetBroadcastRpc} from './kaspa/broadcast-rpc.mjs';
import {TestnetSubmissions,REQUIRED_CONFIRMATIONS} from './kaspa/submissions.mjs';
import { createHash,timingSafeEqual } from 'node:crypto';
const root=path.dirname(fileURLToPath(import.meta.url));
const apiPort=Number(process.env.CELLCLOUD_API_PORT||5220),gatewayPort=Number(process.env.CELLCLOUD_GATEWAY_PORT||5221),nodeBase=Number(process.env.CELLCLOUD_NODE_BASE_PORT||5231);
const bind=process.env.CELLCLOUD_BIND_HOST||'127.0.0.1',remote=!['127.0.0.1','localhost'].includes(bind),token=process.env.CELLCLOUD_ACCESS_TOKEN||'';
const domain=process.env.CELLCLOUD_GATEWAY_DOMAIN||'localhost',scheme=process.env.CELLCLOUD_GATEWAY_SCHEME||'http',publicPort=process.env.CELLCLOUD_GATEWAY_PUBLIC_PORT??String(gatewayPort);
const origins=new Set((process.env.CELLCLOUD_ALLOWED_ORIGINS||'http://127.0.0.1:5188,http://localhost:5188').split(',').map(s=>s.trim()).filter(Boolean));
if(remote&&(token.length<32||!process.env.CELLCLOUD_ALLOWED_ORIGINS||domain==='localhost'||scheme!=='https'))throw Error('Remote backend requires a 32+ character access token, explicit frontend origins and HTTPS wildcard gateway domain');
const dataRoot=process.env.CELLCLOUD_DATA_DIR?path.resolve(process.env.CELLCLOUD_DATA_DIR):path.join(root,'.local');
const externalNodes=Boolean(process.env.CELLCLOUD_NODES_FILE);
const cluster=externalNodes?await RemoteCluster.fromFile(process.env.CELLCLOUD_NODES_FILE):new Cluster(path.join(dataRoot,'nodes'),nodeBase);
await cluster.startAll();
const storage=new Storage(cluster,path.join(dataRoot,'manifests'),{allowDegraded:process.env.CELLCLOUD_ALLOW_DEGRADED_WRITES==='true'});if(storage.allowDegraded)await storage.loadRepairs();
const ownershipEnabled=process.env.CELLCLOUD_ENABLE_EXPERIMENTAL_OWNERSHIP==='true';
const ownedAliases=process.env.CELLCLOUD_ENABLE_OWNED_ALIASES==='true';
if(ownedAliases&&!ownershipEnabled)throw Error('OWNED_ALIASES_REQUIRE_OWNERSHIP');
const ownership=ownershipEnabled?new OwnershipRegistry({file:path.join(dataRoot,'ownership.json'),storage,ownedAliases,domain:process.env.CELLCLOUD_OWNERSHIP_DOMAIN||'http://127.0.0.1:'+apiPort}):null;
if(ownership)await ownership.load();
const ownershipPropagation=ownership&&externalNodes&&process.env.CELLCLOUD_ENABLE_OWNERSHIP_SYNC==='true'?new OwnershipPropagation({ownership,cluster}):null;
const kaspaRpc=new ReadOnlyKaspaRpc({url:process.env.CELLCLOUD_KASPA_RPC_URL||''});
const paidUpdates=process.env.CELLCLOUD_ENABLE_PAID_UPDATES==='true';
if(paidUpdates&&(!ownership||!ownedAliases||process.env.CELLCLOUD_ENABLE_TESTNET_BROADCAST!=='true'))throw Error('PAID_UPDATES_REQUIRE_OWNED_TESTNET_LAB');
const testnet=new TestnetReview({rpc:kaspaRpc,storage,treasuryAddress:process.env.CELLCLOUD_TESTNET_TREASURY||'',poolAddress:process.env.CELLCLOUD_TESTNET_POOL||'',updatePolicy:paidUpdates?args=>updateBilling({...args,apps:ownership.apps(),receipts:submissions.receipts}):null});
const testnetBroadcastEnabled=process.env.CELLCLOUD_ENABLE_TESTNET_BROADCAST==='true';
if(testnetBroadcastEnabled&&(!testnet.config().rpcConfigured||!testnet.config().destinationsConfigured))throw Error('TESTNET_BROADCAST_REQUIRES_RPC_AND_DESTINATIONS');
const submissions=new TestnetSubmissions({file:path.join(dataRoot,'testnet-receipts.json'),review:testnet,rpc:new TestnetBroadcastRpc({readOnly:kaspaRpc,enabled:testnetBroadcastEnabled}),enabled:testnetBroadcastEnabled});await submissions.load();
testnet.existingPayment=plan=>submissions.existingIntent(plan);
if(paidUpdates)ownership.beforeAuthorize=body=>requireUpdatePayment(body,submissions);
const versions=new Versions(path.join(dataRoot,'versions.json'),storage,{identityFile:process.env.CELLCLOUD_VERSION_IDENTITY_FILE||undefined,publicKey:process.env.CELLCLOUD_VERSION_PUBLIC_KEY||''});await versions.load();
const demoPath=path.join(root,'fixtures/banana_arcade_pwa.html');
const deployments=[];let busy=false;
await fs.mkdir(storage.root,{recursive:true});
const knownIds=new Set((await fs.readdir(storage.root)).filter(f=>/^[a-f0-9]{64}\.json$/.test(f)).map(f=>f.slice(0,-5)));
for(const id of await cluster.listManifests())knownIds.add(id);
for(const id of knownIds){try{const m=await storage.manifest(id),sizeBytes=publicationSize(m);let mode=m.mode||'web';if(isVaultManifest(m)){await storedVaultHeader(storage,id);mode='vault';}deployments.push({id,sizeBytes,recommendedTier:recommendedTier(sizeBytes),author_pubkey:m.author_pubkey,mode,hasOriginalArchive:Boolean(m.originalArchive),files:m.files.map(f=>({name:f.name,bytes:f.length})),url:siteUrl(id)});}catch{}}
const repairInterval=Number(process.env.CELLCLOUD_REPAIR_INTERVAL_MS??30000);
if(!Number.isSafeInteger(repairInterval)||repairInterval<0||repairInterval>0&&repairInterval<5000)throw Error('INVALID_REPAIR_INTERVAL');
if(storage.allowDegraded&&repairInterval===0)throw Error('DEGRADED_WRITES_REQUIRE_AUTOMATIC_REPAIR');
const maintenance=new Maintenance({cluster,storage,deployments:()=>deployments,isBusy:()=>busy||Boolean(uploads.job),registryRepair:()=>versions.repair(),intervalMs:repairInterval});
function originUrl(label){return `${scheme}://${label}.${domain}${publicPort?':'+publicPort:''}/`;}
function siteUrl(id){return originUrl(id.slice(0,32));}
function appInfo(app){return {...app,url:originUrl(publicationLabel(app))};}
function allApps(){return [...versions.apps.map(app=>({...app,legacyReadOnly:ownedAliases})),...(ownership?.apps()||[])];}
function json(res,value,status=200){res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'}).end(JSON.stringify(value));}
async function body(req,max=LEGACY_UPLOAD_LIMIT){const chunks=[];let size=0;for await(const b of req){size+=b.length;if(size>max)throw Error('UPLOAD_SIZE_LIMIT_EXCEEDED');chunks.push(b);}return Buffer.concat(chunks);}
const uploads=new ResumableUploads({root:path.join(dataRoot,'uploads'),storage,onComplete:async({id,manifest},sizeBytes)=>{const result={id,sizeBytes,recommendedTier:recommendedTier(sizeBytes),mode:manifest.mode||'web',hasOriginalArchive:Boolean(manifest.originalArchive),author_pubkey:manifest.author_pubkey,url:siteUrl(id),verified:true,merkleRoots:manifestEntries(manifest).flatMap(f=>f.stripes.map(s=>s.root)),files:manifest.files.map(f=>({name:f.name,bytes:f.length,sha256:f.sha256}))};if(!deployments.some(d=>d.id===id))deployments.push(result);return result;}});await uploads.load();
const dashboard=http.createServer(async(req,res)=>{
  const url=new URL(req.url,'http://127.0.0.1:'+apiPort);
  try{
    if(!remote&&!['127.0.0.1:'+apiPort,'localhost:'+apiPort].includes(req.headers.host)){json(res,{error:'INVALID_HOST'},403);return;}
    const ownOrigins=['http://127.0.0.1:'+apiPort,'http://localhost:'+apiPort];
    if(req.headers.origin&&!origins.has(req.headers.origin)&&!ownOrigins.includes(req.headers.origin)){json(res,{error:'INVALID_ORIGIN'},403);return;}
    if(req.headers.origin){res.setHeader('Access-Control-Allow-Origin',req.headers.origin);res.setHeader('Vary','Origin');res.setHeader('Access-Control-Allow-Headers','Content-Type, Authorization');res.setHeader('Access-Control-Allow-Methods','GET, POST, OPTIONS');}
    if(req.method==='OPTIONS'){res.writeHead(204).end();return;}
    if(token){const digest=value=>createHash('sha256').update(value).digest();if(!timingSafeEqual(digest(req.headers.authorization||''),digest('Bearer '+token))){json(res,{error:'Acesso privado: introduz o código do serviço.'},401);return;}}
    res.setHeader('X-Content-Type-Options','nosniff');
    if(req.method==='GET'&&url.pathname==='/api/uploads/status'){json(res,uploads.view(uploads.get(url.searchParams.get('id'))));return;}
    if(req.method==='GET'&&url.pathname==='/api/storage/repairs'){json(res,{degradedWritesEnabled:storage.allowDegraded,pending:storage.repairStatus()});return;}
    if(req.method==='GET'&&url.pathname==='/'){res.setHeader('Content-Type','text/html; charset=utf-8');res.end(await fs.readFile(path.join(root,'public/index.html')));return;}
    if(req.method==='GET'&&url.pathname==='/api/kaspa/config'){json(res,{...testnet.config(),broadcastEnabled:testnetBroadcastEnabled,testnetBroadcastEnabled,requiredConfirmations:REQUIRED_CONFIRMATIONS});return;}
    if(req.method==='GET'&&url.pathname==='/api/ownership/state'){json(res,ownership?{...ownership.state(),updatePaymentsEnabled:paidUpdates,replication:ownershipPropagation?ownershipPropagation.last:{enabled:false}}:{error:'EXPERIMENTAL_OWNERSHIP_DISABLED'},ownership?200:404);return;}
    if(req.method==='GET'&&url.pathname==='/api/vault/header'){json(res,{header:await storedVaultHeader(storage,url.searchParams.get('id'))});return;}
    if(req.method==='GET'&&url.pathname==='/api/vault/content'){const id=url.searchParams.get('id');await storedVaultHeader(storage,id);const bytes=await storage.read(id,VAULT_FILE);res.writeHead(200,{'Content-Type':'application/octet-stream','Content-Length':bytes.length,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}).end(bytes);return;}
    if(req.method==='GET'&&url.pathname==='/api/ownership/publication'&&ownership){json(res,await storage.manifest(url.searchParams.get('id')));return;}
    if(req.method==='POST'&&url.pathname.startsWith('/api/kaspa/')){
      const data=JSON.parse((await body(req,250000)).toString()||'{}');
      if(url.pathname==='/api/kaspa/status'){json(res,await kaspaRpc.status());return;}
      if(url.pathname==='/api/kaspa/snapshot'){const snapshot=await kaspaRpc.snapshot(data.address);json(res,{address:snapshot.address,balanceSompi:snapshot.balanceSompi,utxoCount:snapshot.utxos.length,checkedAt:snapshot.checkedAt,networkId:snapshot.networkId});return;}
      if(url.pathname==='/api/kaspa/prepare'){json(res,await testnet.prepare(data));return;}
      if(url.pathname==='/api/kaspa/validate'){json(res,await testnet.validate(data));return;}
      if(url.pathname==='/api/kaspa/receipts'){json(res,{receipts:submissions.list()});return;}
      if(url.pathname==='/api/kaspa/payment-status'){json(res,await submissions.status(data));return;}
      if(url.pathname==='/api/kaspa/broadcast'&&testnetBroadcastEnabled){json(res,await submissions.send(data));return;}
      json(res,{error:'NOT_FOUND'},404);return;
    }
    if(req.method==='GET'&&url.pathname==='/api/status'){json(res,{nodes:await cluster.status(),deployments,apps:allApps().map(appInfo),registry:versions.status(),ownership:ownership?{...ownership.state(),updatePaymentsEnabled:paidUpdates,legacyAliasesReadOnly:ownedAliases}:{ownedAliasesEnabled:false},busy:busy||maintenance.running,foregroundBusy:busy,mode:remote?'PRIVATE_PILOT':'LOCAL',storageMode:externalNodes?'ENDPOINTS':'LOCAL_PROCESSES',canManageNodes:!externalNodes,maintenance:{enabled:repairInterval>0,...maintenance.last,running:maintenance.running,totals:maintenance.totals},privateVaults:{enabled:ownershipEnabled&&ownedAliases,version:1},limits:{maxUploadBytes:PILOT_UPLOAD_LIMIT,legacyUploadBytes:LEGACY_UPLOAD_LIMIT,privateUploadBytes:LEGACY_UPLOAD_LIMIT,resumable:true,chunkBytes:UPLOAD_CHUNK_BYTES},paymentsEnabled:false});return;}
    if(req.method!=='POST'){json(res,{error:'NOT_FOUND'},404);return;}
    // Ownership only reads immutable manifests and writes its own serialized journal.
    // It may overlap shard repair, but never another foreground storage operation.
    const ownershipRequest=Boolean(ownership)&&['/api/ownership/challenge','/api/ownership/authorize'].includes(url.pathname);
    if(busy||uploads.job&&!ownershipRequest&&!url.pathname.startsWith('/api/uploads/')){json(res,{error:'STORAGE_OPERATION_IN_PROGRESS'},409);return;}
    busy=true;
    try{
      // Reserve the foreground slot before waiting: maintenance finishes its
      // current publication and yields, instead of repeatedly rejecting Deploy.
      if(!ownershipRequest)await maintenance.waitForIdle();
      if(url.pathname==='/api/uploads/start'){const data=JSON.parse((await body(req,4096)).toString());if(data.author_pubkey&&!ownership)throw Error('EXPERIMENTAL_OWNERSHIP_DISABLED');json(res,await uploads.start(data));return;}
      if(url.pathname==='/api/uploads/chunk'){const bytes=await body(req,UPLOAD_CHUNK_BYTES);json(res,await uploads.chunk(url.searchParams.get('id'),Number(url.searchParams.get('index')),bytes,url.searchParams.get('sha256')));return;}
      if(url.pathname==='/api/uploads/inspect'){const data=JSON.parse((await body(req,4096)).toString());json(res,await uploads.inspect(data.id));return;}
      if(url.pathname==='/api/uploads/finish'){const data=JSON.parse((await body(req,4096)).toString());json(res,await uploads.finish(data.id,data.tier));return;}
      if(url.pathname==='/api/inspect'){const {metadata}=inspectUpload(await body(req),url.searchParams.get('name')||'index.html');json(res,metadata);return;}
      if(url.pathname==='/api/publish'||url.pathname==='/api/demo'){
        const author_pubkey=url.searchParams.get('author_pubkey')??undefined;
        if(author_pubkey!==undefined&&!ownership)throw Error('EXPERIMENTAL_OWNERSHIP_DISABLED');
        let files,sizeBytes,originalArchive,mode;
        if(url.pathname==='/api/demo'){const bytes=await fs.readFile(demoPath);files={'index.html':bytes};sizeBytes=bytes.length;}
        else {
          const bytes=await body(req),name=url.searchParams.get('name')||'index.html';
          const inspected=inspectUpload(bytes,name);files=inspected.files;sizeBytes=inspected.metadata.sizeBytes;originalArchive=inspected.originalArchive;mode=inspected.mode;
          if(inspected.vault&&inspected.vault.owner!==author_pubkey)throw Error('VAULT_OWNER_MISMATCH');
        }
        const tier=url.searchParams.get('tier')||'STANDARD';
        if(!Object.hasOwn(TIER_LIMITS,tier))throw Error('INVALID_TIER');
        if(sizeBytes>TIER_LIMITS[tier])throw Error('PLAN_SIZE_EXCEEDED');
        if(sizeBytes>PILOT_UPLOAD_LIMIT)throw Error('UPLOAD_SIZE_LIMIT_EXCEEDED');
        const t=performance.now(),{id,manifest,writeStatus}=await storage.publish(files,{uploadBytes:sizeBytes,author_pubkey,originalArchive,mode});
        // Only acknowledge success after verified reconstruction of every resource.
        for(const f of manifest.files)await storage.read(id,f.name);
        if(manifest.originalArchive)await storage.readOriginalArchive(id);
        const result={id,sizeBytes,recommendedTier:recommendedTier(sizeBytes),mode:manifest.mode||'web',hasOriginalArchive:Boolean(manifest.originalArchive),author_pubkey:manifest.author_pubkey,url:siteUrl(id),verified:true,...(writeStatus?{writeStatus}:{}),merkleRoots:manifestEntries(manifest).flatMap(f=>f.stripes.map(s=>s.root)),files:manifest.files.map(f=>({name:f.name,bytes:f.length,sha256:f.sha256})),milliseconds:Math.round(performance.now()-t)};
        if(!deployments.some(d=>d.id===id))deployments.push(result);json(res,result);return;
      }
      const data=JSON.parse((await body(req,4096)).toString()||'{}');
      if(url.pathname==='/api/ownership/challenge'&&ownership){json(res,await ownership.challenge(data));return;}
      if(url.pathname==='/api/ownership/authorize'&&ownership){const result=await ownership.authorize(data);json(res,{...result,...(ownershipPropagation?{replication:await ownershipPropagation.push()}: {})});return;}
      if(url.pathname==='/api/version'){if(ownedAliases)throw Error('SIGNED_OWNERSHIP_PROOF_REQUIRED_LEGACY_ALIASES_READ_ONLY');json(res,appInfo(await versions.change(data)));return;}
      if(url.pathname==='/api/node'){
        if(!Number.isInteger(data.id)||data.id<0||data.id>5||!['start','stop'].includes(data.action))throw Error('INVALID_NODE_ACTION');
        await cluster[data.action](data.id);json(res,{ok:true});return;
      }
      if(url.pathname==='/api/repair'){json(res,await storage.repair(data.id));return;}
      if(url.pathname==='/api/verify'){
        const m=await storage.manifest(data.id),results=[];for(const f of m.files){if(f.length>64*1024**2){for await(const bytes of readEntryStream(storage,f)){}results.push({name:f.name,bytes:f.length,sha256:f.sha256,verified:true});}else{const b=await storage.read(data.id,f.name);results.push({name:f.name,bytes:b.length,sha256:f.sha256,verified:true});}}
        if(m.originalArchive)for await(const bytes of readEntryStream(storage,m.originalArchive)){}
        json(res,{verified:true,files:results,...(m.originalArchive?{originalArchiveVerified:true}:{})});return;
      }
      json(res,{error:'NOT_FOUND'},404);
    }finally{busy=false;}
  }catch(e){json(res,{error:e.message,...(e.metadata?{metadata:e.metadata}:{})},e.status||400);}
});
const gateway=createGateway({storage,domain,resolveDeployment:host=>{const app=resolvePublicationHost(allApps(),host,domain);return app?deployments.find(d=>d.id===app.current):deployments.find(d=>host===d.id.slice(0,32)+'.'+domain);}});
dashboard.requestTimeout=UPLOAD_TIMEOUT_MS;
gateway.requestTimeout=UPLOAD_TIMEOUT_MS;
try{await new Promise((resolve,reject)=>dashboard.once('error',reject).listen(apiPort,bind,resolve));await new Promise((resolve,reject)=>gateway.once('error',reject).listen(gatewayPort,bind,resolve));if(repairInterval>0)maintenance.start();if(testnet.config().rpcConfigured)submissions.startTracking();ownershipPropagation?.start();console.log(`CellCloud backend: http://${bind}:${apiPort} — ${externalNodes?'nós por endpoints':'seis nós locais'}, gateway ${gatewayPort}`);process.send?.({ready:true});}
catch(e){await cluster.close();dashboard.close();gateway.close();throw e;}
async function shutdown(){maintenance.stop();await ownershipPropagation?.stop();await submissions.stopTracking();await kaspaRpc.close();await cluster.close();dashboard.close();gateway.close();process.exit();}
process.on('SIGINT',shutdown);process.on('SIGTERM',shutdown);process.on('exit',()=>{for(const child of cluster.children?.values()||[])child.kill();});
process.on('disconnect',shutdown);

if(process.env.CELLCLOUD_MEMORY_DIAGNOSTICS==='true')setInterval(()=>process.send?.({memory:process.memoryUsage()}),500).unref();
