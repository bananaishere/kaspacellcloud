import {useContext,useEffect,useRef,useState} from 'react';
import {uiReact as React,LanguageContext} from './ui-language.jsx';
import {NodeInstallerLinks} from './NodeInstallerLinks.jsx';
import {operatorRegistration,quickOperatorSetup,NODE_INSTALL_COMMANDS,NODE_START_COMMANDS} from './operator-setup.js';
import {relayPeer} from '../protocol/relay-address.js';

export function QuickNodeGuide({onRegister,busy,relays=[]}){
 const language=useContext(LanguageContext),t=(pt,en)=>language==='en'?en:pt;
 const [step,setStep]=useState(0),[quota,setQuota]=useState(1),[uploads,setUploads]=useState(true);
 const [name,setName]=useState(''),[endpoint,setEndpoint]=useState(''),[nodeId,setNodeId]=useState(''),[message,setMessage]=useState('');
 const heading=useRef(null);
 useEffect(()=>{heading.current?.focus();setMessage('');},[step]);
 let config,profile;
 try{config=quickOperatorSetup({relays,quotaGiB:Number(quota),publicUploads:uploads});}catch{}
 try{if(relayPeer(endpoint))profile=operatorRegistration({name,endpoint,nodeId});}catch{}
 const titles=[t('Instalar','Install'),t('Escolher espaço','Choose storage'),t('Ligar o nó','Connect the node'),t('Ver na app','See it in the app')];
 async function copy(text){
  try{await navigator.clipboard.writeText(text);setMessage(t('Copiado.','Copied.'));}
  catch{setMessage(t('Seleciona e copia o texto do comando.','Select and copy the command text.'));}
 }
 function download(){
  const url=URL.createObjectURL(new Blob([JSON.stringify(config,null,2)+'\n'],{type:'application/json'}));
  const link=document.createElement('a');
  link.href=url;link.download='cellcloud-node.json';link.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
 }
 const command=value=><div className="operator-command"><div><button type="button" onClick={()=>copy(value)}>{t('Copiar comando','Copy command')}</button></div><pre>{value}</pre></div>;
 return <>
  <p>{t('O nó estabelece uma ligação de saída. Podes usar a Vercel sem abrir portas, configurar DuckDNS ou instalar Caddy.','The node opens an outbound connection. Use Vercel without opening ports, setting up DuckDNS, or installing Caddy.')}</p>
  {relays.length===0&&<p className="access-note">{t('Ainda não há relays Testnet-10 configurados nesta versão da app. Podes consultar os passos abaixo e instalar o programa. A ligação fica disponível quando a rede configurar um relay.','This app deployment has no Testnet-10 relays configured yet. You can read the steps and install the software. Connection becomes available once a relay is configured.')}</p>}
  <nav className="operator-guide-steps" aria-label={t('Passos do Início rápido','Quick start steps')}>{titles.map((title,index)=><button key={title} type="button" aria-current={step===index?'step':undefined} onClick={()=>setStep(index)}><span>{index+1}</span>{title}</button>)}</nav>
  <h3 ref={heading} tabIndex={-1}>{step+1}. {titles[step]}</h3>
  {step===0&&<>
   <p>{t('Instala o Node.js 24 e o Git. Abre um novo terminal e corre estes comandos pela ordem indicada.','Install Node.js 24 and Git. Open a new terminal and run these commands in order.')}</p>
   <NodeInstallerLinks/><p><a href="https://git-scm.com/downloads">{t('Descarregar Git','Download Git')}</a></p>
   {command('node --version\nnpm install --global pnpm@11.25.0')}
   {command(NODE_INSTALL_COMMANDS)}
   <p>{t('Espera por verified:true. Mantém o terminal aberto na pasta kaspa-cellcloud-node.','Wait for verified:true. Keep the terminal open in the kaspa-cellcloud-node folder.')}</p>
  </>}
  {step===1&&<>
   <label>{t('Espaço máximo (GiB)','Maximum storage (GiB)')}<input type="number" min="1" max="1024" value={quota} onChange={event=>setQuota(event.target.value)}/></label>
   <label className="wallet-confirm"><input type="checkbox" checked={uploads} onChange={event=>setUploads(event.target.checked)}/>{t('Aceitar uploads Testnet-10 autorizados por carteira','Accept wallet-authorized Testnet-10 uploads')}</label>
   <p>{t('Esta opção permite que outras carteiras Testnet-10 publiquem neste nó, dentro dos limites definidos. Selecionar o teu nó em Deploy escolhe onde publicar. Os deploys por relay são públicos; usa ficheiros de teste.','This lets other Testnet-10 wallets publish to this node within its configured limits. Selecting your node in Deploy chooses where to publish. Relay deployments are public; use test files.')}</p>
   <button type="button" disabled={!config} onClick={download}>{t('Descarregar configuração','Download configuration')}</button>
   <p>{t('Numa instalação nova, guarda o ficheiro na pasta kaspa-cellcloud-node.','For a new installation, save the file inside kaspa-cellcloud-node.')}</p>
   <details><summary>{t('Já tenho um nó e quero manter os meus dados','I already run a node and want to keep my data')}</summary>
    <p>{t('Faz uma cópia da configuração atual. Acrescenta relays e a origem https://kaspacellcloud.vercel.app à tua configuração, colocando a origem da Vercel primeiro. Mantém data e expectedNodeId para preservar os arquivos e a identidade. Se quiseres receber uploads por esta ligação, ativa publicUploads.','Back up your existing configuration. Add relays and the origin https://kaspacellcloud.vercel.app to your configuration, with the Vercel origin first. Keep data and expectedNodeId to preserve your files and identity. Enable publicUploads if you want to accept uploads through this route.')}</p>
    {config&&<pre>{JSON.stringify({relays:config.relays},null,2)}</pre>}
   </details>
  </>}
  {step===2&&<>
   <p>{t('Se já tens o nó a correr, para-o com Ctrl+C antes de o reiniciar com a configuração atualizada.','If the node is already running, stop it with Ctrl+C before restarting it with the updated configuration.')}</p>
   {command(NODE_START_COMMANDS)}
   <p>{t('Espera por relay-ready no terminal. Copia os valores públicos publicUrl e nodeId. Deixa o nó a correr enquanto quiseres disponibilizar os ficheiros.','Wait for relay-ready in the terminal. Copy the public publicUrl and nodeId values. Keep the node running while you want your files available.')}</p>
   <details><summary>{t('O que fazer se aparecer relay-unavailable','What to do if relay-unavailable appears')}</summary><p>{t('Verifica a ligação à Internet e confirma que a configuração usa um relay ativo. O nó repete a ligação automaticamente e pode usar outro relay configurado.','Check your Internet connection and confirm the configuration uses an active relay. The node retries automatically and can use another configured relay.')}</p></details>
  </>}
  {step===3&&<>
   <p>{t('Guarda o perfil para veres o nó neste browser. Se quiseres que apareça também a outras pessoas, publica o registo no GitHub.','Save the profile to see the node in this browser. To make it discoverable to others, publish the registration on GitHub.')}</p>
   <label>{t('Nome do nó','Node name')}<input value={name} maxLength={60} onChange={event=>setName(event.target.value)}/></label>
   <label>{t('Endereço público (publicUrl)','Public address (publicUrl)')}<input value={endpoint} maxLength={2048} onChange={event=>setEndpoint(event.target.value)} autoComplete="off" spellCheck={false}/></label>
   <label>{t('Identidade pública (nodeId)','Public identity (nodeId)')}<input value={nodeId} maxLength={64} onChange={event=>setNodeId(event.target.value)} autoComplete="off" spellCheck={false}/></label>
   <button type="button" disabled={busy||!profile} onClick={()=>onRegister(profile)}>{t('Guardar perfil','Save profile')}</button>
   <p>{t('Quando aparecer Ligado · identidade verificada, escolhe Usar este nó e abre Deploy. Para ter uma cópia disponível enquanto o teu nó está desligado, guarda também uma cópia noutro nó.','When Online · identity verified appears, select Use this node and open Deploy. For a copy to remain available while your node is off, also store a copy on another node.')}</p>
  </>}
  <div className="operator-guide-bottom"><button type="button" disabled={step===0} onClick={()=>setStep(step-1)}>{t('Anterior','Back')}</button>{step<3&&<button type="button" onClick={()=>setStep(step+1)}>{t('Próximo passo','Next step')} →</button>}</div>
  {message&&<p role="status">{message}</p>}
 </>;
}
