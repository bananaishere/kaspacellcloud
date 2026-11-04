// Node compatibility adapter. The byte-identical codec also runs in Web Workers.
import {encode as encodeBytes,decode as decodeBytes} from '../../protocol/codec.js';
export {CELL,K,N,invert} from '../../protocol/codec.js';
const buffer=bytes=>Buffer.from(bytes.buffer,bytes.byteOffset,bytes.byteLength);
export const encode=data=>encodeBytes(data).map(buffer);
export const decode=(available,length)=>buffer(decodeBytes(available,length));
