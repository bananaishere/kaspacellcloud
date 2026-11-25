import {useContext,useEffect,useRef,useState} from 'react';
import {Link2,MonitorDown,Terminal} from 'lucide-react';
import {uiReact as React,LanguageContext} from './ui-language.jsx';
import {DirectOperatorGuide} from './OperatorGuide.jsx';
import {NodeCard} from './NodeCard.jsx';
import {OperatorWindowsSteps} from './OperatorWindowsSteps.jsx';
import {NODE_CHECK_COMMAND} from './operator-setup.js';
import {createRegistrationFeed} from './node-registrations.js';
import {scanNodeTopology} from './node-topology.js';
import {nodeProfile,nodeDirectory,storedNodeProfiles,storeNodeProfiles,parseNodeProfile,nodeSubmissionUrl,checkCommunityNode,DIRECTORY_LIMIT,STATUS_MAX_AGE} from './community-nodes.js';

export function CommunityNodes({onProfiles,busy=false,children}){
 const language=useContext(LanguageContext),t=(pt,en)=>language==='en'?en:pt;
 const [published,setPublished]=useState([]),[local,setLocal]=useState(()=>storedNodeProfiles(localStorage)),[discovered,setDiscovered]=useState([]),[scanNotice,setScanNotice]=useState(''),[reports,setReports]=useState({}),[clock,setClock]=useState(Date.now()),[checking,setChecking]=useState(false),[monitor,setMonitor]=useState(()=>{try{return localStorage.getItem('cellcloud-node-monitor')!=='off';}catch{return true;}}),[message,setMessage]=useState(''),[directoryError,setDirectoryError]=useState(false),[directoryRevision,setDirectoryRevision]=useState(0);
 const [name,setName]=useState(''),[url,setUrl]=useState(''),[nodeId,setNodeId]=useState(''),[importText,setImportText]=useState(''),[publicApproved,setPublicApproved]=useState(false),[candidate,setCandidate]=useState(null);
 const registrationEntry=useRef(null);
 const [operatorLink]=useState(()=>typeof location!=='undefined'&&new URLSearchParams(location.search).get('operator-guide')==='1');
 const [guideOpen,setGuideOpen]=useState(false);
 const [entryOpen,setEntryOpen]=useState(false),[registered,setRegistered]=useState([]),[registrationError,setRegistrationError]=useState(false);
 const publicMode=typeof window!=='undefined'&&(window.CELLCLOUD_CONFIG?.publicTestnet===true||window.CELLCLOUD_CONFIG?.communityTestnet===true),feed=useRef(null);if(!feed.current)feed.current=createRegistrationFeed();
 const mailOrigin=window.CELLCLOUD_CONFIG?.kasmailUrl;
 const [mailAvailable,setMailAvailable]=useState(null);
 const [mailOperators,setMailOperators]=useState(null);
 const running=useRef(false),controller=useRef(null),mounted=useRef(true),checkNow=useRef(null);
 const seeds=[...published,...local.filter(profile=>!published.some(p=>p.nodeId===profile.nodeId||p.url===profile.url))].slice(0,DIRECTORY_LIMIT);
 const baseline=seeds;const additions=registered.filter(profile=>!baseline.some(p=>p.nodeId===profile.nodeId||p.url===profile.url));
 const contacts=[...baseline,...additions].slice(0,DIRECTORY_LIMIT);
 const profiles=[...contacts,...discovered.filter(profile=>!contacts.some(p=>p.nodeId===profile.nodeId||p.url===profile.url))].slice(0,DIRECTORY_LIMIT);
 const seedKey=JSON.stringify(contacts);
 const profileKey=JSON.stringify(profiles.map(({discoveredFrom,...profile})=>profile));
 useEffect(()=>{onProfiles?.(JSON.parse(profileKey));},[onProfiles,profileKey]);
 useEffect(()=>{if(!publicMode)return;const abort=new AbortController();feed.current.load({signal:abort.signal}).then(value=>{if(!abort.signal.aborted){setRegistered(value.profiles);setRegistrationError(Boolean(value.error));}}).catch(()=>{});return()=>abort.abort();},[publicMode,directoryRevision]);
 useEffect(()=>{
  if(!publicMode||!mailOrigin)return;
  const abort=new AbortController();
  fetch('/api/mail-operators',{signal:AbortSignal.any([abort.signal,AbortSignal.timeout(12000)])})
   .then(response=>{if(!response.ok)throw Error('MAIL_OPERATORS_UNAVAILABLE');return response.json();})
   .then(status=>{if(!abort.signal.aborted)setMailOperators(status?.network==='testnet-10'&&Array.isArray(status.verified)&&status.verified.every(name=>typeof name==='string')?status.verified:null);})
   .catch(()=>{if(!abort.signal.aborted)setMailOperators(null);});
  return()=>abort.abort();
 },[publicMode,mailOrigin,directoryRevision]);
 useEffect(()=>{
  if(!publicMode||!mailOrigin)return;
  const abort=new AbortController();
  fetch(new URL('/api/mail-node-status',mailOrigin),{credentials:'omit',signal:AbortSignal.any([abort.signal,AbortSignal.timeout(12000)])})
   .then(response=>{if(!response.ok)throw Error('MAIL_STATUS_UNAVAILABLE');return response.json();})
   .then(status=>{if(!abort.signal.aborted)setMailAvailable(status?.network==='testnet-10'&&Number.isSafeInteger(status.available)&&status.available>=0?status.available:null);})
   .catch(()=>{if(!abort.signal.aborted)setMailAvailable(null);});
  return()=>abort.abort();
 },[publicMode,mailOrigin,directoryRevision]);
 const current=(report,profile)=>report&&report.url===profile.url&&clock-report.checkedAt<=STATUS_MAX_AGE;
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;controller.current?.abort();};},[]);
 useEffect(()=>{const abort=new AbortController();setDirectoryError(false);fetch('/testnet-peers.json',{signal:abort.signal,cache:'no-store'}).then(async response=>{if(!response.ok)throw Error('DIRECTORY_UNAVAILABLE');const text=await response.text();if(text.length>32768)throw Error('DIRECTORY_LIMIT');const peers=nodeDirectory(JSON.parse(text));if(mounted.current&&!abort.signal.aborted)setPublished(peers);}).catch(error=>{if(error.name!=='AbortError'&&mounted.current&&!abort.signal.aborted)setDirectoryError(true);});return()=>abort.abort();},[directoryRevision]);
 useEffect(()=>{const timer=setInterval(()=>setClock(Date.now()),10000);return()=>clearInterval(timer);},[]);
 async function checkAll(){
  if(running.current||!profiles.length)return;running.current=true;setChecking(true);const abort=new AbortController();controller.current=abort;
  try{
   const result=await scanNodeTopology(profiles,{normalize:nodeProfile,signal:abort.signal,probe:(profile,{signal})=>checkCommunityNode(profile,{approved:true,signal}),onReport:(profile,report)=>{if(mounted.current&&!abort.signal.aborted)setReports(prior=>({...prior,[profile.nodeId]:report}));}});
   if(mounted.current&&!abort.signal.aborted){setDiscovered(result.profiles.filter(p=>p.discoveredFrom));setScanNotice(result.conflicts.length?'conflict':result.skipped?'limit':'');}
  }finally{running.current=false;if(mounted.current){setChecking(false);setClock(Date.now());}}
 }
 checkNow.current=checkAll;
 useEffect(()=>{
  if(!monitor)return;
  const wake=()=>{if(document.visibilityState==='hidden'){controller.current?.abort();return;}setDirectoryRevision(value=>value+1);void checkNow.current();};
  if(document.visibilityState==='visible')void checkNow.current();
  const timer=setInterval(wake,30000);document.addEventListener('visibilitychange',wake);window.addEventListener('online',wake);
  return()=>{clearInterval(timer);document.removeEventListener('visibilitychange',wake);window.removeEventListener('online',wake);controller.current?.abort();};
 },[monitor,seedKey]);
 function save(profile){
  const same=published.find(p=>p.nodeId===profile.nodeId||p.url===profile.url);if(same&&(same.nodeId!==profile.nodeId||same.url!==profile.url))throw Error('DIRECTORY_IDENTITY_CONFLICT');
  const next=[profile,...local.filter(p=>p.nodeId!==profile.nodeId&&p.url!==profile.url)];if(next.length>DIRECTORY_LIMIT)throw Error('DIRECTORY_LIMIT');setLocal(storeNodeProfiles(localStorage,next));setCandidate(profile);setPublicApproved(false);setEntryOpen(true);setMessage(t('Perfil guardado neste navegador. Para aparecer automaticamente aos outros utilizadores, publica o registo no GitHub abaixo.','Profile saved in this browser. To appear automatically for other users, publish the GitHub registration below.'));
 }
 function explain(error){return ({PUBLIC_PROFILE_FIELDS_ONLY:t('O perfil só pode conter nome, endpoint, nodeId, versão do formato e rede. Remove tokens, chaves e outros campos.','A profile may contain only name, endpoint, nodeId, format version and network. Remove tokens, keys and other fields.'),NODE_NAME_AND_ID_REQUIRED:t('Indica um nome e o nodeId público de 64 caracteres hexadecimais mostrado pelo nó.','Enter a name and the 64-character hexadecimal public nodeId shown by the node.'),PUBLIC_WSS_HOSTNAME_REQUIRED:t('A candidatura exige um hostname público WSS com certificado válido. Localhost e endereços de rede privada não são nós públicos.','An application requires a public WSS hostname with a valid certificate. Localhost and private network addresses are not public nodes.'),PEER_REQUIRES_WSS_OR_LOCAL_WS:t('Usa um endereço wss://…/peer, sem credenciais, parâmetros ou fragmentos.','Use a wss://…/peer endpoint without credentials, query parameters or fragments.'),INVALID_PUBLIC_PROFILE_JSON:t('O perfil não é JSON válido. Não coles tokens, chaves ou seeds.','The profile is not valid JSON. Do not paste tokens, keys or seeds.'),TESTNET_PROFILE_REQUIRED:t('Esta entrada aceita apenas perfis Testnet-10 no formato versão 1.','This entry accepts only Testnet-10 profiles in format version 1.'),DIRECTORY_IDENTITY_CONFLICT:t('Esse endereço ou identidade já pertence a outro perfil aprovado.','That endpoint or identity belongs to another reviewed profile.')})[error.message]||error.message;}
 function submit(event){event.preventDefault();try{save(nodeProfile({version:1,networkId:'testnet-10',name:name.trim(),url:url.trim(),nodeId:nodeId.trim()}));}catch(error){setMessage(explain(error));}}
 function importProfile(){try{save(parseNodeProfile(importText));setImportText('');}catch(error){setMessage(explain(error));}}
 async function copyProfile(profile){try{const {discoveredFrom,...fields}=profile;await navigator.clipboard.writeText(JSON.stringify(nodeProfile(fields),null,2));setMessage(t('Perfil público copiado, sem credenciais.','Public profile copied without credentials.'));}catch{setMessage(t('Não foi possível copiar.','Could not copy.'));}}
 const online=profiles.filter(p=>current(reports[p.nodeId],p)&&reports[p.nodeId].online).length;
 useEffect(()=>{if(!publicMode)return;window.dispatchEvent(new CustomEvent('cellcloud:network',{detail:{registered:profiles.length,online,checking,nodes:profiles.map(profile=>({name:profile.name,nodeId:profile.nodeId,online:Boolean(current(reports[profile.nodeId],profile)&&reports[profile.nodeId].online)}))}}));},[publicMode,online,clock,checking,seedKey,discovered]);
 const ready=profiles.filter(profile=>{
  const report=reports[profile.nodeId];
  return current(report,profile)&&report.online&&report.publicUploads&&report.writesEnabled&&report.freeBytes>0;
 }).length;
 const metrics=[
  [online,t('Nós ativos','Online nodes')],
  [ready,t('Aceitam deploys','Accepting deployments')],
  [profiles.length,t('Nós conhecidos','Known nodes')]
 ];
 return <div className="community-nodes" aria-labelledby="community-nodes-heading">
  <section className="surface node-availability">
   <div className="surface-title">
    <h2 id="community-nodes-heading">{t('Disponibilidade da rede','Network availability')}</h2>
    <span className="status-badge">Testnet-10</span>
   </div>
   <div className="node-metrics">
    {metrics.map(([value,label])=><div key={label}><strong>{value}</strong><span>{label}</span></div>)}
    <div className="mail-operator-metric">
     <strong>{mailOperators?.length??'—'}</strong>
     <span>{t('Nós k@sMail verificados','Verified k@sMail nodes')}</span>
     {Boolean(mailOperators?.length)&&<small>{mailOperators.join(' · ')}</small>}
     {mailAvailable!==null&&<small>{t('Disponíveis para entrega no piloto','Available for pilot delivery')} · {mailAvailable}</small>}
    </div>
   </div>
   <p role="status">{checking?t('A verificar a rede…','Checking the network…'):!profiles.length?t('Ainda não há nós externos conhecidos.','No external nodes are known yet.'):!ready?t('Nenhum nó verificado aceita novos deploys neste momento.','No verified node is accepting new deployments right now.'):t('O Deploy escolhe automaticamente um nó público compatível.','Deploy automatically selects a compatible public node.')}</p>
   <details className="node-directory">
    <summary>{t('Consultar nós da comunidade','Browse community nodes')}</summary>
    <div className="node-directory-body">
     <p className="muted">{monitor?t('Atualização automática · 30 s','Auto-refresh · 30 s'):t('Atualização automática pausada','Auto-refresh paused')}</p>
       <details className="node-network-options"><summary>{t('Atualizar lista e opções da rede','Refresh list and network options')}</summary>  <div className="publication-actions"><button type="button" disabled={checking} onClick={()=>setDirectoryRevision(value=>value+1)}>{t('Atualizar diretório','Refresh directory')}</button><button type="button" disabled={checking||!profiles.length} onClick={checkAll}>{checking?t('A verificar nós…','Checking nodes…'):t('Verificar nós','Check nodes')}</button><label className="wallet-confirm"><input type="checkbox" checked={monitor} onChange={event=>{const enabled=event.target.checked;setMonitor(enabled);try{localStorage.setItem('cellcloud-node-monitor',enabled?'on':'off');}catch{}}}/>{t('Descoberta e disponibilidade automáticas','Automatic discovery and availability')}</label><a href="https://github.com/bananaishere/kaspa-cellcloud-node/issues?q=is%3Aissue%20is%3Aopen%20%22%5BTestnet%20node%5D%22" target="_blank" rel="noopener noreferrer">{t('Registos públicos no GitHub ↗','Public registrations on GitHub ↗')}</a></div></details>
    {registrationError&&<p role="status">{t('Não foi possível atualizar os registos do GitHub. Os contactos já conhecidos continuam a ser verificados; esta falha não indica que os nós estejam desligados.','Could not refresh GitHub registrations. Known contacts are still checked; this failure does not mean nodes are offline.')}</p>}{directoryError&&<p role="alert">{t('Não foi possível carregar o diretório público. Os perfis locais continuam separados; uma falha de diretório não significa que os nós estejam desligados.','Could not load the public directory. Local profiles remain separate; a directory failure does not mean nodes are offline.')}</p>}
    {scanNotice&&<p role="note">{scanNotice==='conflict'?t('Um anúncio conflituoso de endereço ou identidade foi ignorado. Os contactos conhecidos não foram substituídos.','A conflicting endpoint or identity announcement was ignored. Known contacts were not replaced.'):t('Foram ignorados contactos locais/incompatíveis ou acima do limite de 16 nós por consulta.','Local/incompatible contacts or contacts beyond the 16-node scan limit were skipped.')}</p>}<div className="node-detail-grid">{profiles.map(profile=>{const report=reports[profile.nodeId],fresh=current(report,profile),approved=published.some(p=>p.nodeId===profile.nodeId);return <article className="peer-library-card" key={profile.nodeId}><div className="surface-title"><h3>{profile.name}</h3><span className="status-badge">{!fresh?t('Por verificar','Not checked'):report.online?t('Ligado · identidade verificada','Online · identity verified'):t('Indisponível nesta verificação','Unavailable at this check')}</span></div><p>{!fresh?t('A aguardar verificação automática.','Waiting for an automatic check.'):!report.online?t('Não responde neste momento.','Not responding right now.'):report.publicUploads&&report.writesEnabled&&report.freeBytes>0?t('Disponível para novos deploys.','Available for new deployments.'):t('Disponível para leitura.','Available for reading.')}</p><details><summary>{t('Detalhes do nó','Node details')}</summary><p>{profile.url}</p><p className="muted">{approved?t('Diretório revisto','Reviewed directory'):registered.some(p=>p.nodeId===profile.nodeId)?t('Registado no GitHub · anúncio do operador','Registered on GitHub · operator announcement'):profile.discoveredFrom?t('Descoberto por um nó da rede · identidade verificada separadamente','Discovered through a network node · identity checked separately'):t('Perfil local · não publicado','Local profile · not published')}</p>{report&&<p>{t('Última verificação','Last check')}: {new Date(report.checkedAt).toLocaleString(language)}{!fresh?' · '+t('Estado desatualizado','Stale status'):''}</p>}{fresh&&report.online&&<p>{report.writesEnabled&&report.freeBytes>0?report.publicUploads?t('Uploads públicos por carteira disponíveis · sem token do operador.','Public wallet uploads available · no operator token.'):t('Apenas upload privado. O operador ainda não ativou o acesso por carteira.','Private uploads only. The operator has not enabled wallet access yet.'):t('Ligado para leitura; uploads indisponíveis ou sem espaço livre.','Online for reads; uploads unavailable or no free space.')}</p>}{fresh&&report.online&&<p>{report.sync.available?`${t('Sincronização declarada','Reported synchronization')}: ${report.sync.online}/${report.sync.configured} peers · ${report.sync.pending} ${t('pendentes','pending')}`:t('Estado de replicação não disponível.','Replication status unavailable.')}</p>}{fresh&&!report.online&&<p>{t('Confirma endpoint WSS, certificado, origem autorizada e identidade.','Check the WSS endpoint, certificate, allowed origin and identity.')} <code>{report.error}</code></p>}<details><summary>{t('Identidade pública','Public identity')}</summary><code>{profile.nodeId}</code></details></details><details><summary>{t('Partilhar ou gerir perfil','Share or manage profile')}</summary><div className="publication-actions"><button type="button" onClick={()=>copyProfile(profile)}>{t('Copiar perfil','Copy profile')}</button>{local.some(p=>p.nodeId===profile.nodeId)&&!approved&&<button type="button" disabled={checking} onClick={()=>{try{setLocal(storeNodeProfiles(localStorage,local.filter(p=>p.nodeId!==profile.nodeId)));}catch(error){setMessage(error.message);}}}>{t('Remover desta lista local','Remove from local list')}</button>}</div></details></article>;})}</div>

     <details><summary>{t('Como é verificado o estado?','How is availability checked?')}</summary><p className="muted">{t('Ligado significa que este navegador verificou agora o handshake assinado. Não prova retenção, capacidade física, alcance noutras redes ou recompensas. O diretório inicial é revisto; os vizinhos são descobertos a partir dos anúncios assinados dos nós. Isto não inscreve automaticamente um nó isolado nem autoriza uploads ou replicação.','Online means this browser recently verified the signed handshake. It does not prove retention, physical capacity, reachability on other networks or rewards. The initial directory is reviewed; neighbours are discovered from signed node announcements. This does not enrol an isolated node or authorize uploads or replication.')}</p></details>
    </div>
   </details>
  </section>
  <NodeCard title={t('Ligar um nó público','Connect a public node')} description={t('Escolhe se vais instalar um nó novo ou ligar um que já está a correr.','Choose whether to install a new node or connect one already running.')} initiallyOpen={operatorLink}>
   <div className="node-install-options" aria-label={t('Opções de instalação','Installation options')}>
    <details className="node-setup-path node-install-windows">
     <summary><span className="node-setup-symbol"><MonitorDown size={20} aria-hidden="true"/></span><span><strong>{t('Instalador Windows','Windows installer')}</strong><small>{t('Instalação guiada com o ficheiro .exe.','Guided setup with the .exe file.')}</small></span><span className="node-card-chevron" aria-hidden="true">⌄</span></summary>
     <div className="node-setup-body"><OperatorWindowsSteps embedded/></div>
    </details>
    <details className="node-setup-path node-install-terminal" open={guideOpen} onToggle={event=>setGuideOpen(event.currentTarget.open)}>
     <summary><span className="node-setup-symbol"><Terminal size={20} aria-hidden="true"/></span><span><strong>{t('Instalar por terminal','Install from a terminal')}</strong><small>{t('Comandos para Windows, Linux e macOS.','Commands for Windows, Linux and macOS.')}</small></span><span className="node-card-chevron" aria-hidden="true">⌄</span></summary>
     <div className="node-setup-body">
      {guideOpen&&<DirectOperatorGuide busy={busy} onClose={()=>setGuideOpen(false)} onRegister={profile=>{
       save(profile);setName(profile.name);setUrl(profile.url);setNodeId(profile.nodeId);setGuideOpen(false);
       requestAnimationFrame(()=>registrationEntry.current?.scrollIntoView({behavior:'smooth',block:'start'}));
      }}/>}
     </div>
    </details>
   </div>
   <details ref={registrationEntry} className="community-entry node-setup-path node-existing-setup" open={entryOpen} onToggle={event=>setEntryOpen(event.currentTarget.open)}><summary><span className="node-setup-symbol"><Link2 size={20} aria-hidden="true"/></span><span><strong>{t('Já tenho um nó','I already run a node')}</strong><small>{t('Verifica ou regista o nó que já está a correr.','Verify or register a node you already run.')}</small></span><span className="node-card-chevron" aria-hidden="true">⌄</span></summary>
    <div className="node-setup-body">
    <ol>
     <li>{t('No programa, escolhe Verificar ligação. Se usas terminal, corre doctor com o ficheiro de configuração que o teu serviço usa. Confirma Testnet-10, o endereço WSS e o Node ID.','In the program, choose Check connection. If you use a terminal, run doctor with the config file your service uses. Confirm Testnet-10, the WSS address and Node ID.')}</li>
     <li>{t('Se o nó já estiver registado, consulta o estado em Disponibilidade da rede. Usa o formulário abaixo apenas para registar um nó novo no diretório ou importar o perfil neste navegador.','If your node is already registered, check it under Network availability. Use the form below to register a node for the first time or import its profile into this browser.')}</li>
     <li>{t('Para aceitar deploys, ativa os uploads públicos por carteira no programa (ou publicUploads.enabled no ficheiro de configuração) e reinicia o serviço.','To accept deployments, enable public wallet uploads in the program (or publicUploads.enabled in the config file) and restart the service.')}</li>
    </ol>
    <details className="node-network-options">
     <summary>{t('Ver o comando de diagnóstico','Show the diagnostic command')}</summary>
     <div className="operator-command"><pre>{NODE_CHECK_COMMAND}</pre></div>
     <p>{t('Corre o comando na pasta do nó. Se usas outro ficheiro de configuração, substitui cellcloud-node.json pelo caminho desse ficheiro.','Run the command from the node folder. If you use a different config file, replace cellcloud-node.json with that file’s path.')}</p>
    </details>
    <p>{t('Partilha apenas dados públicos. O operador deve autorizar esta origem exata na configuração do nó:','Share public data only. The operator must allow this exact origin in the node configuration:')} <code>{location.origin}</code></p><form onSubmit={submit}><div className="peer-fields"><label>{t('Nome do nó','Node name')}<input value={name} onChange={event=>{setName(event.target.value);setCandidate(null);setPublicApproved(false);}} maxLength={60} required/></label><label>{t('Endereço WSS público','Public WSS endpoint')}<input type="url" value={url} onChange={event=>{setUrl(event.target.value);setCandidate(null);setPublicApproved(false);}} placeholder="wss://node.example.com/peer" required/></label><label>nodeId {t('público','public')}<input value={nodeId} onChange={event=>{setNodeId(event.target.value);setCandidate(null);setPublicApproved(false);}} spellCheck={false} autoComplete="off" maxLength={64} required/></label></div><button type="submit" disabled={checking}>{t('Guardar e preparar registo no GitHub','Save and prepare GitHub registration')}</button></form>
  <details><summary>{t('Importar perfil público JSON','Import public JSON profile')}</summary><label>{t('Perfil público, sem token ou chave privada','Public profile, without a token or private key')}<textarea value={importText} onChange={event=>setImportText(event.target.value)} rows={5} maxLength={4096}/></label><button type="button" disabled={checking||!importText} onClick={importProfile}>{t('Importar nesta lista','Import into this list')}</button></details>
  {candidate&&<div className="access-note"><div><p>{t('O link prepara o título e o perfil público. Mantém o título indicado abaixo, publica a issue no GitHub e deixa-a aberta. A app recolhe o registo em cerca de dois minutos.','The link prepares the title and public profile. Keep the title shown below, submit the issue on GitHub and leave it open. The app picks up the registration in about two minutes.')}</p><p><code>[Testnet node] {candidate.name}</code></p><label className="wallet-confirm"><input type="checkbox" checked={publicApproved} onChange={event=>setPublicApproved(event.target.checked)}/>{t('Confirmo que este perfil contém apenas dados públicos, sem credenciais.','I confirm this profile contains public data only, without credentials.')}</label>{publicApproved&&<a className="app-link" href={nodeSubmissionUrl(candidate)} target="_blank" rel="noopener noreferrer">{t('Publicar registo no GitHub ↗','Publish registration on GitHub ↗')}</a>}<button type="button" onClick={()=>copyProfile(candidate)}>{t('Copiar perfil público','Copy public profile')}</button></div></div>}
    </div>
   </details>
   <details className="node-network-options"><summary>{t('O meu nó não aparece ou não aceita deploys','My node is missing or not accepting deployments')}</summary>
    <ul>
     <li><strong>{t('Não aparece na lista.','Missing from the list.')}</strong> {t('Confirma que publicaste uma issue aberta no GitHub. O título deve começar exatamente por','Make sure you submitted an open GitHub issue. Its title must start exactly with')} <code>[Testnet node]</code> {t('seguido de um espaço e do nome do nó. O perfil público deve estar num bloco de código marcado como','followed by a space and the node name. Put the public profile in a fenced code block marked')} <code>json</code>. {t('Aguarda cerca de dois minutos e atualiza a lista.','Wait about two minutes and refresh the list.')}</li>
     <li><strong>{t('Aparece como indisponível.','Listed as unavailable.')}</strong> {t('Confirma que o nó está a correr e verifica o endereço WSS, o certificado, a origem da app autorizada e o nodeId do registo.','Make sure the node is running and check its WSS address, certificate, allowed app origin and registered nodeId.')}</li>
     <li><strong>{t('Está online, mas só aceita leitura.','Online, but available for reads only.')}</strong> {t('Para receber deploys da comunidade, ativa','To accept community deployments, set')} <code>publicUploads.enabled</code> {t('com o valor','to')} <code>true</code> {t('e reinicia o nó. Confirma também que há espaço disponível. Guarda o token privado contigo.','and restart the node. Check that it has free storage. Keep the private token to yourself.')}</li>
    </ul>
   </details>
   {message&&<p role="status">{message}</p>}
  </NodeCard>
  {children}
  <NodeCard title={t('k@sMail para operadores','k@sMail for operators')} description={t('Serviço de correio opcional, com configuração e registo próprios.','Optional mail service with its own setup and registration.')}>
   <div className="node-install-options">
   <details className="node-setup-path node-install-windows">
    <summary><span className="node-setup-symbol"><MonitorDown size={20} aria-hidden="true"/></span><span><strong>{t('Ativar no programa Windows','Enable in the Windows program')}</strong><small>{t('Usa o mesmo domínio do nó público.','Use your public node’s hostname.')}</small></span><span className="node-card-chevron" aria-hidden="true">⌄</span></summary>
    <div className="node-setup-body"><ol>
     <li>{t('Com o nó parado, seleciona Público da comunidade e ativa k@sMail. Mantém os valores predefinidos: 8080 para ficheiros e 8081 para correio. Só precisas de mudar a porta local do correio se 8081 já estiver ocupada.','With the node stopped, select Public community node and enable k@sMail. Keep the defaults: 8080 for files and 8081 for mail. Change the local mail port only if 8081 is already in use.')}</li>
     <li>{t('Inicia o nó, usa Verificar k@sMail e abre o registo de correio no GitHub.','Start the node, use Check k@sMail, and open the mail registration on GitHub.')}</li>
    </ol><p>{t('O Caddy usa o HTTPS do mesmo domínio e encaminha /kasmail/v1/ para a porta local do correio. As regras TCP 80 e 443 do nó público já servem para o k@sMail. A porta 8081 fica no PC.','Caddy uses the same hostname over HTTPS and forwards /kasmail/v1/ to the local mail port. The public node’s TCP 80 and 443 router rules also serve k@sMail. Port 8081 stays on the PC.')}</p><p>{t('O perfil de correio precisa de aprovação no piloto antes de encaminhar mensagens.','The mail profile needs pilot approval before it can handle delivery.')}</p></div>
   </details>
   <details className="node-setup-path node-install-terminal">
    <summary><span className="node-setup-symbol"><Terminal size={20} aria-hidden="true"/></span><span><strong>{t('Configurar por terminal','Set up from a terminal')}</strong><small>{t('Instala e regista o serviço de correio independente.','Install and register the standalone mail service.')}</small></span><span className="node-card-chevron" aria-hidden="true">⌄</span></summary>
    <div className="node-setup-body">
   <ol>
    <li><a href="https://kasmail-cellcloud-nodes-bananalab360.vercel.app/kasmail-operator-testnet.zip">{t('Descarregar o pacote de correio','Download the mail operator kit')}</a>. {t('Segue o README do pacote para iniciar o serviço de correio. Pode correr na mesma máquina que o nó de ficheiros.','Follow the kit README to start the mail service. It can run on the same machine as the file node.')}</li>
    <li>{t('No proxy HTTPS, encaminha o caminho do correio para o serviço local, normalmente em 127.0.0.1:8081. Reutiliza as regras TCP 80 e 443 existentes no router. O endereço HTTPS público termina em','In the HTTPS proxy, route the mail path to the local service, normally on 127.0.0.1:8081. Reuse the router’s existing TCP 80 and 443 rules. The public HTTPS address ends in')} <code>/kasmail/v1/</code>.</li>
    <li><a href="https://github.com/bananaishere/kaspa-cellcloud-node/issues/new?title=%5BTestnet%20mail%5D%20" target="_blank" rel="noopener noreferrer">{t('Registar o correio no GitHub','Register the mail node on GitHub')}</a>. {t('Mantém o prefixo','Keep the prefix')} <code>[Testnet mail]</code> {t('e cola apenas o perfil público num bloco','and paste only the public profile in a')} <code>json</code>.</li>
    <li>{t('Após a revisão do perfil, consulta o cartão Nós k@sMail verificados. A ativação para entrega no piloto é um passo separado.','After profile review, check the Verified k@sMail nodes card. Pilot delivery is enabled separately.')}</li>
   </ol>
    </div>
   </details>
   </div>
   <a className="app-link" href="https://kasmail-cellcloud-nodes-bananalab360.vercel.app/" target="_blank" rel="noopener noreferrer">{t('Abrir k@sMail','Open k@sMail')} ↗</a>
  </NodeCard>
  <NodeCard title={t('Replicação manual de ficheiros','Manual file replication')} description={t('Ensaio avançado de recuperação entre dois operadores.','Advanced recovery test between two operators.')}>
   <ol>
    <li>{t('Combina o teste com o outro operador e troca o endereço WSS e o Node ID. Cada operador adiciona o outro no próprio nó.','Agree to the test with the other operator and exchange WSS addresses and Node IDs. Each operator adds the other on their own node.')}</li>
    <li>{t('No Windows, usa Parar → Replicação → Adicionar nó → Guardar → Iniciar. No terminal, adiciona o nó à lista peers da configuração e reinicia o serviço.','On Windows, use Stop → Replication → Add peer → Save → Start. On the CLI, add the peer to the configuration and restart the service.')}</li>
    <li>{t('Confirma a cópia pelo ID do manifesto e usa um link com ambos os endereços antes de testar uma falha. As publicações já confirmadas podem sincronizar sem novo pagamento.','Verify the copy by manifest ID and use a link with both endpoints before testing a failure. Confirmed publications can synchronize without a new payment.')}</li>
   </ol>
   <p>{t('O registo público permite descobrir o nó. A participação neste ensaio é opcional e pode incluir outras publicações públicas confirmadas. A replicação de correio é separada.','Public registration makes the node discoverable. This test is optional and can include other confirmed public publications. Mail replication is separate.')}</p>
  </NodeCard>
 </div>;
}
