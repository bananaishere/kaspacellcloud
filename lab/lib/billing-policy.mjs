import {recommendedTier,PILOT_UPLOAD_LIMIT} from './upload-policy.mjs';
export function publicationSize(manifest){
  if(!Array.isArray(manifest?.files)||!manifest.files.length&&!manifest.originalArchive||manifest.files.length>1000)throw Error('INVALID_BILLING_MANIFEST');
  let contentBytes=0;
  for(const file of manifest.files){if(!Number.isSafeInteger(file.length)||file.length<0)throw Error('INVALID_BILLING_LENGTH');contentBytes+=file.length;if(!Number.isSafeInteger(contentBytes))throw Error('INVALID_BILLING_LENGTH');}
  const uploadBytes=manifest.uploadBytes??contentBytes;
  if(!Number.isSafeInteger(uploadBytes)||uploadBytes<0)throw Error('INVALID_BILLING_UPLOAD_LENGTH');
  const archiveBytes=manifest.originalArchive?.length??0;if(!Number.isSafeInteger(archiveBytes)||archiveBytes<0)throw Error('INVALID_BILLING_ARCHIVE_LENGTH');
  return Math.max(contentBytes,uploadBytes,archiveBytes);
}
export function publicationBilling(manifest,requestedTier){
  if(requestedTier==='UPDATE')throw Error('UPDATE_PAYMENT_DISABLED_UNTIL_OWNERSHIP_IS_IMPLEMENTED');
  const sizeBytes=publicationSize(manifest),tier=recommendedTier(sizeBytes);
  if(!tier||sizeBytes>PILOT_UPLOAD_LIMIT)throw Error('PUBLICATION_EXCEEDS_PILOT_BILLING_LIMIT');
  if(requestedTier!==tier)throw Error('TIER_DOES_NOT_MATCH_MANIFEST: '+tier);
  return {operation:'PUBLISH',sizeBytes,tier};
}
