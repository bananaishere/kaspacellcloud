import {uiReact as React,LanguageContext} from './ui-language.jsx';
import {useEffect,useRef,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {VaultPanel} from './VaultPanel.jsx';
import {WalletConnection,detectWallets} from './wallets.js';
const config=window.CELLCLOUD_VAULT;
function VaultGateway(){
 const [language,setLanguage]=useState(()=>new URLSearchParams(location.search).get('lang')==='pt'?'pt':'en');
 useEffect(()=>{document.documentElement.lang=language;},[language]);
 const connection=useRef(null),dialog=useRef(null),[wallet,setWallet]=useState(null),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[providers,setProviders]=useState([]);
 useEffect(()=>{connection.current=new WalletConnection(window,setWallet);const open=()=>{setProviders(detectWallets(window).filter(provider=>provider.id==='kasware'));if(!dialog.current.open)dialog.current.showModal();};window.addEventListener('cellcloud:open-wallet',open);return()=>{window.removeEventListener('cellcloud:open-wallet',open);connection.current.dispose();};},[]);
 const connect=id=>{setBusy(true);setMessage('');connection.current.connect(id).then(()=>dialog.current.close()).catch(e=>setMessage(e.message)).finally(()=>setBusy(false));};
 const publication={id:config.manifestId,author_pubkey:config.owner,mode:'vault',url:location.origin+'/'};
 return <LanguageContext.Provider value={language}><main><header><label>Idioma / Language <select value={language} onChange={event=>{setLanguage(event.target.value);const url=new URL(location.href);url.searchParams.set('lang',event.target.value);history.replaceState(null,'',url);}}><option value="en">English</option><option value="pt">Português</option></select></label><h1>CellCloud · Cofre privado</h1><p>Kaspa Testnet-10</p><button type="button" onClick={()=>window.dispatchEvent(new Event('cellcloud:open-wallet'))}>{wallet?wallet.name+' · trocar carteira':'Ligar carteira'}</button>{wallet&&<button type="button" onClick={()=>connection.current.clear()}>Desligar carteira</button>}</header><dialog ref={dialog}><h2>Escolher carteira</h2>{providers.length?providers.map(provider=><button type="button" key={provider.id} disabled={busy} onClick={()=>connect(provider.id)}>{provider.name}</button>):<p>Abre este link no navegador com a KasWare instalada.</p>}<p role="status">{message}</p><button type="button" disabled={busy} onClick={()=>dialog.current.close()}>Fechar</button></dialog><VaultPanel requiredOwner={config.owner} wallet={wallet} connection={connection} service={{deployments:[publication]}} fetchHeader={async()=>{const response=await fetch('/?__cellcloud=vault-header');if(!response.ok)throw Error('Cofre indisponível.');return response.json();}} fetchBytes={async(_,signal)=>{const response=await fetch('/content.ccvault',{signal});if(!response.ok)throw Error('Cofre indisponível.');return new Uint8Array(await response.arrayBuffer());}}/></main></LanguageContext.Provider>;
}
createRoot(document.getElementById('root')).render(<VaultGateway/>);
