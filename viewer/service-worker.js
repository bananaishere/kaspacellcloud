import {readBundle,activeBundle} from './cache.js';
import {prepareBundle,serveResource} from './resources.js';
import {verifyViewerOrigin} from './policy.js';
let prepared;
self.addEventListener('install',event=>event.waitUntil(self.skipWaiting()));
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
async function publication(){
 const active=await activeBundle();if(!active)throw Error('VIEWER_CACHE_EMPTY');verifyViewerOrigin(self.location.hostname,active.network,active.id);
 if(!prepared)prepared=readBundle(active.network,active.id).then(record=>prepareBundle(record,active.network,active.id)).catch(error=>{prepared=null;throw error;});return prepared;
}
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
  try{return await serveResource(await publication(),url.pathname.slice(1),event.request);}
  catch{return new Response('Content verification failed or this public cache is unavailable. Reopen the original P2P link to retrieve it again.',{status:502,headers:{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});}
 })());
});
