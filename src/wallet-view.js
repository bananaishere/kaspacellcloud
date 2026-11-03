export function walletView(service,wallet,{publicOnly=false}={}){
 if(!service)return service;
 const owner=wallet?.network==='testnet-10'&&/^[a-f0-9]{64}$/.test(wallet?.publicKey||'')?wallet.publicKey:null;
 const deployments=(service.deployments||[]).filter(d=>owner&&d.author_pubkey===owner&&(!publicOnly||d.mode!=='vault'));
 const ids=new Set(deployments.map(d=>d.id));
 return {...service,deployments,apps:(service.apps||[]).filter(a=>owner&&a.ownershipVerified&&a.author_pubkey===owner&&ids.has(a.current))};
}
export function walletReceipts(receipts,wallet){return wallet?.network==='testnet-10'&&wallet.address?receipts.filter(r=>r.address===wallet.address):[];}
