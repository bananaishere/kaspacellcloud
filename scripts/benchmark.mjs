import fs from 'node:fs/promises';
import path from 'node:path';
import {randomBytes} from 'node:crypto';
import {Cluster} from '../lab/lib/cluster.mjs';
import {Storage} from '../lab/lib/storage.mjs';
import {hash} from '../lab/lib/integrity.mjs';
const root=path.resolve(import.meta.dirname,'../lab/.local/benchmark-50mib'),cluster=new Cluster(path.join(root,'nodes'),5511),storage=new Storage(cluster,path.join(root,'manifests'));
await cluster.startAll();
try{
  let original=randomBytes(50*1024*1024);const expected=hash(original),start=performance.now();
  const {id}=await storage.publish({'payload.bin':original});original=null;const publishedAt=performance.now();
  for(let i=0;i<4;i++)await cluster.stop(i);
  const output=await storage.read(id,'payload.bin');if(hash(output)!==expected)throw Error('BENCHMARK_HASH_MISMATCH');
  const result={passed:true,bytes:output.length,sha256:expected,offlineNodes:4,totalNodes:6,publishMilliseconds:Math.round(publishedAt-start),recoveryMilliseconds:Math.round(performance.now()-publishedAt)};
  await fs.writeFile(path.join(root,'result.json'),JSON.stringify(result,null,2));console.log(JSON.stringify(result,null,2));
}finally{await cluster.close();}
