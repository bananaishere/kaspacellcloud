import {useContext,useState} from 'react';
import {MonitorDown,Terminal} from 'lucide-react';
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
  <div className="node-install-options" role="group" aria-label={t('Opções de instalação do nó privado','Private node installation options')}>
   <details className="node-setup-path node-install-windows">
    <summary><span className="node-setup-symbol"><MonitorDown size={20} aria-hidden="true"/></span><span><strong>{t('Instalador Windows','Windows installer')}</strong><small>{t('Configura o modo privado no .exe.','Set up private mode in the .exe.')}</small></span><span className="node-card-chevron" aria-hidden="true">⌄</span></summary>
    <div className="node-setup-body"><OperatorWindowsSteps privateMode embedded/></div>
   </details>
   <details className="node-setup-path node-install-terminal" open={guideOpen} onToggle={event=>setGuideOpen(event.currentTarget.open)}>
    <summary><span className="node-setup-symbol"><Terminal size={20} aria-hidden="true"/></span><span><strong>{t('Instalar por terminal','Install from a terminal')}</strong><small>{t('Segue os comandos para correr o nó local.','Follow the commands to run a local node.')}</small></span><span className="node-card-chevron" aria-hidden="true">⌄</span></summary>
    <div className="node-setup-body">{guideOpen&&<PrivateNodeGuide onClose={()=>setGuideOpen(false)}/>}</div>
   </details>
  </div>
  <p><strong>{t('Público e privado no mesmo PC?','Public and private nodes on the same PC?')}</strong> {t('O .exe gere um nó de cada vez. Para manter os dois ligados em simultâneo, usa o terminal para o segundo nó e escolhe uma pasta e uma porta local diferentes.','The .exe manages one node at a time. To run both together, start the second node from a terminal with a separate folder and local port.')}</p>
  {!local&&<p>{t('Para ligar o teu nó privado, usa a app local no mesmo computador que executa o nó.','To connect your private node, use the local app on the computer running the node.')}</p>}
  {local&&(walletConnected?children:<p>{t('Liga a tua carteira em Testnet-10 para veres e gerires o teu nó privado.','Connect your Testnet-10 wallet to view and manage your private node.')}</p>)}
 </NodeCard>;
}
