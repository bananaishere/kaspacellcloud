import {viewerBase} from '../viewer/policy.js';
import {cloudflareViewerBase} from '../viewer/cloudflare.mjs';
export function frontendConfig(env=process.env){
  const cloudflareBuild=env.WORKERS_CI==='1'||env.CF_PAGES==='1';
  const privateLocalTestnetPreview=env.VITE_PRIVATE_LOCAL_TESTNET==='true';
  const communityTestnet=env.VITE_COMMUNITY_TESTNET==='true';
  const publicTestnet=!communityTestnet&&(env.VITE_PUBLIC_TESTNET==='true'||cloudflareBuild);
  const payDemo=!communityTestnet&&!publicTestnet&&env.VITE_PAY_DEMO==='true';
  const payCheckout=!communityTestnet&&(publicTestnet||env.VITE_PAY_CHECKOUT==='true');
  if(communityTestnet&&privateLocalTestnetPreview)throw Error('COMMUNITY_AND_PRIVATE_PREVIEW_ARE_SEPARATE');
  if(publicTestnet&&privateLocalTestnetPreview)throw Error('PUBLIC_AND_LOCAL_PREVIEW_ARE_SEPARATE');
  if(privateLocalTestnetPreview&&env.VITE_VIEWER_URL&&env.VITE_VIEWER_URL!=='http://{site}.viewer.localhost:5192')throw Error('PRIVATE_LOCAL_VIEWER_TEMPLATE_REQUIRED');
  const origin=(value,name)=>{
    if(!value)return '';
    const url=new URL(value);
    if(url.pathname!=='/'||url.search||url.hash||url.username||url.password||!['http:','https:'].includes(url.protocol))throw Error(name+' must be an origin');
    if(cloudflareBuild&&(url.protocol!=='https:'||url.hostname==='localhost'||url.hostname==='127.0.0.1'||url.hostname==='[::1]'||url.hostname.endsWith('.localhost')))throw Error('Public deployment requires HTTPS endpoints reachable by visitors');
    return url.origin;
  };
  const apiBase=publicTestnet?'':origin(env.VITE_API_URL||env.CELLCLOUD_PUBLIC_API_URL,'VITE_API_URL');
  if(communityTestnet&&(apiBase||env.VITE_GATEWAY_URL))throw Error('COMMUNITY_ONBOARDING_HAS_NO_LEGACY_API');
  if(!publicTestnet&&env.VITE_API_URL&&env.CELLCLOUD_PUBLIC_API_URL&&apiBase!==origin(env.CELLCLOUD_PUBLIC_API_URL,'CELLCLOUD_PUBLIC_API_URL'))throw Error('Conflicting API origins');
  const template=privateLocalTestnetPreview?'http://{site}.viewer.localhost:5192':
    env.VITE_VIEWER_URL??(cloudflareBuild&&publicTestnet?cloudflareViewerBase:'');
  const viewer=template?viewerBase(template,cloudflareBuild?'https://kaspacell.cloud':'http://127.0.0.1:5191',{privateLocalTestnetPreview}):'';
  if(cloudflareBuild&&viewer&&!privateLocalTestnetPreview&&new URL(viewer.replace('{site}','tn10-'+'0'.repeat(32))).hostname.endsWith('.localhost'))throw Error('Public deployment requires HTTPS endpoints reachable by visitors');
  const shortLinks=publicTestnet&&(env.VITE_SHORT_LINKS??String(cloudflareBuild))==='true';
  return {apiBase,gatewayBase:publicTestnet?'':origin(env.VITE_GATEWAY_URL,'VITE_GATEWAY_URL'),...(viewer?{viewerBase:viewer}:{}),...(shortLinks?{shortLinks:true}:{}),...(privateLocalTestnetPreview?{privateLocalTestnetPreview:true}:{}),...(communityTestnet?{communityTestnet:true}:{}),...(publicTestnet?{publicTestnet:true}:{}),...(payDemo?{payDemo:true}:{}),...(payCheckout?{payCheckout:true}:{})};
}
