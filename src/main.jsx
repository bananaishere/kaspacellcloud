import React, {useEffect,useState} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.jsx';
import {LanguageContext} from './ui-language.jsx';
import {request} from './service.js';

const route=()=>location.hash==='#wallet'?'apps':location.hash.slice(1)||'home';
function reportService(status){
  const visible=status?{...status,deployments:status.deployments.filter(item=>item.mode!=='vault'),apps:status.apps.filter(app=>status.deployments.find(item=>item.id===app.current)?.mode!=='vault')}:status;
  window.dispatchEvent(new CustomEvent('cellcloud:data',{detail:{status:visible}}));
  if(status)request('kaspa/receipts',{}).then(data=>window.dispatchEvent(new CustomEvent('cellcloud:receipts',{detail:data.receipts}))).catch(()=>{});
}
function reportWallet(wallet){window.dispatchEvent(new CustomEvent('cellcloud:wallet',{detail:wallet}));}
function Workspace(){
  const [page,setPage]=useState(route),[language,setLanguage]=useState(document.documentElement.lang),[openRequest,setOpenRequest]=useState(0);
  useEffect(()=>{
    const navigate=event=>{setPage(event.detail.page);if(event.detail.openWallet)setOpenRequest(value=>value+1);};
    const translate=event=>setLanguage(event.detail);
    window.addEventListener('cellcloud:navigate',navigate);window.addEventListener('cellcloud:language',translate);
    return()=>{window.removeEventListener('cellcloud:navigate',navigate);window.removeEventListener('cellcloud:language',translate);};
  },[]);
  return <LanguageContext.Provider value={language}><App page={page} openRequest={openRequest} onService={reportService} onWallet={reportWallet}/></LanguageContext.Provider>;
}
createRoot(document.getElementById('root')).render(<Workspace/>);
