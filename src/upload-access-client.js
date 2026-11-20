// App shares WalletConnection through a React ref, not as a direct instance.
// Keep the ref and peer pinned across the asynchronous wallet prompt.
export async function authorizeWalletUpload({connectionRef,peer,origin,isCurrent=()=>true}){
 const connection=connectionRef?.current;
 if(!connection||typeof connection.current!=='function'||typeof connection.signPeerUpload!=='function')throw Error('UPLOAD_COMPATIBLE_TESTNET_WALLET_REQUIRED');
 const account=await connection.current();
 if(account.network!=='testnet-10'||!account.messageSigningSupported)throw Error('UPLOAD_COMPATIBLE_TESTNET_WALLET_REQUIRED');
 const current=()=>connectionRef.current===connection&&isCurrent()&&Boolean(peer?.socket);
 if(!current())throw Error('UPLOAD_WALLET_CHANGED');
 const expected={nodeId:peer.hello.nodeId,origin,address:account.address,author_pubkey:account.publicKey,policy:peer.hello.publicUploads};
 const challenge=await peer.request('uploadChallenge',{address:account.address,author_pubkey:account.publicKey});
 if(!current())throw Error('UPLOAD_WALLET_CHANGED');
 const proof=await connection.signPeerUpload(challenge,expected,{approved:true});
 if(!current())throw Error('UPLOAD_WALLET_CHANGED');
 const grant=await peer.request('uploadAuth',proof);
 if(!current())throw Error('UPLOAD_WALLET_CHANGED');
 if(grant?.authenticated!==true||grant.mode!=='wallet'||!Number.isSafeInteger(grant.expiresAt)||grant.expiresAt<=Date.now()||grant.expiresAt>Date.now()+62*60*1000)throw Error('INVALID_UPLOAD_SESSION');
 return {...account,uploadExpiresAt:grant.expiresAt};
}

// Grants stay in memory and belong to one wallet, provider and live socket.
// A stored peer identity is not an upload grant and must never replace one.
export function createUploadAccess({connectionRef,origin,isCurrent=()=>true,now=Date.now}){
 const grants=new WeakMap(),pending=new WeakMap();
 function valid(peer,account){const grant=grants.get(peer);return Boolean(peer?.socket&&peer.trusted&&isCurrent(peer)&&grant?.socket===peer.socket&&grant.connection===connectionRef.current&&grant.address===account?.address&&grant.publicKey===account?.publicKey&&account?.network==='testnet-10'&&(grant.private||grant.expiresAt>now()+5000));}
 async function ensure(peer,{force=false}={}){
  const connection=connectionRef.current,account=await connection?.current();
  if(account?.network!=='testnet-10'||!account.publicKey)throw Error('UPLOAD_COMPATIBLE_TESTNET_WALLET_REQUIRED');
  if(!peer?.trusted||!peer.socket||!isCurrent(peer))throw Error('UPLOAD_NODE_CONNECTION_REQUIRED');
  if(!force&&valid(peer,account))return account;
  if(!peer.hello?.publicUploads?.enabled)throw Error('PUBLIC_UPLOADS_DISABLED');
  if(pending.has(peer))return pending.get(peer);
  const promise=(async()=>{
   const result=await authorizeWalletUpload({connectionRef,peer,origin,isCurrent:()=>isCurrent(peer)});
   grants.set(peer,{socket:peer.socket,connection,address:result.address,publicKey:result.publicKey,expiresAt:result.uploadExpiresAt});return result;
  })();pending.set(peer,promise);
  try{return await promise;}finally{if(pending.get(peer)===promise)pending.delete(peer);}
 }
 return {ensure,valid,invalidate:peer=>{if(peer)grants.delete(peer);},privateGrant:(peer,account)=>grants.set(peer,{private:true,socket:peer.socket,connection:connectionRef.current,address:account.address,publicKey:account.publicKey}),
  async request(peer,operation,args,bytes){
   try{return await peer.request(operation,args,bytes);}catch(error){
    // These responses are emitted BEFORE the server executes the operation.
    // Never retry a timeout, ambiguous send, or other business/payment error.
    if(!['UPLOAD_SESSION_EXPIRED','UPLOAD_AUTHORIZATION_REQUIRED'].includes(error.message))throw error;
    grants.delete(peer);await ensure(peer);return peer.request(operation,args,bytes);
   }
  }
 };
}
