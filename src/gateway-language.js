export function gatewayLanguageUrl(value,publication,language){
 if(!['drive','vault'].includes(publication?.mode))return value;
 try{const url=new URL(value);if(!['http:','https:'].includes(url.protocol)||url.username||url.password)return value;url.searchParams.set('lang',language==='pt'?'pt':'en');return url.href;}catch{return value;}
}
