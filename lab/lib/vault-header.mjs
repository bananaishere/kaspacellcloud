import {readVaultHeader,VAULT_FILE} from './vault-format.mjs';
export async function storedVaultHeader(storage,id){
 const manifest=await storage.manifest(id);
 if(manifest.mode!=='vault'||manifest.files.length!==1||manifest.files[0].name!==VAULT_FILE||!manifest.files[0].stripes?.length)throw Error('VAULT_NOT_FOUND');
 const {header}=readVaultHeader(await storage.stripe(manifest.files[0].stripes[0]));
 if(header.owner!==manifest.author_pubkey)throw Error('VAULT_OWNER_MISMATCH');
 return header;
}
