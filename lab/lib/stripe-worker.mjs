import {parentPort} from 'node:worker_threads';
import {encode} from './codec.mjs';
import {hash,merkle} from './integrity.mjs';
parentPort.on('message',bytes=>{try{const shards=encode(Buffer.from(bytes)),digests=shards.map(hash);parentPort.postMessage({shards,digests,root:merkle(digests)});}catch(error){parentPort.postMessage({error:error.message});}});
