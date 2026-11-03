import {publicationSize} from '../lib/billing-policy.mjs';
import {PILOT_UPLOAD_LIMIT} from '../lib/upload-policy.mjs';
import {updateIntent,updatePrice} from '../lib/payment-intent.mjs';
import {sdk} from './payment.mjs';
export function updateBilling({manifest,manifestId,intent,address,apps,receipts}){
  const context=updateIntent(intent),app=apps.find(item=>item.id===context.appId);
  if(!app?.ownershipVerified||app.rootManifestId!==context.rootManifestId||app.current!==context.previousManifestId||app.revision+1!==context.revision||app.author_pubkey!==context.author_pubkey)throw Error('UPDATE_CURRENT_OWNER_AND_PARENT_REQUIRED');
  if(manifestId===app.current)throw Error('UPDATE_VERSION_UNCHANGED');
  if(manifest.author_pubkey!==app.author_pubkey||new sdk.Address(address).prefix!=='kaspatest'||sdk.payToAddressScript(address).toJSON().script!=='20'+app.author_pubkey+'ac')throw Error('UPDATE_OWNER_WALLET_REQUIRED');
  const versions=new Set(app.history.map(item=>item.deploymentId));
  if(!receipts.some(receipt=>versions.has(receipt.manifestId)&&receipt.state==='CONFIRMED'&&receipt.billing?.operation!=='UPDATE'&&receipt.address===address))throw Error('CONFIRMED_ORIGINAL_PAYMENT_REQUIRED');
  const sizeBytes=publicationSize(manifest);if(sizeBytes>PILOT_UPLOAD_LIMIT)throw Error('PUBLICATION_EXCEEDS_PILOT_BILLING_LIMIT');
  return {...context,sizeBytes,tier:'UPDATE',priceKas:updatePrice(sizeBytes)};
}
export async function requireUpdatePayment(body,submissions){
  if(body.operation!=='UPDATE')return;
  const receipt=submissions.receipts.find(item=>item.manifestId===body.manifestId&&item.billing?.operation==='UPDATE'&&['appId','rootManifestId','previousManifestId','revision','author_pubkey'].every(key=>item.billing[key]===body[key]));
  if(!receipt)throw Error('UPDATE_PAYMENT_REQUIRED');
  const checked=await submissions.status({transactionId:receipt.transactionId,force:true});
  if(checked.state!=='CONFIRMED'||checked.paymentConfirmed!==true||checked.verificationFresh!==true)throw Error('UPDATE_PAYMENT_NOT_CONFIRMED');
}
