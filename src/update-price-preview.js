import {recommendedTier,PILOT_UPLOAD_LIMIT,TIER_LIMITS} from './upload-policy.js';
import {updatePrice} from '../lab/lib/payment-intent.mjs';
export function simulateUpdatePrice(sizeBytes){
  if(!Number.isSafeInteger(sizeBytes)||sizeBytes<0||sizeBytes>PILOT_UPLOAD_LIMIT)return {simulated:true,paymentsEnabled:false,blocked:true,reason:'O tamanho está fora do intervalo de simulação (0–5 GiB).'};
  return {simulated:true,paymentsEnabled:false,blocked:false,operation:'UPDATE',thresholdBytes:100*1024*1024,priceKas:updatePrice(sizeBytes)};
}
// UX experiment only. Never authorizes billing or prepares a transaction.
export function updatePricePreview({app,wallet,receipts=[],sizeBytes}){
  const blocked=reason=>({simulated:true,paymentsEnabled:false,blocked:true,reason});
  if(!app?.ownershipVerified||wallet?.network!=='testnet-10'||wallet.publicKey!==app.author_pubkey)return blocked('Liga a carteira do autor para simular a atualização.');
  if(!Number.isSafeInteger(sizeBytes)||sizeBytes<0)return blocked('Seleciona o novo ficheiro para simular o preço.');
  if(sizeBytes>PILOT_UPLOAD_LIMIT)return blocked('O ficheiro excede o limite de transporte do piloto.');
  const versions=new Set([app.rootManifestId,...(app.history||[]).map(version=>version.deploymentId)]);
  const paid=receipts.filter(receipt=>versions.has(receipt.manifestId)&&receipt.state==='CONFIRMED'&&['MICRO','STANDARD','HEAVY','SUPER_HEAVY','ENTERPRISE','ENTERPRISE_PLUS'].includes(receipt.tier));
  if(!paid.length)return blocked('Falta um recibo confirmado desta publicação para determinar a capacidade paga.');
  const paidTier=paid.reduce((highest,receipt)=>TIER_LIMITS[receipt.tier]>TIER_LIMITS[highest]?receipt.tier:highest,paid[0].tier),newTier=recommendedTier(sizeBytes);
  return {simulated:true,paymentsEnabled:false,blocked:false,operation:'UPDATE',paidTier,newTier,kind:'update',priceKas:updatePrice(sizeBytes),capacityBytes:TIER_LIMITS[paidTier]};
}
