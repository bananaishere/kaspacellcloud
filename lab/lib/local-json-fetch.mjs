import http from 'node:http';
// Local upload processing can outlast fetch's default response-header timeout.
// Responses are API JSON, never gateway files; keep a separate response bound.
export function localJsonFetch(value,{method='GET',headers={},body,signal}={}){
  const url=new URL(value);
  if(url.protocol!=='http:'||!['127.0.0.1','localhost'].includes(url.hostname)||url.username||url.password)throw Error('LOCAL_HTTP_API_REQUIRED');
  return new Promise((resolve,reject)=>{
    const request=http.request(url,{method,headers,signal},response=>{
      const chunks=[];let length=0;
      response.on('data',bytes=>{length+=bytes.length;if(length>8*1024*1024){response.destroy(Error('API_RESPONSE_LIMIT'));return;}chunks.push(bytes);});
      response.once('error',reject);response.once('end',()=>resolve(new Response([204,304].includes(response.statusCode)?null:Buffer.concat(chunks),{status:response.statusCode,headers:{'Content-Type':response.headers['content-type']||'application/json'}})));
    });
    request.once('error',reject);request.end(body);
  });
}
