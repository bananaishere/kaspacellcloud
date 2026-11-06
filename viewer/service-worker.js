import {readBundle,activeBundle} from './cache.js';
import {prepareBundle,serveResource} from './resources.js';
import {verifyViewerOrigin,parseViewerLink,navigationPath} from './policy.js';
let prepared,preparedId,navigation;
self.addEventListener('install',event=>event.waitUntil(self.skipWaiting()));
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
async function publication(){
 const active=await activeBundle();if(!active)throw Error('VIEWER_CACHE_EMPTY');verifyViewerOrigin(self.location.hostname,active.network,active.application?.rootManifestId||active.id,Boolean(active.application));
 if(!prepared||preparedId!==active.id){preparedId=active.id;prepared=readBundle(active.network,active.id).then(record=>prepareBundle(record,active.network,active.id)).catch(error=>{prepared=null;throw error;});}return prepared;
}
self.addEventListener('message',event=>{
 if(!['openVerifiedHead','claimViewerClient'].includes(event.data?.operation))return;
 event.waitUntil((async()=>{try{
  const source=await self.clients.get(event.source?.id),url=new URL(source?.url);
  if(url.origin!==self.location.origin||!url.pathname.startsWith('/_viewer/'))throw Error('INVALID_SOURCE');
  if(event.data.operation==='claimViewerClient'){await self.clients.claim();event.ports[0]?.postMessage({ok:true});return;}
  const active=await activeBundle();if(!active?.application||active.id!==event.data.id)throw Error('HEAD_CHANGED');await publication();
  const path=navigationPath(event.data.path);
  navigation={path,expiresAt:Date.now()+10000};event.ports[0]?.postMessage({ok:true});
 }catch(error){const allowed=new Set(['INVALID_SOURCE','HEAD_CHANGED','INVALID_HEAD_SEQUENCE','HEAD_SIGNATURE_INVALID','HEAD_SEQUENCE_CONFLICT','VIEWER_CACHE_EMPTY','VIEWER_FILE_HASH_MISMATCH','HEAD_CONTENT_BINDING_INVALID','INVALID_NAVIGATION_PATH']);event.ports[0]?.postMessage({ok:false,error:allowed.has(error.message)?error.message:'VIEWER_NAVIGATION_REJECTED'});}})());
});
self.addEventListener('fetch',event=>{
 const url=new URL(event.request.url);
 // Reserved bootstrap assets contain no wallet SDK, tokens or backend proxy.
 if(url.origin===self.location.origin&&(url.pathname.startsWith('/_viewer/')||url.pathname==='/viewer-sw.js'))return;
 event.respondWith((async()=>{
  if(url.origin!==self.location.origin){
   // Apps may call configured HTTPS APIs under normal browser CORS rules.
   // Remote executable/assets are not substituted for verified bundle resources.
   if(url.protocol==='https:'&&event.request.destination==='')return fetch(event.request);
   return new Response('This external resource is not part of the verified publication',{status:403});
  }
  try{
   const active=await activeBundle();
   if(active?.application&&event.request.mode==='navigate'){
    if(navigation?.path===url.pathname+url.search&&navigation.expiresAt>Date.now())navigation=null;
    else {
     const bootstrap=new URL(active.bootstrap),config=parseViewerLink(bootstrap);
     if(bootstrap.origin!==self.location.origin||bootstrap.pathname!=='/_viewer/'||config.application?.rootManifestId!==active.application.rootManifestId||config.application.author!==active.application.author)throw Error('INVALID_BOOTSTRAP');
     const args=new URLSearchParams(bootstrap.hash.slice(1));args.set('path',url.pathname+url.search);bootstrap.hash=args.toString();return Response.redirect(bootstrap.href,302);
    }
   }
   return await serveResource(await publication(),url.pathname.slice(1),event.request);
  }
  catch{return new Response('Content verification failed or this public cache is unavailable. Reopen the original P2P link to retrieve it again.',{status:502,headers:{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});}
 })());
});
