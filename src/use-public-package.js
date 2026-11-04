import {useEffect,useState} from 'react';
import {WorkerClient} from './peer-client.js';

export function usePublicPackage(file,enabled=true){
 const [state,setState]=useState({file:null,result:null,error:''}),[accepted,setAccepted]=useState(false);
 useEffect(()=>{
  setState({file,result:null,error:''});setAccepted(false);if(!enabled||!file)return;
  let live=true;const worker=new WorkerClient('/peer-worker.js');
  worker.call('inspect',{file}).then(result=>{if(live)setState({file,result,error:''});}).catch(error=>{if(live)setState({file,result:null,error:error.message});}).finally(()=>worker.close());
  return()=>{live=false;worker.close();};
 },[file,enabled]);
 const current=enabled&&file&&state.file===file;
 return {result:current?state.result:null,error:current?state.error:'',accepted:current&&accepted,setAccepted,pending:Boolean(enabled&&file&&(!current||!state.result&&!state.error))};
}
