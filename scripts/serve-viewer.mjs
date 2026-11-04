import path from 'node:path';
import {startViewerServer} from '../viewer/server.mjs';
const port=Number(process.env.CELLCLOUD_VIEWER_PORT||5192);
const server=await startViewerServer({root:path.resolve(import.meta.dirname,'../dist/viewer'),port});
console.log('Isolated P2P viewer: http://{site}.viewer.localhost:'+server.port+'/_viewer/');
const close=()=>server.close().then(()=>process.exit());process.on('SIGTERM',close);process.on('SIGINT',close);process.on('disconnect',close);
