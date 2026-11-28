import {Wallet} from 'lucide-react';
import {useContext} from 'react';
import {uiReact as React,LanguageContext} from './ui-language.jsx';

export function WalletAction({children}){
 const english=useContext(LanguageContext)==='en';
 return <button type="button" className="primary wallet-action"
  onClick={()=>window.dispatchEvent(new Event('cellcloud:open-wallet'))}>
  <Wallet size={16} aria-hidden="true"/>{children||(english?'Connect wallet':'Ligar carteira')}
 </button>;
}
