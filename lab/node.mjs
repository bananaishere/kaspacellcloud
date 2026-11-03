import {MANIFEST_LIMIT} from './lib/large-policy.mjs';
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import {createHash,timingSafeEqual,randomUUID} from 'node:crypto';
import {hash} from './lib/integrity.mjs';
import {verifyRegistry,extendsRegistry,REGISTRY_LIMIT} from './lib/registry-format.mjs';
const [argDirectory,argPort]=process.argv.slice(2);
const directory=argDirectory||process.env.CELLCLOUD_NODE_DATA_DIR;
const port=Number(argPort||process.env.CELLCLOUD_NODE_PORT||5231),host=process.env.CELLCLOUD_NODE_BIND_HOST||'127.0.0.1';
const nodeId=Number(process.env.CELLCLOUD_NODE_ID||0),token=process.env.CELLCLOUD_NODE_TOKEN||'',quota=Number(process.env.CELLCLOUD_NODE_QUOTA_BYTES||1073741824);
if(!directory||!Number.isInteger(nodeId)||nodeId<0||nodeId>5||!Number.isSafeInteger(quota)||quota<131072)throw Error('INVALID_NODE_CONFIG');
if(!['127.0.0.1','localhost'].includes(host)&&token.length<32)throw Error('PUBLIC_NODE_REQUIRES_32_CHARACTER_TOKEN');
const manifests=path.join(directory,'manifests'),registry=path.join(directory,'registry');await fs.mkdir(manifests,{recursive:true});await fs.mkdir(registry,{recursive:true});
const ownershipSync=process.env.CELLCLOUD_ENABLE_OWNERSHIP_SYNC==='true',ownershipDirectory=path.join(directory,'ownership'),ownershipIndices=new Map();
const {verifyOwnershipState,extendsOwnership,saveOwnershipState,ownershipHead,OWNERSHIP_SYNC_LIMIT}=ownershipSync?await import('./lib/ownership-sync.mjs'):{};
const localOwnershipStorage={async manifest(id){if(!/^[a-f0-9]{64}$/.test(id))throw Error('INVALID_MANIFEST_ID');const bytes=await fs.readFile(path.join(manifests,id));if(hash(bytes)!==id)throw Error('MANIFEST_TAMPERED');return JSON.parse(bytes);}};
let used=0,files=0,manifestCount=0,registryCount=0;
for(const dir of [directory,manifests,registry])for(const name of await fs.readdir(dir))if(/^[a-f0-9]{64}$/.test(name)){const stat=await fs.stat(path.join(dir,name));if(stat.isFile()){used+=stat.size;if(dir===directory)files++;else if(dir===registry)registryCount++;else manifestCount++;}}
if(ownershipSync){await fs.mkdir(ownershipDirectory,{recursive:true});for(const name of await fs.readdir(ownershipDirectory)){if(!/^[a-z0-9-]{1,64}$/.test(name))continue;const bytes=await fs.readFile(path.join(ownershipDirectory,name));used+=bytes.length;try{const snapshot=JSON.parse(bytes);if(snapshot.instanceId!==name)throw Error('OWNERSHIP_NAMESPACE_MISMATCH');ownershipIndices.set(name,await verifyOwnershipState(snapshot,localOwnershipStorage));}catch{console.error('Ownership index unavailable until verified recovery node='+nodeId+' namespace='+name);}}}
let writes=Promise.resolve();
function json(res,data,status=200){res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'}).end(JSON.stringify(data));}
const server=http.createServer(async(req,res)=>{
  try{
    if(req.headers.origin){json(res,{error:'BROWSER_ACCESS_DENIED'},403);return;}
    if(token){const digest=v=>createHash('sha256').update(v).digest();if(!timingSafeEqual(digest(req.headers.authorization||''),digest('Bearer '+token))){json(res,{error:'UNAUTHORIZED'},401);return;}}
    if(req.method==='GET'&&req.url==='/health'){json(res,{id:nodeId,files,bytes:used,manifestCount,registryCount,quotaBytes:quota});return;}
    if(req.method==='GET'&&req.url==='/inventory'){const ids=(await fs.readdir(manifests)).filter(n=>/^[a-f0-9]{64}$/.test(n));if(ids.length>10000)throw Error('INVENTORY_LIMIT');json(res,{ids});return;}
    if(ownershipSync&&req.url.startsWith('/ownership/')){
      const headRequest=req.url.endsWith('/head'),id=req.url.slice(11,headRequest?-5:undefined);if(!/^[a-z0-9-]{1,64}$/.test(id))throw Error('INVALID_OWNERSHIP_NAMESPACE');const file=path.join(ownershipDirectory,id);
      if(headRequest){if(req.method!=='GET'){res.writeHead(405).end();return;}const book=ownershipIndices.get(id);if(!book){json(res,{error:'OWNERSHIP_INDEX_UNAVAILABLE'},404);return;}json(res,ownershipHead({version:1,domain:book.domain,instanceId:book.instanceId,records:book.records}));return;}
      if(req.method==='GET'){if(!ownershipIndices.has(id)){try{await fs.access(file);}catch(error){if(error.code==='ENOENT'){json(res,{error:'NOT_FOUND'},404);return;}throw error;}throw Error('OWNERSHIP_INDEX_UNVERIFIED');}res.setHeader('Content-Type','application/json');res.end(await fs.readFile(file));return;}
      if(req.method!=='PUT'){res.writeHead(405).end();return;}
      const chunks=[];let size=0;for await(const bytes of req){size+=bytes.length;if(size>OWNERSHIP_SYNC_LIMIT)throw Error('OWNERSHIP_STATE_TOO_LARGE');chunks.push(bytes);}
      const snapshot=JSON.parse(Buffer.concat(chunks));if(snapshot.instanceId!==id)throw Error('OWNERSHIP_NAMESPACE_MISMATCH');
      const operation=writes.then(async()=>{
        const book=await verifyOwnershipState(snapshot,localOwnershipStorage);
        let old=null,existing=0;try{const bytes=await fs.readFile(file);old=JSON.parse(bytes);existing=bytes.length;}catch(error){if(error.code!=='ENOENT')throw error;}
        if(old&&!extendsOwnership(old,snapshot))throw Error('OWNERSHIP_STATE_ROLLBACK');
        if(old&&JSON.stringify(old)===JSON.stringify(snapshot)){ownershipIndices.set(id,book);return;}
        if(!old&&ownershipIndices.size>=32)throw Error('OWNERSHIP_NAMESPACE_LIMIT');
        const bytes=Buffer.byteLength(JSON.stringify(snapshot));if(used-existing+bytes>quota)throw Error('NODE_QUOTA_EXCEEDED');
        await saveOwnershipState(file,snapshot);used+=bytes-existing;ownershipIndices.set(id,book);
      });writes=operation.catch(()=>{});await operation;console.log('Ownership state verified node='+nodeId+' records='+snapshot.records.length);json(res,{verified:true,records:snapshot.records.length});return;
    }
    if(req.url.startsWith('/registry/')){
      const owner=req.url.slice(10);if(!/^[a-f0-9]{64}$/.test(owner))throw Error('INVALID_REGISTRY_ID');const file=path.join(registry,owner);
      if(req.method==='GET'){res.setHeader('Content-Type','application/json');res.end(await fs.readFile(file));return;}
      if(req.method!=='PUT'){res.writeHead(405).end();return;}
      const chunks=[];let size=0;for await(const b of req){size+=b.length;if(size>REGISTRY_LIMIT)throw Error('REGISTRY_TOO_LARGE');chunks.push(b);}
      const bytes=Buffer.concat(chunks),next=JSON.parse(bytes.toString()),publicKey=next?.[0]?.publicKey,state=verifyRegistry(next,publicKey);
      if(!next.length||state.operatorId!==owner)throw Error('REGISTRY_OWNER_MISMATCH');
      const operation=writes.then(async()=>{
        let old=null,existing=0;
        try{const saved=await fs.readFile(file);existing=saved.length;try{old=JSON.parse(saved);verifyRegistry(old,publicKey);}catch{old=null;}}catch(e){if(e.code!=='ENOENT')throw e;}
        if(old&&!extendsRegistry(next,old,publicKey))throw Error('REGISTRY_STALE_OR_FORK');
        if(used-existing+bytes.length>quota)throw Error('NODE_QUOTA_EXCEEDED');
        const temporary=file+'.'+randomUUID()+'.tmp';try{await fs.writeFile(temporary,bytes);await fs.rename(temporary,file);}catch(e){await fs.unlink(temporary).catch(()=>{});throw e;}
        used+=bytes.length-existing;if(!existing)registryCount++;
      });writes=operation.catch(()=>{});await operation;res.end('stored');return;
    }
    const isManifest=req.url.startsWith('/manifests/'),digest=req.url.slice(isManifest?11:1);
    if(!/^[a-f0-9]{64}$/.test(digest)){json(res,{error:'INVALID_DIGEST'},400);return;}
    const file=path.join(isManifest?manifests:directory,digest),limit=isManifest?MANIFEST_LIMIT:131072;
    if(req.method==='PUT'){
      const chunks=[];let size=0;for await(const chunk of req){size+=chunk.length;if(size>limit)throw Error('TOO_LARGE');chunks.push(chunk);}
      const bytes=Buffer.concat(chunks);if(!isManifest&&bytes.length!==131072)throw Error('INVALID_CELL_SIZE');if(hash(bytes)!==digest)throw Error('HASH_MISMATCH');
      const operation=writes.then(async()=>{
        let existing=0;try{existing=(await fs.stat(file)).size;if(existing===bytes.length&&hash(await fs.readFile(file))===digest)return;}catch(e){if(e.code!=='ENOENT')throw e;}
        if(used-existing+bytes.length>quota)throw Error('NODE_QUOTA_EXCEEDED');
        const temp=file+'.'+randomUUID()+'.tmp';
        try{await fs.writeFile(temp,bytes);await fs.rename(temp,file);}catch(e){await fs.unlink(temp).catch(()=>{});throw e;}
        used+=bytes.length-existing;if(!existing){if(isManifest)manifestCount++;else files++;}
      });writes=operation.catch(()=>{});await operation;res.end('stored');
    }else if(req.method==='GET'){res.setHeader('Content-Type','application/octet-stream');res.end(await fs.readFile(file));}
    else res.writeHead(405).end();
  }catch(e){json(res,{error:e.message},e.code==='ENOENT'?404:e.message==='NODE_QUOTA_EXCEEDED'?507:400);}
});
server.listen(port,host,()=>{process.send?.({ready:true});if(!process.send)console.log('CellCloud node '+nodeId+' listening on '+host+':'+port);});
process.on('disconnect',()=>process.exit());
