export const APP_ROUTES=Object.freeze(['home','overview','nodes','deploy','pay','cellpay','applications','apps','vaults','receipts','showcase','orbit','guide','documentation']);
const aliases=Object.freeze({kasorbit:'orbit',kasmail:'applications',wallet:'apps',files:'applications'});
const pages=new Set(APP_ROUTES);
function clean(value){return String(value||'').replace(/^\/+|\/+$/g,'').replace(/^#/,'');}
export function normalizeRoute(value){
 const route=clean(value);
 if(route==='pay'||route.startsWith('pay/')||route==='checkout'||route.startsWith('checkout/')||route==='merchant'||route.startsWith('merchant/'))return 'pay';
 if(pages.has(route))return route;
 if(aliases[route])return aliases[route];
 return null;
}
export function routeFromLocation({pathname='',hash='',fallback='home'}={}){
 return normalizeRoute(pathname)||normalizeRoute(hash)||fallback;
}
export function pagePath(page){
 const route=normalizeRoute(page)||'home';
 return route==='home'?'/':'/'+route;
}
