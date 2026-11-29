import {schnorr} from '@noble/curves/secp256k1.js';
import {blake2b} from '@noble/hashes/blake2.js';
import {hexToBytes} from '@noble/hashes/utils.js';
import {canonicalJson,isDigest,utf8} from './integrity.js';

export function showcaseConsentMessage(entry,issuedAt){
 if(!Number.isSafeInteger(issuedAt)||issuedAt<1||entry.network!=='testnet-10'||
   !['app','files'].includes(entry.kind)||!isDigest(entry.rootManifestId)||!isDigest(entry.manifestId)||
   typeof entry.url!=='string'||entry.url.length>6500)throw Error('INVALID_SHOWCASE_CONSENT');
 return 'Kaspa CellCloud: list this public deployment in the Showcase. No payment.\n'+canonicalJson({
  kind:entry.kind,network:entry.network,root:entry.rootManifestId,revision:entry.manifestId,link:entry.url,issuedAt,
 });
}

export function verifyShowcaseConsent(entry,author,submittedAt){
 const {issuedAt,signature}=entry.consent??{};
 if(!isDigest(author)||typeof signature!=='string'||!/^[a-f0-9]{128}$/.test(signature))throw Error('SHOWCASE_CONSENT_REQUIRED');
 const message=showcaseConsentMessage(entry,issuedAt);
 if(!Number.isFinite(submittedAt)||issuedAt>submittedAt+60000||submittedAt-issuedAt>20*60000)throw Error('SHOWCASE_CONSENT_EXPIRED');
 const digest=blake2b(utf8(message),{dkLen:32,key:utf8('PersonalMessageSigningHash')});
 if(!schnorr.verify(hexToBytes(signature),digest,hexToBytes(author)))throw Error('INVALID_SHOWCASE_CONSENT');
}
