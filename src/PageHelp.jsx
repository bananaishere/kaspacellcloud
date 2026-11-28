import {useContext} from 'react';
import {createPortal} from 'react-dom';
import {uiReact as React,LanguageContext} from './ui-language.jsx';
import {PAGE_HELP} from './page-help.js';
import {GuidePage} from './GuidePage.jsx';

const topics=[
 ['deploy','upload','Publicar','Publish'],
 ['applications','grid','Apps','Apps'],
 ['apps','library','Ficheiros','Files'],
 ['vaults','vault-icon','Cofres','Vaults'],
 ['receipts','receipt','Histórico','History'],
 ['nodes','nodes','Nós','Nodes'],
 ['guide','book','Como o armazenamento funciona','How storage works']
];

export function PageHelpContent({page}){
 const language=useContext(LanguageContext),en=language==='en';let content=PAGE_HELP[page]?.[en?'en':'pt'];
 const publicMode=typeof window!=='undefined'&&window.CELLCLOUD_CONFIG?.publicTestnet===true;
 if(publicMode&&content&&page==='overview')content={...content,steps:en?['Connect your wallet using the top button.','Select Testnet-10 in your wallet.','Choose an active community node in Nodes, then open Deploy or manage Apps and Files.']:['Liga a carteira no botão do topo.','Seleciona Testnet-10 na carteira.','Escolhe um nó ativo em Nós e abre Deploy, ou gere Apps e Ficheiros.']};
 if(publicMode&&content&&page==='nodes')content=en?{purpose:'See registered community nodes and which ones are responding. Want to contribute storage? Install your own node and register its public profile once.',steps:['To publish, open Deploy. The app connects storage and requests wallet authorization only when needed.','To contribute, choose Start setup. Follow one step at a time.','Register its name, public WSS address and node identity, then publish the GitHub form. The list updates automatically.'],next:'New registrations are collected about every two minutes. Signed availability checks repeat every 30 seconds while the app is visible.',problem:'If no nodes are available, you can still connect your wallet and help by registering a node. A discovery-feed failure is shown separately from node availability. Never publish upload codes or private keys.'}:{purpose:'Consulta os nós da comunidade e quais respondem. Queres contribuir com armazenamento? Instala o teu nó e regista o perfil público uma vez.',steps:['Para publicar, abre Deploy. A app liga o armazenamento e pede autorização na carteira apenas quando necessária.','Para contribuir, escolhe Começar instalação. Segue um passo de cada vez.','Regista o nome, endereço WSS público e identidade do nó, e publica o formulário no GitHub. A lista atualiza automaticamente.'],next:'Os novos registos são recolhidos aproximadamente a cada dois minutos. A disponibilidade é verificada a cada 30 segundos enquanto a app estiver visível.',problem:'Sem nós disponíveis, podes ligar a carteira e participar registando um nó. Uma falha de consulta ao diretório é distinguida da disponibilidade dos nós. Nunca publiques códigos de upload ou chaves privadas.'};
 if(publicMode&&page==='vaults')content=en?
  {purpose:'Vaults are designed for personal files that require both your wallet and a password to open.',steps:['The browser encrypts the file before sending it.','The storage node holds the encrypted bytes.','To open the file, the owner uses the matching wallet and the correct password.'],next:'Create a test vault in Deploy. After confirming the Testnet payment, open it here with KasWare and the password.',problem:'The current public Files and Apps flows produce shareable content. Keep private files out of public deployments.'}:
  {purpose:'Os Cofres destinam-se a ficheiros pessoais que exigem a carteira e a palavra-passe para abrir.',steps:['O browser cifra o ficheiro antes do envio.','O nó de armazenamento guarda os bytes cifrados.','Para abrir o ficheiro, o dono usa a carteira associada e a palavra-passe correta.'],next:'Cria um cofre de teste em Deploy. Após confirmar o pagamento Testnet, abre-o aqui com KasWare e a palavra-passe.',problem:'As publicações atuais em Ficheiros e Apps geram conteúdo partilhável. Mantém os ficheiros privados fora desses deploys.'};
 if(!content)return null;
 return <aside className="page-help surface" aria-labelledby={'page-help-title-'+page}>
  <p className="page-help-purpose">{content.purpose}</p>
  <ol>{content.steps.map(step=><li key={step}><p>{step}</p></li>)}</ol>
  <details><summary>{en?'What happens next?':'O que acontece depois?'}</summary><p>{content.next}</p></details>
  <details><summary>{en?'If something goes wrong':'Se algo correr mal'}</summary><p>{content.problem}</p></details>
 </aside>;
}

export function PageHelp({page}){
 const target=document.getElementById('page-help-guide');
 if(page!=='guide'||!target)return null;
 return createPortal(<GuidePage/>,target);
}
