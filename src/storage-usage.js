import {walletView} from './wallet-view.js';
export function formatBytes(bytes){if(bytes===null||bytes===undefined)return '—';const units=['B','KiB','MiB','GiB'];let value=bytes,index=0;while(value>=1024&&index<3){value/=1024;index++;}return value.toLocaleString(undefined,{maximumFractionDigits:2})+' '+units[index];}
function size(publication){if(Number.isSafeInteger(publication.sizeBytes)&&publication.sizeBytes>=0)return publication.sizeBytes;return null;}
function summarize(deployments,apps){
 const unique=new Map(deployments.map(d=>[d.id,d])),current=new Set(apps.map(a=>a.current)),history=new Set(apps.flatMap(a=>a.history?.map(v=>v.deploymentId)||[]));
 const result={total:0,publicBytes:0,privateBytes:0,current:0,previous:0,other:0,versions:unique.size,unknown:0};
 for(const [id,d] of unique){const bytes=size(d);if(bytes===null){result.unknown++;continue;}result.total+=bytes;result[d.mode==='vault'?'privateBytes':'publicBytes']+=bytes;result[current.has(id)?'current':history.has(id)?'previous':'other']+=bytes;}
 return result;
}
export function storageUsage(service,wallet){const own=walletView(service,wallet)||{deployments:[],apps:[]};return summarize(own.deployments,own.apps);}
export function appUsage(app,deployments){const ids=new Set([app.current,...(app.history||[]).map(v=>v.deploymentId)]);return summarize(deployments.filter(d=>ids.has(d.id)),[app]);}
