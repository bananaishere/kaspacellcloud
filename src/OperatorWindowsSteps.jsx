import {useContext} from 'react';
import {uiReact as React,LanguageContext} from './ui-language.jsx';

const releases='https://github.com/bananaishere/kaspa-cellcloud-node/releases';
const release='windows-testnet.9';
const download=releases+'/download/'+release+'/CellCloud-Node-Testnet-0.2.0-testnet.9-Windows-x64.exe';

export function OperatorWindowsSteps({privateMode=false,embedded=false}){
 const language=useContext(LanguageContext),t=(pt,en)=>language==='en'?en:pt;
 const content=<>
  <div className="publication-actions">
   <a className="app-link" href={download}>{t('Descarregar para Windows x64','Download for Windows x64')} ↓</a>
   <a href={releases+'/tag/'+release} target="_blank" rel="noopener noreferrer">{t('Versão de teste e SHA-256','Test release and SHA-256')} ↗</a>
  </div>
  <ol>
   <li>{t('Executa o instalador e abre CellCloud Node. Para atualizar, fecha o programa e conserva a pasta de dados.','Run the installer and open CellCloud Node. To update, close the program and keep your data folder.')}</li>
   {privateMode?<><li>{t('Escolhe Privado neste computador, indica o espaço e carrega em Iniciar → Verificar ligação.','Select Private on this computer, set the storage limit, then choose Start → Check connection.')}</li>
    <li>{t('Na app local, liga a carteira Testnet-10 e usa o endereço e o Node ID mostrados. Autoriza uploads com o token da pasta do nó. Guarda o token contigo.','In the local app, connect your Testnet-10 wallet and use the displayed address and Node ID. Authorize uploads with the token in the node folder. Keep it private.')}</li></>:<>
    <li>{t('Aponta um domínio para o teu IP público e encaminha TCP 80 e 443 até ao PC. Se tens dois routers, encaminha do primeiro para o IP WAN do segundo e do segundo para o PC. A porta 8080 fica local.','Point a hostname at your public IP and forward TCP 80 and 443 to the PC. With two routers, forward from the first to the second router’s WAN IP, then from the second to the PC. Port 8080 stays local.')}</li>
    <li>{t('Escolhe Público da comunidade, preenche o nome e domínio e define o espaço. Para receber deploys, marca Aceitar uploads da comunidade por carteira. Carrega em Iniciar → Verificar ligação.','Choose Public community node, enter a name and hostname, and set the storage limit. To accept deployments, enable wallet-authorized community uploads. Choose Start → Check connection.')}</li>
    <li>{t('Confirma o HTTPS com dados móveis. Um 404 na raiz é normal se o certificado for aceite. Depois carrega em Abrir registo público no programa, submete a issue no GitHub e procura o nó em Disponibilidade da rede.','Check HTTPS over mobile data. A 404 at the root is expected if the certificate is trusted. Then use Open public registration in the program, submit the GitHub issue and look for the node under Network availability.')}</li></>}
  </ol>
  {privateMode&&<p>{t('Podes manter um nó público e um privado no mesmo PC com pastas, Node IDs e portas diferentes. O programa gere um nó de cada vez. Para os manter ligados em simultâneo, usa o programa para o público e o terminal para o privado, com uma porta local livre, por exemplo 8081.','You can run a public and a private node on one PC with separate folders, Node IDs and ports. The program manages one node at a time. To keep both running, use it for the public node and run the private node from a terminal on a free local port, for example 8081.')}</p>}
  {!privateMode&&<p>{t('Se a linha usa CGNAT ou o router da operadora está bloqueado, pergunta à operadora se podes receber ligações públicas.','If your line uses CGNAT or the ISP router is locked, ask the ISP whether your line can accept public connections.')}</p>}
 </>;
 return embedded?content:<details className="node-network-options node-windows-setup">
  <summary>{t('Windows · instalador .exe','Windows · .exe installer')}</summary>
  {content}
 </details>;
}
