import {validateManifest} from '../protocol/manifest.js';
import {NETWORKS} from '../protocol/network.js';
import {recommendedTier} from './upload-policy.js';
import {verifyPaymentReview,verifySignedReview} from './wallet-verifier.js';

export function verifyRecoveredReceipt(restored,record,wallet){
 const metadata=validateManifest(restored.manifest,record.id);
 if(restored.address!==record.address||record.address!==wallet?.address||record.network!==wallet?.network||restored.manifest.author_pubkey!==wallet?.publicKey)throw Error('WALLET_CHANGED');
 if(!['STAGED','SIGNED','CONFIRMED'].includes(restored.state))throw Error('INVALID_RECOVERED_STATE');
 const expected={address:record.address,manifestId:record.id,sizeBytes:metadata.sizeBytes,tier:recommendedTier(metadata.sizeBytes),treasuryAddress:NETWORKS[record.network].treasury,poolAddress:NETWORKS[record.network].pool};
 if(restored.plan){
  // Expiry protects NEW approvals/submissions, not read-only history. Validate
  // historical transaction fields with a temporary clock window; never return
  // or persist that window as authority to submit or ask for another signature.
  const historical=restored.state==='CONFIRMED'||Boolean(restored.submissionIntentAt);
  verifyPaymentReview(historical?{...restored.plan,expiresAt:Date.now()+120000}:restored.plan,expected);
  verifySignedReview(restored.plan.unsignedJson,restored.signedJson);
  if(restored.transactionId!==restored.plan.transactionId)throw Error('TRANSACTION_ID_CHANGED');
 }else if(restored.state!=='STAGED')throw Error('SIGNED_PAYMENT_REQUIRED');
 return {metadata,expected};
}
