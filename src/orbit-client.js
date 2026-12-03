// CellCloud Orbit browser client.
// Records are encrypted in this browser with a key derived from a wallet
// signature. The Orbit node stores ciphertext and metadata only.
const PROTOCOL='cellcloud-peer/1';
const AUTH_PROTOCOL='cellcloud-orbit-auth';
const KEY_INFO='cellcloud-orbit-aes-256-gcm-v1';
const text=new TextEncoder(),decoder=new TextDecoder();
const canonical=value=>Array.isArray(value)?'['+value.map(canonical).join(',')+']':value&&typeof value==='object'?'{'+Object.keys(value).sort().map(key=>JSON.stringify(key)+':'+canonical(value[key])).join(',')+'}':JSON.stringify(value);
const hex=bytes=>[...bytes].map(value=>value.toString(16).padStart(2,'0')).join('');
const bytes=value=>{if(typeof value!=='string'||!/^[a-f0-9]+$/.test(value)||value.length%2)throw Error('ORBIT_INVALID_HEX');return new Uint8Array(value.match(/../g).map(part=>parseInt(part,16)));};
const base64=value=>{let output='';for(let index=0;index<value.length;index+=0x8000)output+=String.fromCharCode(...value.subarray(index,index+0x8000));return btoa(output);};
const unbase64=value=>Uint8Array.from(atob(value),character=>character.charCodeAt(0));
export const orbitAuthMessage=body=>'CellCloud Orbit wallet login (not a payment)\n'+canonical(body);
export const orbitKeyMessage=(projectId,address)=>'CellCloud Orbit encryption key v1\nProject: '+projectId+'\nWallet: '+address+'\nThis signature derives a local encryption key. It does not authorise a payment or a transaction.';
function signature(value){
 const raw=typeof value==='string'?value:value?.signature??value?.signedMessage;
 const normalized=String(raw??'').replace(/^0x/,'').toLowerCase();
 if(!/^[a-f0-9]{128}$/.test(normalized))throw Error('ORBIT_SIGNATURE_INVALID');
 return normalized;
}
function collectionName(value){if(typeof value!=='string'||!/^[a-z0-9][a-z0-9_-]{0,31}$/.test(value)||['__proto__','constructor','prototype'].includes(value))throw Error('ORBIT_COLLECTION_INVALID');return value;}
function recordId(value){if(typeof value!=='string'||!/^[A-Za-z0-9_-]{1,64}$/.test(value))throw Error('ORBIT_RECORD_INVALID');return value;}

export function createOrbit({url,networkId='testnet-10',projectId,appKey,nodeId,wallet,timeoutMs=20000}={}){
 if(typeof url!=='string'||!url)throw Error('ORBIT_URL_REQUIRED');
 if(!/^[a-f0-9]{32}$/.test(String(projectId)))throw Error('ORBIT_PROJECT_REQUIRED');
 if(!/^[a-f0-9]{64}$/.test(String(appKey)))throw Error('ORBIT_APP_KEY_REQUIRED');
 let socket=null,sequence=0,pending=new Map(),sessionToken='',key=null,hello=null,closed=false;
 const waiters=new Map();
 function connectSocket(){
  if(socket)return Promise.resolve(hello);
  return new Promise((resolve,reject)=>{
   const ws=new WebSocket(url);socket=ws;const timer=setTimeout(()=>{ws.close();reject(Error('ORBIT_CONNECTION_TIMEOUT'));},timeoutMs);
   ws.addEventListener('open',async()=>{
    try{
     const nonce=hex(crypto.getRandomValues(new Uint8Array(32)));
     const response=await request('hello',{nonce});
     const body=response?.body;
     if(!body||body.protocol!==PROTOCOL||body.nonce!==nonce||body.networkId!==networkId||body.orbitVersion!==1)throw Error('ORBIT_NODE_INCOMPATIBLE');
     if(nodeId&&body.nodeId!==nodeId)throw Error('ORBIT_NODE_IDENTITY_CHANGED');
     hello=body;clearTimeout(timer);resolve(body);
    }catch(error){clearTimeout(timer);ws.close();reject(error);}
   },{once:true});
   ws.addEventListener('error',()=>{clearTimeout(timer);reject(Error('ORBIT_CONNECTION_FAILED'));},{once:true});
   ws.addEventListener('close',()=>{if(!closed){socket=null;hello=null;for(const entry of pending.values()){clearTimeout(entry.timer);entry.reject(Error('ORBIT_DISCONNECTED'));}pending.clear();}},{once:true});
   ws.addEventListener('message',event=>{
    let message;try{message=JSON.parse(event.data);}catch{return;}
    const entry=pending.get(message.id);if(!entry)return;pending.delete(message.id);clearTimeout(entry.timer);
    if(message.ok!==true)entry.reject(Error(typeof message.error==='string'?message.error:'ORBIT_REQUEST_FAILED'));else entry.resolve(message.result);
   });
  });
 }
 function request(operation,args={}){
  if(!socket||socket.readyState!==1)return Promise.reject(Error('ORBIT_DISCONNECTED'));
  if(pending.size>=2)return Promise.reject(Error('ORBIT_REQUEST_IN_PROGRESS'));
  const id=String(++sequence),payload={id,protocol:PROTOCOL,networkId,operation,args};
  return new Promise((resolve,reject)=>{
   const timer=setTimeout(()=>{pending.delete(id);reject(Error('ORBIT_REQUEST_TIMEOUT'));},timeoutMs);
   pending.set(id,{resolve,reject,timer});
   try{socket.send(JSON.stringify(payload));}catch(error){clearTimeout(timer);pending.delete(id);reject(error);}
  });
 }
 async function derivedKey(){
  if(key)return key;
  if(!wallet?.address||typeof wallet.signMessage!=='function')throw Error('ORBIT_WALLET_REQUIRED');
  const signed=signature(await wallet.signMessage(orbitKeyMessage(projectId,wallet.address)));
  const material=bytes(signed);
  const base=await crypto.subtle.importKey('raw',material,'HKDF',false,['deriveKey']);
  key=await crypto.subtle.deriveKey({name:'HKDF',hash:'SHA-256',salt:text.encode(projectId),info:text.encode(KEY_INFO)},base,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
  material.fill(0);
  return key;
 }
 async function encrypt(value){
  const iv=crypto.getRandomValues(new Uint8Array(12)),ciphertext=await crypto.subtle.encrypt({name:'AES-GCM',iv},await derivedKey(),text.encode(JSON.stringify(value)));
  return {ciphertext:base64(new Uint8Array(ciphertext)),iv:base64(iv)};
 }
 async function decrypt(record){
  if(!record?.ciphertext||!record?.iv)throw Error('ORBIT_RECORD_INVALID');
  const plaintext=await crypto.subtle.decrypt({name:'AES-GCM',iv:unbase64(record.iv)},await derivedKey(),unbase64(record.ciphertext));
  return JSON.parse(decoder.decode(plaintext));
 }
 function collection(name){
  name=collectionName(name);
  return {
   async put(id,value){
    if(!sessionToken)throw Error('ORBIT_SIGN_IN_REQUIRED');
    recordId(id);const sealed=await encrypt(value);
    return request('orbitPut',{token:sessionToken,collection:name,id,ciphertext:sealed.ciphertext,iv:sealed.iv});
   },
   async get(id){
    if(!sessionToken)throw Error('ORBIT_SIGN_IN_REQUIRED');
    recordId(id);const response=await request('orbitGet',{token:sessionToken,collection:name,id});
    return {id,value:await decrypt(response.record),createdAt:response.record.createdAt,updatedAt:response.record.updatedAt};
   },
   async list({limit=50,cursor=0}={}){
    if(!sessionToken)throw Error('ORBIT_SIGN_IN_REQUIRED');
    const response=await request('orbitList',{token:sessionToken,collection:name,limit,cursor});
    const records=[];for(const record of response.records)records.push({id:record.id,value:await decrypt(record),createdAt:record.createdAt,updatedAt:record.updatedAt});
    return {records,next:response.next};
   },
   async remove(id){
    if(!sessionToken)throw Error('ORBIT_SIGN_IN_REQUIRED');
    recordId(id);return request('orbitRemove',{token:sessionToken,collection:name,id});
   }
  };
 }
 const api={
  get node(){return hello;},
  get signedIn(){return Boolean(sessionToken);},
  async connect(){await connectSocket();return hello;},
  async signIn(){
   if(!wallet?.address||!wallet?.publicKey||typeof wallet.signMessage!=='function')throw Error('ORBIT_WALLET_REQUIRED');
   await connectSocket();
   const challenge=await request('orbitChallenge',{projectId,appKey,address:wallet.address,publicKey:wallet.publicKey});
   const signed=signature(await wallet.signMessage(challenge.message));
   const session=await request('orbitAuth',{nonce:challenge.body.nonce,signature:signed});
   sessionToken=session.token;
   await derivedKey();
   return {address:session.address,projectId:session.projectId,expiresAt:session.expiresAt};
  },
  signOut(){sessionToken='';key=null;},
  collection,
  async close(){closed=true;sessionToken='';key=null;if(socket&&socket.readyState<2)socket.close();socket=null;hello=null;}
 };
 api.profile=collection('profile');
 return api;
}
