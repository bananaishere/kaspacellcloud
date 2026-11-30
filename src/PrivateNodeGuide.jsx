import {useContext,useEffect,useRef,useState} from 'react';
import {uiReact as React,LanguageContext} from './ui-language.jsx';
import {NodeInstallerLinks} from './NodeInstallerLinks.jsx';
import {NODE_INSTALL_COMMANDS,NODE_START_COMMANDS,NODE_CHECK_COMMAND} from './operator-setup.js';

export function PrivateNodeGuide({onClose}){
 const language=useContext(LanguageContext),t=(pt,en)=>language==='en'?en:pt;
 const [step,setStep]=useState(0),[message,setMessage]=useState('');
 const heading=useRef(null);
 useEffect(()=>{heading.current?.focus();setMessage('');},[step]);
 const labels=[t('Instalar','Install'),t('Iniciar em privado','Start privately'),t('Abrir a app local','Open the local app'),t('Autorizar o teu nó','Authorize your node')];
 const secondConfig='.local/private-8082/node.json';
 const secondStart=NODE_START_COMMANDS.replaceAll('cellcloud-node.json',secondConfig);
 const secondCheck=NODE_CHECK_COMMAND.replace('cellcloud-node.json',secondConfig);
 async function copy(value){
  try{await navigator.clipboard.writeText(value);setMessage(t('Copiado.','Copied.'));}
  catch{setMessage(t('Seleciona e copia o comando.','Select and copy the command.'));}
 }
 const command=value=><div className="operator-command"><div><button type="button" onClick={()=>copy(value)}>{t('Copiar comando','Copy command')}</button></div><pre>{value}</pre></div>;
 return <section className="operator-guide surface" aria-labelledby="private-node-guide-heading">
  <div className="surface-title"><span className="eyebrow">{t('NÓ PRIVADO','PRIVATE NODE')} · TESTNET-10</span><button type="button" onClick={onClose}>{t('Fechar guia','Close guide')}</button></div>
  <p>{t('Este percurso usa a app e o nó no mesmo computador. Dispensa portas abertas, domínio e registo público.','This setup runs the app and node on the same computer. It requires no open ports, domain or public registration.')}</p>
  <nav className="operator-guide-steps" aria-label={t('Passos do nó privado','Private node steps')}>{labels.map((label,index)=><button key={label} type="button" aria-current={step===index?'step':undefined} onClick={()=>setStep(index)}><span>{index+1}</span>{label}</button>)}</nav>
  <h3 id="private-node-guide-heading" tabIndex={-1} ref={heading}>{step+1}. {labels[step]}</h3>
  {step===0&&<><p>{t('Instala Git e Node.js 24. Se já tens o nó instalado, passa ao passo 2 e conserva a tua configuração.','Install Git and Node.js 24. If the node is already installed, skip to step 2 and keep your configuration.')}</p><NodeInstallerLinks/><p><a href="https://git-scm.com/downloads">{t('Descarregar Git','Download Git')}</a></p>{command('npm install --global pnpm@11.25.0\n'+NODE_INSTALL_COMMANDS)}</>}
  {step===1&&<><p>{t('Numa instalação nova, cria a configuração na pasta do nó. Se já tens cellcloud-node.json, usa o existente e conserva os valores data e expectedNodeId.','For a new installation, create the configuration in the node folder. If cellcloud-node.json already exists, use it and preserve data and expectedNodeId.')}</p>{command('node bin/cellcloud-node.mjs init --out cellcloud-node.json')}
   <p>{t('A configuração nova já vem em modo local. Se estiveres a reutilizar uma configuração, confirma estes campos e mantém o mesmo diretório de dados.','The new configuration already uses local mode. If you are reusing a configuration, check these fields and keep the same data directory.')}</p>
   <details><summary>{t('Campos para rever numa configuração existente','Fields to review in an existing configuration')}</summary><pre>{JSON.stringify({host:'127.0.0.1',port:8080,publicUrl:'ws://127.0.0.1:8080/peer',origins:['http://127.0.0.1:5191'],viewerOrigins:['http://{site}.viewer.localhost:5192'],publicUploads:{enabled:false},peers:[],relays:[],reverseProxyTls:false,tls:null},null,2)}</pre><p>{t('Aplica estes campos à configuração existente. Mantém data e expectedNodeId. Encerra qualquer proxy público que tenhas configurado para este nó.','Apply these fields to your existing configuration. Keep data and expectedNodeId. Stop any public reverse proxy you configured for this node.')}</p></details>{command(NODE_START_COMMANDS)}
   <p>{t('Deixa o nó a correr. Num segundo terminal na mesma pasta, verifica a ligação e guarda o nodeId público.','Keep the node running. In a second terminal in the same folder, check the connection and keep the public nodeId.')}</p>{command(NODE_CHECK_COMMAND)}
   <details>
    <summary>{t('Já tenho um nó público ligado no .exe','I already run a public node in the .exe')}</summary>
    <p>{t('Usa estes comandos em vez dos comandos acima. Criam uma configuração separada para o nó privado. O exemplo usa a porta 8082. Se estiver ocupada, escolhe outra porta livre.','Use these commands in place of the ones above. They create a separate private node configuration. The example uses port 8082. If it is occupied, choose another free port.')}</p>
    {command('node bin/cellcloud-node.mjs init --out '+secondConfig+' --port 8082\n'+secondStart)}
    <p>{t('Num segundo terminal, confirma a ligação.','In a second terminal, check the connection.')}</p>
    {command(secondCheck)}
   </details>
  </>}
  {step===2&&<><p>{t('Se já tens a CellCloud local em http://127.0.0.1:5191, abre-a. Caso contrário, num terminal aberto fora da pasta do nó, instala e compila a app.','If CellCloud is already running locally at http://127.0.0.1:5191, open it. Otherwise, use a terminal outside the node folder to install and build the app.')}</p>{command('git clone https://github.com/bananaishere/kaspacellcloud.git\ncd kaspacellcloud\npnpm install --frozen-lockfile\npnpm build')}
   <p>Windows PowerShell</p>{command("$env:CELLCLOUD_FRONTEND_PORT='5191'\npnpm preview")}
   <details><summary>macOS / Linux</summary>{command('CELLCLOUD_FRONTEND_PORT=5191 pnpm preview')}</details>
   <p>{t('Para abrir sites publicados, executa também pnpm viewer noutro terminal, na pasta kaspacellcloud.','To open published sites, also run pnpm viewer in another terminal from the kaspacellcloud folder.')}</p>
   <p>{t('Abre http://127.0.0.1:5191/#nodes no Chrome ou no navegador onde tens a carteira instalada.','Open http://127.0.0.1:5191/#nodes in Chrome or the browser with your wallet extension.')}</p></>}
  {step===3&&<><ol>
   <li>{t('Liga a tua carteira em Testnet-10. Em Nós de Armazenamento, expande O meu nó de armazenamento privado e introduz o endereço mostrado pelo diagnóstico, por exemplo ws://127.0.0.1:8082/peer se usaste a porta 8082. Compara a identidade com o nodeId do terminal antes de a aprovar.','Connect your Testnet-10 wallet. In Storage Nodes, expand My private storage node and enter the address shown by the diagnostic, for example ws://127.0.0.1:8082/peer if you used port 8082. Compare the identity with the nodeId in your terminal before approving it.')}</li>
   <li>{t('Abre Acesso privado do operador. Copia o valor token do ficheiro indicado por uploadTokenFile no log de arranque. Cola-o apenas na app local e carrega em Autorizar upload privado.','Open Private operator access. Copy the token value from the file shown as uploadTokenFile in the startup log. Paste it only into the local app and select Authorize private upload.')}</li>
   <li>{t('Segue para Deploy com a mesma carteira. A autorização do nó dá acesso ao armazenamento. O pagamento em tKAS é revisto e confirmado separadamente.','Continue to Deploy with the same wallet. Node authorization grants storage access. Review and confirm the tKAS payment separately.')}</li>
   </ol><p>{t('Guarda o token em privado. O link local abre neste computador enquanto o nó está ligado. Um nó privado limita o acesso ao serviço; os ficheiros de um deploy público continuam sem cifragem.','Keep the token private. The local link opens on this computer while the node is running. A private node restricts access to the service; public deployment files remain unencrypted.')}</p>
  </>}
  <div className="operator-guide-bottom"><button type="button" disabled={step===0} onClick={()=>setStep(step-1)}>{t('Anterior','Back')}</button>{step<3&&<button type="button" onClick={()=>setStep(step+1)}>{t('Próximo passo','Next step')} →</button>}</div>
  {message&&<p role="status">{message}</p>}
 </section>;
}
