import {walletView,walletReceipts} from './wallet-view.js';
import React, {useEffect,useState} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.jsx';
import {LanguageContext} from './ui-language.jsx';
import {request} from './service.js';

const route=()=>location.hash==='#wallet'?'apps':location.hash.slice(1)||'home';
let latestService=null,latestReceipts=[],currentWallet=null;
function publishAccountView(){window.dispatchEvent(new CustomEvent('cellcloud:data',{detail:{status:walletView(latestService,currentWallet,{publicOnly:true})}}));window.dispatchEvent(new CustomEvent('cellcloud:receipts',{detail:walletReceipts(latestReceipts,currentWallet)}));}
function reportService(status){latestService=status;publishAccountView();if(status)request('kaspa/receipts',{}).then(data=>{latestReceipts=data.receipts;publishAccountView();}).catch(()=>{});}
function reportWallet(wallet){currentWallet=wallet;window.dispatchEvent(new CustomEvent('cellcloud:wallet',{detail:wallet}));publishAccountView();}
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
