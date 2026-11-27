// Try verified identities before asking for a wallet signature. Never change
// node after a publication has been staged: its receipt stays on that node.
export async function connectDeployNode({candidates,preferred,connect,sizeBytes=0,vault=false}){
 const seen=new Set();let lastError,isReadOnly=false,sizeLimited=false;
 for(const candidate of (preferred?[preferred]:candidates.slice(0,16))){
  if(!candidate?.nodeId||seen.has(candidate.nodeId))continue;seen.add(candidate.nodeId);
  let peer;
  try{
   peer=await connect(candidate);
   if(!peer.trusted||peer.hello?.nodeId!==candidate.nodeId||peer.network!=='testnet-10')throw Error('NODE_IDENTITY_NOT_VERIFIED');
   if(!peer.hello.writesEnabled||!peer.hello.publicUploads?.enabled)throw Error('PUBLIC_UPLOADS_DISABLED');
   if(vault&&peer.hello.vaultVersion!==1)throw Error('NO_VAULT_UPLOAD_NODE');
   if(sizeBytes>peer.hello.publicUploads.maxFileBytes)throw Error('PUBLIC_UPLOAD_SIZE_LIMIT');
   return peer;
  }catch(error){
   peer?.close();lastError=error;
   isReadOnly||=error.message==='PUBLIC_UPLOADS_DISABLED';
   sizeLimited||=error.message==='PUBLIC_UPLOAD_SIZE_LIMIT';
  }
 }
 if(!preferred&&sizeLimited)throw Error('PUBLIC_UPLOAD_SIZE_LIMIT');
 if(vault)throw Error('NO_VAULT_UPLOAD_NODE');
 if(!preferred&&isReadOnly)throw Error('NO_PUBLIC_UPLOAD_NODE');
 throw lastError||Error('NO_PUBLIC_UPLOAD_NODE');
}
