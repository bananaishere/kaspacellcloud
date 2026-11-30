import {nodeProfile} from './community-nodes.js';

export const REGISTRATIONS_URL='https://api.github.com/repos/bananaishere/Kaspa-CellCloud-Storage-Node/issues?state=open&per_page=100&sort=updated&direction=desc';
export const REGISTRATION_INTERVAL=120000;
export function registrationProfiles(issues){
 if(!Array.isArray(issues)||issues.length>100)throw Error('INVALID_NODE_REGISTRATIONS');
 const profiles=[],ids=new Set(),urls=new Set();let ignored=0;
 for(const issue of issues){
  if(issue?.pull_request||issue?.state!=='open'||typeof issue.title!=='string'||!issue.title.startsWith('[Testnet node] '))continue;
  try{
   if(typeof issue.body!=='string'||issue.body.length>16384)throw Error('REGISTRATION_LIMIT');
   const blocks=[...issue.body.matchAll(/^```json\s*\r?\n([\s\S]*?)^```\s*$/gm)];
   if(blocks.length!==1||blocks[0][1].length>4096)throw Error('INVALID_REGISTRATION_PROFILE');
   const profile=nodeProfile(JSON.parse(blocks[0][1]));
   if(ids.has(profile.nodeId)||urls.has(profile.url)){ignored++;continue;}
   ids.add(profile.nodeId);urls.add(profile.url);profiles.push(profile);
  }catch{ignored++;}
 }
 return {profiles,ignored,truncated:issues.length===100};
}
// Discovery data only: no account token, cookies, wallet or storage upload.
// Keep failures distinct from node availability and honour rate-limit backoff.
export function createRegistrationFeed({fetcher=fetch,now=Date.now}={}){
 let snapshot={profiles:[],ignored:0,truncated:false,checkedAt:0,error:''},nextAt=0,inflight=null;
 async function read(signal){
  try{
   const response=await fetcher(REGISTRATIONS_URL,{signal,credentials:'omit',headers:{Accept:'application/vnd.github+json'},cache:'no-store'});
   if(!response.ok){
    if(response.status===403||response.status===429){const retry=Number(response.headers.get('retry-after')),reset=Number(response.headers.get('x-ratelimit-reset'));nextAt=Math.max(nextAt,now()+REGISTRATION_INTERVAL,Number.isFinite(retry)?now()+Math.min(retry,3600)*1000:0,Number.isFinite(reset)?Math.min(reset*1000,now()+3600000):0);}
    throw Error('NODE_REGISTRATION_FEED_UNAVAILABLE');
   }
   const declared=Number(response.headers.get('content-length'));if(declared>2*1024**2)throw Error('REGISTRATION_FEED_LIMIT');
   const reader=response.body?.getReader();let text='';
   if(reader){const decode=new TextDecoder();try{while(true){const part=await reader.read();if(part.done)break;text+=decode.decode(part.value,{stream:true});if(text.length>2*1024**2){await reader.cancel();throw Error('REGISTRATION_FEED_LIMIT');}}text+=decode.decode();}finally{reader.releaseLock();}}
   else{text=await response.text();if(text.length>2*1024**2)throw Error('REGISTRATION_FEED_LIMIT');}
   snapshot={...registrationProfiles(JSON.parse(text)),checkedAt:now(),error:''};
  }catch(error){if(signal?.aborted)throw error;snapshot={...snapshot,error:'NODE_REGISTRATION_FEED_UNAVAILABLE'};}
  return snapshot;
 }
 return {async load({signal}={}){if(inflight)return inflight;if(now()<nextAt)return snapshot;nextAt=now()+REGISTRATION_INTERVAL;inflight=read(signal);try{return await inflight;}finally{inflight=null;}}};
}
