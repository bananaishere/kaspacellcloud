// This script only checks RPC read methods. It never submits a transaction.
import {ReadOnlyKaspaRpc} from '../lab/kaspa/rpc.mjs';
import {TestnetBroadcastRpc} from '../lab/kaspa/broadcast-rpc.mjs';
const readOnly=new ReadOnlyKaspaRpc({url:process.env.CELLCLOUD_KASPA_RPC_URL||''}),tracking=new TestnetBroadcastRpc({readOnly});
try{const anchor=await tracking.checkpoint(),proof=await tracking.acceptance(anchor,'00'.repeat(32));console.log(JSON.stringify({networkId:'testnet-10',anchor,trackingSupported:true,probeAccepted:proof.accepted,broadcastEnabled:false}));}
finally{await readOnly.close();}
