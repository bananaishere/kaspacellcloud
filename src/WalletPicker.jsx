import {uiReact as React} from './ui-language.jsx';
import {Wallet, X, ArrowRight, LogOut, ShieldCheck} from 'lucide-react';

export function WalletPicker({dialogRef,detected,wallet,busy,message,onConnect,onDisconnect,onClose,onClosed}){
  return <dialog ref={dialogRef} className="wallet-picker" aria-labelledby="wallet-picker-title" aria-describedby="wallet-picker-description" onClose={onClosed}>
    <header className="picker-heading"><span className="picker-symbol"><Wallet size={22}/></span><span className="picker-eyebrow">CELLCLOUD / WALLET</span><button className="picker-close" type="button" aria-label="Fechar seletor" onClick={onClose}><X size={18}/></button></header>
    <h3 id="wallet-picker-title">{wallet?'A tua carteira':'Escolher carteira'}</h3>
    <p id="wallet-picker-description">{wallet?'Gere a ligação ou escolhe outra carteira para continuar.':'Escolhe a extensão que queres usar. A autorização abre apenas na carteira selecionada.'}</p>
    {wallet&&<div className="picker-account"><span className="picker-online"/><div><strong>{wallet.name}</strong><code title={wallet.address}>{wallet.address.slice(0,20)}…{wallet.address.slice(-8)}</code></div><span className="picker-network">{wallet.network}</span></div>}
    <div className="picker-providers">{[{id:'kasware',name:'KasWare',mark:'W'},{id:'kastle',name:'Kastle',mark:'K'},{id:'kaspire',name:'Kaspire',mark:'P'}].map(provider=>{
      const available=detected.some(item=>item.id===provider.id),connected=wallet?.id===provider.id;
      return <button key={provider.id} className={'picker-provider'+(connected?' is-connected':'')} type="button" disabled={busy||!available||connected} onClick={()=>onConnect(provider.id)} aria-label={(connected?'Carteira ligada: ':available?'Ligar ':'Carteira não detetada: ')+provider.name}>
        <span className="picker-provider-symbol" aria-hidden="true">{provider.mark}</span><span className="picker-provider-label"><strong>{provider.name}</strong><span>{connected?'Ligada nesta app':available?'Disponível neste navegador':'Extensão não detetada'}</span></span>{connected?<span className="picker-connected-dot" aria-hidden="true"/>:available?<ArrowRight size={18}/>:<span className="picker-unavailable">—</span>}
      </button>;
    })}</div>
    {!detected.length&&<p className="picker-help">Abre esta página no navegador onde instalaste a extensão da carteira.</p>}
    {wallet&&<button className="picker-disconnect" type="button" disabled={busy} onClick={onDisconnect}><LogOut size={17}/><span>Desligar nesta app</span></button>}
    <div className="picker-feedback" role="status" aria-live="polite">{busy?'A aguardar autorização na extensão…':message}</div>
    <footer className="picker-footer"><ShieldCheck size={17}/><span>Ligar a carteira não envia KAS. A tua seed e as tuas chaves ficam na extensão.</span></footer>
  </dialog>;
}
