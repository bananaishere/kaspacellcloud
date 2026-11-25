import {useContext,useState} from 'react';
import {uiReact as React,LanguageContext} from './ui-language.jsx';
import {PrivateNodeGuide} from './PrivateNodeGuide.jsx';
import {OperatorWindowsSteps} from './OperatorWindowsSteps.jsx';

export function NodeCard({title, description, children, initiallyOpen = false}) {
 return (
  <details className="surface node-card" open={initiallyOpen}>
   <summary>
    <span><strong>{title}</strong><small>{description}</small></span>
    <span className="node-card-chevron" aria-hidden="true">⌄</span>
   </summary>
   <div className="node-card-body">{children}</div>
  </details>
 );
}
export function PrivateNodeCard({local = false, wallet, connected = false, resumePending = false, children}) {
 const language=useContext(LanguageContext),t=(pt,en)=>language==='en'?en:pt;
 const [guideOpen,setGuideOpen]=useState(false);
 const walletConnected=wallet?.network==='testnet-10'&&Boolean(wallet.address);
 return <NodeCard
  title={t('O meu nó privado','My private node')}
  description={connected?t('Ligado nesta sessão','Connected in this session'):t('Guarda ficheiros no teu computador com acesso reservado.','Store files on your computer with restricted access.')}
  initiallyOpen={walletConnected&&resumePending}
 >
  <OperatorWindowsSteps privateMode/>
  {!local&&<p>{t('Para ligar o teu nó privado, usa a app local no mesmo computador que executa o nó.','To connect your private node, use the local app on the computer running the node.')}</p>}
  {local&&(walletConnected?children:<p>{t('Liga a tua carteira em Testnet-10 para veres e gerires o teu nó privado.','Connect your Testnet-10 wallet to view and manage your private node.')}</p>)}
  {guideOpen?<PrivateNodeGuide onClose={()=>setGuideOpen(false)}/>:<button type="button" onClick={()=>setGuideOpen(true)}>{t('Como configurar um nó privado','How to set up a private node')}</button>}
 </NodeCard>;
}
