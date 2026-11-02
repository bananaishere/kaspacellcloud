// Dedicated test data and signature domain for the canonical Vercel frontend.
// Never change the signing domain of an existing local ownership journal.
import path from 'node:path';
const root=path.resolve(import.meta.dirname,'..');
Object.assign(process.env,{
  CELLCLOUD_API_PORT:'6170',CELLCLOUD_GATEWAY_PORT:'6171',CELLCLOUD_GATEWAY_PUBLIC_PORT:'6171',CELLCLOUD_NODE_BASE_PORT:'6181',
  CELLCLOUD_DATA_DIR:path.join(root,'.local/vercel-lab'),CELLCLOUD_NODES_FILE:'',CELLCLOUD_BIND_HOST:'127.0.0.1',
  CELLCLOUD_GATEWAY_DOMAIN:'localhost',CELLCLOUD_GATEWAY_SCHEME:'http',CELLCLOUD_ACCESS_TOKEN:'',
  CELLCLOUD_ALLOWED_ORIGINS:'https://kaspacellcloud.vercel.app',
  CELLCLOUD_ENABLE_EXPERIMENTAL_OWNERSHIP:'true',CELLCLOUD_ENABLE_OWNED_ALIASES:'true',
  CELLCLOUD_OWNERSHIP_DOMAIN:'https://kaspacellcloud.vercel.app',CELLCLOUD_ENABLE_TESTNET_BROADCAST:'false',CELLCLOUD_REPAIR_INTERVAL_MS:'30000'
});
await import('../lab/server.mjs');
