export const TIER_LIMITS = Object.freeze({MICRO:5*1024*1024,STANDARD:50*1024*1024,HEAVY:500*1024*1024,UPDATE:500*1024*1024});
// Hard bound for both the uploaded file and total expanded ZIP content.
export const PILOT_UPLOAD_LIMIT = TIER_LIMITS.HEAVY;
export const UPLOAD_TIMEOUT_MS = 30*60*1000;
export function recommendedTier(bytes){
  if(!Number.isSafeInteger(bytes)||bytes<0)return null;
  return ['MICRO','STANDARD','HEAVY'].find(tier=>bytes<=TIER_LIMITS[tier])||null;
}
export function tierAfterUpload(tier,bytes){
  const recommended=recommendedTier(bytes);
  return tier!=='UPDATE'&&recommended?recommended:tier;
}
export function uploadValidation(bytes,tier,serverLimit=PILOT_UPLOAD_LIMIT){
  const limit=TIER_LIMITS[tier];
  const invalid=!Number.isSafeInteger(bytes)||bytes<0||limit===undefined;
  const operationalLimit=Number.isSafeInteger(serverLimit)&&serverLimit>0?Math.min(serverLimit,PILOT_UPLOAD_LIMIT):PILOT_UPLOAD_LIMIT;
  return {blocked:invalid||bytes>limit||bytes>operationalLimit,excessBytes:invalid?0:Math.max(0,bytes-limit),recommended:recommendedTier(bytes),operationalLimit,transportExceeded:bytes>operationalLimit};
}
