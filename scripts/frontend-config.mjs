import {viewerBase} from '../viewer/policy.js';
import {relayEndpoint} from '../protocol/relay-address.js';
import {publicPeerUrl} from '../src/public-testnet.js';
export function frontendConfig(env=process.env){
  const privateLocalTestnetPreview=env.VITE_PRIVATE_LOCAL_TESTNET==='true';
  const communityTestnet=env.VITE_COMMUNITY_TESTNET==='true';
  const publicTestnet=!communityTestnet&&(env.VITE_PUBLIC_TESTNET==='true'||env.VERCEL_ENV==='production');
  if(communityTestnet&&privateLocalTestnetPreview)throw Error('COMMUNITY_AND_PRIVATE_PREVIEW_ARE_SEPARATE');
  if(privateLocalTestnetPreview&&(!env.VERCEL||env.VERCEL_ENV!=='preview'))throw Error('PRIVATE_LOCAL_TESTNET_PREVIEW_ONLY');
  if(publicTestnet&&privateLocalTestnetPreview)throw Error('PUBLIC_AND_LOCAL_PREVIEW_ARE_SEPARATE');
  if(privateLocalTestnetPreview&&env.VITE_VIEWER_URL&&env.VITE_VIEWER_URL!=='http://{site}.viewer.localhost:5192')throw Error('PRIVATE_LOCAL_VIEWER_TEMPLATE_REQUIRED');
  const origin=(value,name)=>{
    if(!value)return '';
    const url=new URL(value);
    if(url.pathname!=='/'||url.search||url.hash||url.username||url.password||!['http:','https:'].includes(url.protocol))throw Error(name+' must be an origin');
    if(env.VERCEL&&(url.protocol!=='https:'||url.hostname==='localhost'||url.hostname==='127.0.0.1'||url.hostname==='[::1]'||url.hostname.endsWith('.localhost')))throw Error('Public deployment requires HTTPS endpoints reachable by visitors');
    return url.origin;
  };
  const apiBase=publicTestnet?'':origin(env.VITE_API_URL||env.CELLCLOUD_PUBLIC_API_URL,'VITE_API_URL');
  if(communityTestnet&&(apiBase||env.VITE_GATEWAY_URL))throw Error('COMMUNITY_ONBOARDING_HAS_NO_LEGACY_API');
  if(!publicTestnet&&env.VITE_API_URL&&env.CELLCLOUD_PUBLIC_API_URL&&apiBase!==origin(env.CELLCLOUD_PUBLIC_API_URL,'CELLCLOUD_PUBLIC_API_URL'))throw Error('Conflicting API origins');
  const template=privateLocalTestnetPreview?'http://{site}.viewer.localhost:5192':env.VITE_VIEWER_URL;
  const viewer=template?viewerBase(template,env.VERCEL?'https://'+(env.VERCEL_PROJECT_PRODUCTION_URL||'cellcloud-app.invalid'):'http://127.0.0.1:5191',{privateLocalTestnetPreview}):'';
  if(env.VERCEL&&viewer&&!privateLocalTestnetPreview&&new URL(viewer.replace('{site}','tn10-'+'0'.repeat(32))).hostname.endsWith('.localhost'))throw Error('Public deployment requires HTTPS endpoints reachable by visitors');
  const testnetRelays=(env.VITE_TESTNET_RELAYS||'').split(',').map(value=>value.trim()).filter(Boolean).map(value=>{
    const endpoint=relayEndpoint(value,{secureContext:true}).url;
    publicPeerUrl('wss://'+new URL(endpoint).host+'/peer');
    return endpoint;
  });
  if(testnetRelays.length>3||new Set(testnetRelays).size!==testnetRelays.length)throw Error('INVALID_TESTNET_RELAYS');
  return {apiBase,gatewayBase:publicTestnet?'':origin(env.VITE_GATEWAY_URL,'VITE_GATEWAY_URL'),...(testnetRelays.length?{testnetRelays}:{}),...(viewer?{viewerBase:viewer}:{}),...(privateLocalTestnetPreview?{privateLocalTestnetPreview:true}:{}),...(communityTestnet?{communityTestnet:true}:{}),...(publicTestnet?{publicTestnet:true}:{})};
}
