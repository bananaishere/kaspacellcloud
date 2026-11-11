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
 await peer.request('uploadAuth',proof);
 if(!current())throw Error('UPLOAD_WALLET_CHANGED');
 return account;
}
