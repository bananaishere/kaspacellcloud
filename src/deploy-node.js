// Try verified identities before asking for a wallet signature. Never change
// node after a publication has been staged: its receipt stays on that node.
export async function connectDeployNode({candidates,preferred,connect,sizeBytes=0}){
 const seen=new Set();let lastError;
 for(const candidate of (preferred?[preferred]:candidates.slice(0,16))){
  if(!candidate?.nodeId||seen.has(candidate.nodeId))continue;seen.add(candidate.nodeId);
  let peer;
  try{
   peer=await connect(candidate);
   if(!peer.trusted||peer.hello?.nodeId!==candidate.nodeId||peer.network!=='testnet-10')throw Error('NODE_IDENTITY_NOT_VERIFIED');
   if(!peer.hello.writesEnabled||!peer.hello.publicUploads?.enabled)throw Error('PUBLIC_UPLOADS_DISABLED');
   if(sizeBytes>peer.hello.publicUploads.maxFileBytes)throw Error('PUBLIC_UPLOAD_SIZE_LIMIT');
   return peer;
  }catch(error){peer?.close();lastError=error;}
 }
 throw lastError||Error('NO_PUBLIC_UPLOAD_NODE');
}
