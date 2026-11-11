import {useContext} from 'react';
import {createPortal} from 'react-dom';
import {uiReact as React,LanguageContext} from './ui-language.jsx';
import {PAGE_HELP} from './page-help.js';

export function PageHelpContent({page}){
 const language=useContext(LanguageContext),en=language==='en';let content=PAGE_HELP[page]?.[en?'en':'pt'];
 const publicMode=typeof window!=='undefined'&&window.CELLCLOUD_CONFIG?.publicTestnet===true;
 if(publicMode&&content&&page==='overview')content={...content,steps:en?['Connect your wallet using the top button.','Select Testnet-10 in your wallet.','Choose an active community node in Nodes, then open Deploy or manage Apps and Library.']:['Liga a carteira no botão do topo.','Seleciona Testnet-10 na carteira.','Escolhe um nó ativo em Nós e abre Deploy, ou gere Apps e Biblioteca.']};
 if(publicMode&&content&&page==='nodes')content=en?{purpose:'See registered community nodes and which ones are responding. Want to contribute storage? Install your own node and register its public profile once.',steps:['To publish: choose a node offering public wallet uploads. Click Use this node, then Authorize with wallet — no payment.','To operate: open Install and connect my node and follow the GitHub guide.','Register its name, public WSS address and node identity, then publish the GitHub form. The list updates automatically.'],next:'New registrations are collected about every two minutes. Signed availability checks repeat every 30 seconds while the app is visible.',problem:'If no nodes are available, you can still connect your wallet and help by registering a node. A discovery-feed failure is shown separately from node availability. Never publish upload codes or private keys.'}:{purpose:'Consulta os nós da comunidade e quais respondem. Queres contribuir com armazenamento? Instala o teu nó e regista o perfil público uma vez.',steps:['Para publicar: escolhe um nó com uploads públicos por carteira. Clica em Usar este nó e depois Autorizar com carteira — sem pagamento.','Para operar: abre Instalar e ligar o meu nó e segue o guia no GitHub.','Regista o nome, endereço WSS público e identidade do nó, e publica o formulário no GitHub. A lista atualiza automaticamente.'],next:'Os novos registos são recolhidos aproximadamente a cada dois minutos. A disponibilidade é verificada a cada 30 segundos enquanto a app estiver visível.',problem:'Sem nós disponíveis, podes ligar a carteira e participar registando um nó. Uma falha de consulta ao diretório é distinguida da disponibilidade dos nós. Nunca publiques códigos de upload ou chaves privadas.'};
 if(!content)return null;
 return <aside className="page-help surface" aria-labelledby={'page-help-title-'+page}>
  <header><span className="page-help-mark" aria-hidden="true">?</span><div><span className="eyebrow">{en?'A guide at every step':'Ajuda em cada passo'}</span><h2 id={'page-help-title-'+page}>{en?'How to use this page':'Como usar esta página'}</h2></div></header>
  <p className="page-help-purpose">{content.purpose}</p>
  <ol>{content.steps.map((step,index)=><li key={index}><span aria-hidden="true">{String(index+1).padStart(2,'0')}</span><p>{step}</p></li>)}</ol>
  <details><summary>{en?'What happens next?':'O que acontece depois?'}</summary><p>{content.next}</p></details>
  <details><summary>{en?'If something goes wrong':'Se algo correr mal'}</summary><p>{content.problem}</p></details>
 </aside>;
}

export function PageHelp({page}){
 const target=document.getElementById('page-help-'+page);
 return target?createPortal(<PageHelpContent key={page} page={page}/>,target):null;
}
