import {useContext} from 'react';
import {uiReact as React,LanguageContext} from './ui-language.jsx';
import {PublicEndpointHelp,PublicHostnameSteps} from './PublicEndpointHelp.jsx';

const releases='https://github.com/bananaishere/Kaspa-CellCloud-Storage-Node/releases';
const release='windows-testnet.42';
const download=releases+'/download/'+release+'/CellCloud-Node-Testnet-0.2.0-testnet.42-Windows-x64.exe';

export function OperatorWindowsSteps({privateMode=false,embedded=false}){
 const language=useContext(LanguageContext),t=(pt,en)=>language==='en'?en:pt;
 const content=<>
  <div className="publication-actions">
   <a className="app-link" href={download}>{t('Descarregar para Windows x64','Download for Windows x64')} ↓</a>
   <a href={releases+'/tag/'+release} target="_blank" rel="noopener noreferrer">{t('Versão de teste e SHA-256','Test release and SHA-256')} ↗</a>
  </div>
  <p className="muted">{t('Esta versão de teste ainda não tem assinatura Authenticode. O Windows pode mostrar «Editor desconhecido». O SHA-256 na página da versão confirma a integridade do download.','This test release is not Authenticode-signed yet. Windows may show “Unknown publisher”. The SHA-256 on the release page verifies download integrity.')}</p>
  <ol>
   <li>{t('Executa o instalador e abre CellCloud Node. Já traz Node.js e Caddy. Para atualizar, para o nó, sai do programa e conserva a pasta de dados.','Run the installer and open CellCloud Node. Node.js and Caddy are included. To update, stop the node, exit the app and keep your data folder.')}</li>
   {privateMode?<><li>{t('Escolhe Privado neste computador, indica o espaço e carrega em Iniciar → Verificar ligação.','Select Private on this computer, set the storage limit, then choose Start → Check connection.')}</li>
    <li>{t('Na app local, liga a carteira Testnet-10 e usa o endereço e o Node ID mostrados. Autoriza uploads com o token da pasta do nó. Guarda o token contigo.','In the local app, connect your Testnet-10 wallet and use the displayed address and Node ID. Authorize uploads with the token in the node folder. Keep it private.')}</li></>:<>
    <li><PublicHostnameSteps/></li>
    <li>{t('Encaminha TCP 80 e 443 até ao PC e verifica a firewall. A porta 8080 fica local.','Forward TCP 80 and 443 to the PC and check the firewall. Port 8080 stays local.')} <PublicEndpointHelp caddyIncluded/></li>
    <li>{t('Escolhe Público da comunidade, preenche o nome e domínio e define o espaço. Para receber deploys, marca Aceitar uploads da comunidade por carteira. Carrega em Iniciar → Verificar ligação.','Choose Public community node, enter a name and hostname, and set the storage limit. To accept deployments, enable wallet-authorized community uploads. Choose Start → Check connection.')}</li>
    <li>{t('Confirma o HTTPS com dados móveis. Um 404 na raiz é normal se o certificado for aceite. Depois carrega em Abrir registo público no programa, submete a issue no GitHub e procura o nó em Disponibilidade dos nós de armazenamento.','Check HTTPS over mobile data. A 404 at the root is expected if the certificate is trusted. Then use Open public registration in the program, submit the GitHub issue and look for the node under Storage node availability.')}</li></>}
  </ol>
  {!privateMode&&<p className="muted">{t('Se o domínio abre por dados móveis, mas a verificação no PC falha, o router pode bloquear o acesso ao domínio a partir de casa. Podes verificar o WSS e registar o perfil noutra rede em «Já tenho um nó», com o endereço e o Node ID mostrados no programa. Mantém o PC ligado e sem suspensão enquanto o nó estiver disponível.','If the hostname opens over mobile data but the PC check fails, your router may block access from inside your home network. You can check WSS and register the profile from another network under “I already run a node”, using the address and Node ID shown in the installer. Keep the PC awake and the node running while it is available.')}</p>}
   {!privateMode&&<>
   <details className="node-network-options">
    <summary>{t('Nó a correr mas não aparece na app?','Node running but not in the app?')}</summary>
    <ol>
     <li>{t('No campo Domínio público usa apenas o hostname, por exemplo','In Public hostname use only the hostname, for example')} <code>kaspanode.duckdns.org</code>. {t('Não coloques','Do not paste')} <code>https://</code>, <code>wss://</code>, <code>/peer</code>, {t('uma porta ou um caminho.','a port, or a path.')}</li>
     <li>{t('Clica Iniciar nó e espera por Running. Depois usa Check connection e confirma o HTTPS/WSS a partir de dados móveis.','Click Start node and wait for Running. Then use Check connection and confirm HTTPS/WSS over mobile data.')}</li>
     <li>{t('Clica Open public registration, submete a issue no GitHub com o título exato','Click Open public registration, submit the GitHub issue with the exact title')} <code>[Testnet node] {t('o-teu-nome','your-name')}</code> {t('e o perfil gerado, e mantém a issue aberta.','and the generated profile, and keep the issue open.')}</li>
     <li>{t('Espera cerca de dois minutos, abre Nodes e clica Refresh directory. Issues antigas ou fechadas são ignoradas.','Wait about two minutes, open Nodes and click Refresh directory. Old or closed issues are ignored.')}</li>
    </ol>
   </details>
  </>}
  </>;
 return embedded?content:<details className="node-network-options node-windows-setup">
  <summary>{t('Windows · instalador .exe','Windows · .exe installer')}</summary>
  {content}
 </details>;
}
