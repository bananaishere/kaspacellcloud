export const ORIGINAL_PAYMENT_REQUIRED='Esta publicação tem autoria, mas falta o pagamento inicial. Conclui esse pagamento antes de fazer UPDATE. O tipo de ficheiro não altera esta regra.';
export function updatePaymentAccess(app,wallet,receipts=[]){
  if(!app?.ownershipVerified||wallet?.network!=='testnet-10'||wallet.publicKey!==app.author_pubkey||!wallet.address)return {blocked:true,reason:'Liga a carteira do autor para atualizar esta publicação.'};
  const versions=new Set([app.rootManifestId,...(app.history||[]).map(item=>item.deploymentId)]);
  const originals=receipts.filter(item=>versions.has(item.manifestId)&&item.billing?.operation!=='UPDATE');
  const own=originals.filter(item=>item.address===wallet.address);
  if(own.some(item=>item.state==='CONFIRMED'))return {blocked:false};
  if(own.length)return {blocked:true,reason:'Já existe um pagamento inicial registado. Retoma a verificação do recibo; não pagues novamente.',receipt:own[0],action:'track'};
  if(originals.length)return {blocked:true,reason:'O pagamento inicial está associado a outra conta. Liga a conta que fez esse pagamento antes de atualizar.'};
  return {blocked:true,reason:ORIGINAL_PAYMENT_REQUIRED,action:'review'};
}
// A separate PUBLISH draft: never turn the saved UPDATE into a new payment.
export function originalPaymentDraft(app,service,access,now=Date.now()){
  const id=access.receipt?.manifestId||app.rootManifestId;
  const publication=service?.deployments?.find(item=>item.id===id&&item.author_pubkey===app.author_pubkey);
  if(!publication)throw Error('A publicação original não está disponível neste serviço.');
  return {id,name:app.name.slice(0,80),fileName:publication.files.map(item=>item.name).join(', ').slice(0,240),author:app.author_pubkey,appId:null,createdAt:now,paymentRequired:true,ownershipRequired:false};
}
