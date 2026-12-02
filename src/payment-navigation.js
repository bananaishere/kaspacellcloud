import {verifyPaymentReview} from './wallet-verifier.js';
export const DISTINCT_PAYMENT_MESSAGE='O pagador, a tesouraria e o pool precisam de endereços diferentes. Seleciona outra conta testnet-10 na carteira e inicia um novo Deploy com essa conta.';
export function paymentAddressConflict(address,config){
  if(!address||!config)return '';
  if(address===config.treasuryAddress)return 'A conta ligada é a tesouraria que recebe os 10%. '+DISTINCT_PAYMENT_MESSAGE;
  if(address===config.poolAddress)return 'A conta ligada é o pool que recebe os 90%. '+DISTINCT_PAYMENT_MESSAGE;
  return '';
}
export async function prepareLinkedPayment({connection,request,publication,config,updateIntent}){
  if(!publication||!config?.rpcConfigured||!config.destinationsConfigured)throw Error('TESTNET_REVIEW_NOT_READY');
  const current=await connection.current();if(current.network!=='testnet-10')throw Error('TESTNET_WALLET_REQUIRED');
  const conflict=paymentAddressConflict(current.address,config);if(conflict)throw Error(conflict);
  if(updateIntent&&!config.updatePaymentsEnabled)throw Error('UPDATE_PAYMENT_DISABLED');
  const expected={address:current.address,manifestId:publication.id,tier:updateIntent?'UPDATE':publication.recommendedTier,sizeBytes:publication.sizeBytes,treasuryAddress:config.treasuryAddress,poolAddress:config.poolAddress,...(updateIntent?{updateIntent}:{})};
  const plan=await request('kaspa/prepare',expected),fresh=await connection.current();
  if(fresh.address!==current.address||fresh.network!=='testnet-10')throw Error('A carteira mudou.');
  verifyPaymentReview(plan,expected);return {plan,expected};
}
export function confirmedGatewayUrl(receipt,publications,now=Date.now(),gatewayBase=globalThis.window?.CELLCLOUD_CONFIG?.gatewayBase||''){
  if(receipt?.state!=='CONFIRMED'||receipt.paymentConfirmed!==true||receipt.verificationFresh!==true||!Number.isFinite(receipt.checkedAt)||now-receipt.checkedAt>30000||receipt.checkedAt>now+1000)return null;
  const publication=publications?.find(item=>item.id===receipt.manifestId);if(!/^[a-f0-9]{64}$/.test(publication?.id||''))return null;
  try{
    const url=new URL(publication.url);if(!['http:','https:'].includes(url.protocol)||url.username||url.password||url.search||url.hash)return null;
    if(gatewayBase){const base=new URL(gatewayBase);if(base.protocol==='https:'&&base.pathname==='/'&&!base.search&&!base.hash&&!base.username&&!base.password&&url.origin===base.origin&&url.pathname==='/gateway/'+publication.id.slice(0,32)+'/')return url.href;}
    if(url.pathname!=='/'||url.hostname.split('.')[0]!==publication.id.slice(0,32))return null;return url.href;
  }catch{return null;}
}
