import {readVaultHeader,VAULT_FILE} from './vault-format.mjs';
// The first vault uploads omitted mode from their immutable manifests. Recognise
// only the reserved single-file shape; callers must verify its header and owner.
export function isVaultManifest(manifest){return manifest.mode==='vault'||!manifest.mode&&manifest.files?.length===1&&manifest.files[0].name===VAULT_FILE;}
export async function storedVaultHeader(storage,id){
 const manifest=await storage.manifest(id);
 if(!isVaultManifest(manifest)||manifest.files.length!==1||manifest.files[0].name!==VAULT_FILE||!manifest.files[0].stripes?.length)throw Error('VAULT_NOT_FOUND');
 const {header}=readVaultHeader(await storage.stripe(manifest.files[0].stripes[0]));
 if(header.owner!==manifest.author_pubkey)throw Error('VAULT_OWNER_MISMATCH');
 return header;
}
