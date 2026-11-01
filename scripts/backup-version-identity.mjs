// Local-only backup. Never print key material or return it through an HTTP endpoint.
import fs from 'node:fs/promises';
import path from 'node:path';
import {createPrivateKey,createPublicKey} from 'node:crypto';
import {operatorId} from '../lab/lib/registry-format.mjs';
const root=path.resolve(import.meta.dirname,'..'),input=process.env.CELLCLOUD_VERSION_IDENTITY_FILE||path.join(root,'lab/.local/network-lab/coordinator/version-identity.private.json');
const identity=JSON.parse(await fs.readFile(input,'utf8')),key=createPrivateKey(identity.privateKey),publicKey=createPublicKey(key).export({type:'spki',format:'der'}).toString('base64');
if(publicKey!==identity.publicKey)throw Error('IDENTITY_MISMATCH');
const destination=path.join(root,'.local/backups','version-identity-'+Date.now()+'.private.json');await fs.mkdir(path.dirname(destination),{recursive:true});await fs.writeFile(destination,JSON.stringify(identity),{mode:0o600,flag:'wx'});
console.log('Backup local criado: '+destination);console.log('Identificador público do operador: '+operatorId(publicKey));
