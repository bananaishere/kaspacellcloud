export function frontendConfig(env=process.env){
  const origin=(value,name)=>{
    if(!value)return '';
    const url=new URL(value);
    if(url.pathname!=='/'||url.search||url.hash||url.username||url.password||!['http:','https:'].includes(url.protocol))throw Error(name+' must be an origin');
    if(env.VERCEL&&(url.protocol!=='https:'||url.hostname==='localhost'||url.hostname==='127.0.0.1'||url.hostname==='[::1]'||url.hostname.endsWith('.localhost')))throw Error('Public deployment requires HTTPS endpoints reachable by visitors');
    return url.origin;
  };
  const apiBase=origin(env.VITE_API_URL||env.CELLCLOUD_PUBLIC_API_URL,'VITE_API_URL');
  if(env.VITE_API_URL&&env.CELLCLOUD_PUBLIC_API_URL&&apiBase!==origin(env.CELLCLOUD_PUBLIC_API_URL,'CELLCLOUD_PUBLIC_API_URL'))throw Error('Conflicting API origins');
  return {apiBase,gatewayBase:origin(env.VITE_GATEWAY_URL,'VITE_GATEWAY_URL')};
}
