import {walletView,walletReceipts} from './wallet-view.js';
import React, {useEffect,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {createPortal} from 'react-dom';
import App from './App.jsx';
import {NodeCard,PrivateNodeCard} from './NodeCard.jsx';
import {CommunityNodes} from './CommunityNodes.jsx';
import {PeerOperatorTools} from './PeerOperatorTools.jsx';
import {LanguageContext} from './ui-language.jsx';
import {request} from './service.js';
import {PageHelp} from './PageHelp.jsx';
import {DocumentationPage} from './DocumentationPage.jsx';
import {OrbitPanel} from './OrbitPanel.jsx';
import {routeFromLocation} from './app-route.js';

const route=()=>{
 const community=window.CELLCLOUD_CONFIG?.communityTestnet;
 const page=routeFromLocation({pathname:location.pathname,hash:location.hash,fallback:community?'nodes':'home'});
 const checkout=location.pathname.startsWith('/pay/checkout/')||location.pathname.startsWith('/checkout/');
 const merchant=location.pathname==='/merchant'||location.pathname==='/pay/merchant';
 if(page==='pay'&&window.CELLCLOUD_CONFIG?.payDemo!==true&&!(window.CELLCLOUD_CONFIG?.payCheckout===true&&(checkout||merchant)))return community?'nodes':'home';
 return community?(['guide','nodes'].includes(page)?page:'nodes'):page;
};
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
  const docsRoot=typeof document==='undefined'?null:document.getElementById('documentation-root');
  return <LanguageContext.Provider value={language}>{window.CELLCLOUD_CONFIG?.communityTestnet?createPortal(page==='nodes'?<div className="operations"><CommunityNodes><PrivateNodeCard/></CommunityNodes><NodeCard title={language==='en'?'Diagnostics':'Diagnóstico'} description={language==='en'?'Check the connection, browser and synchronization.':'Verifica a ligação, o navegador e a sincronização.'}><PeerOperatorTools busy={false}/></NodeCard></div>:null,document.getElementById('operations-peer-nodes')):<App page={page} openRequest={openRequest} onService={reportService} onWallet={reportWallet}/>}{!window.CELLCLOUD_CONFIG?.communityTestnet&&page==='orbit'&&document.getElementById('operations-orbit')?createPortal(<div className="operations"><OrbitPanel/></div>,document.getElementById('operations-orbit')):null}{docsRoot&&page==='documentation'&&createPortal(<DocumentationPage/>,docsRoot)}<PageHelp page={page}/></LanguageContext.Provider>;
}
createRoot(document.getElementById('root')).render(<Workspace/>);
