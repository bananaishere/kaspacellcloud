// Read-only connectivity check. No wallet, private keys or transaction submission.
import fs from 'node:fs/promises';
import path from 'node:path';
import {sdk} from '../lab/kaspa/payment.mjs';
import {ReadOnlyKaspaRpc,deadline} from '../lab/kaspa/rpc.mjs';
const resolver=new sdk.Resolver();let rpc,resolutionFinished=false;
try{
  const url=process.env.CELLCLOUD_KASPA_RPC_URL||await deadline(resolver.getUrl(sdk.Encoding.Borsh,'testnet-10'));
  resolutionFinished=true;
  rpc=new ReadOnlyKaspaRpc({url});const status=await rpc.status();
  const destination=path.resolve(import.meta.dirname,'../.local/testnet-rpc.json');
  await fs.mkdir(path.dirname(destination),{recursive:true});await fs.writeFile(destination,JSON.stringify({url,status,checkedAt:new Date().toISOString()},null,2));
  console.log(JSON.stringify({url,...status,saved:destination}));
}catch(error){console.error('Verificação RPC falhou: '+error.message);process.exitCode=1;
}finally{if(rpc)await rpc.close();if(resolutionFinished)resolver.free();}
// A timed-out SDK resolver has no cancellation API; do not free a borrowed WASM object.
if(!resolutionFinished)process.exit(1);
