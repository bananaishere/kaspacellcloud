import {useContext,useEffect,useState} from 'react';
import {uiReact as React,LanguageContext} from './ui-language.jsx';
import {PeerClient} from './peer-client.js';
import {Database,Copy,KeyRound,Plus,RefreshCw,ShieldCheck,Trash2} from 'lucide-react';

const errors={
 ORBIT_OPERATOR_REQUIRED:['Precisas do token de operador do nó.','The node operator token is required.'],
 ORBIT_PROJECT_NOT_FOUND:['Projeto Orbit não encontrado.','Orbit project not found.'],
 ORBIT_PROJECT_LIMIT:['Este nó já tem o número máximo de projetos Orbit.','This node already has the maximum number of Orbit projects.'],
 ORBIT_PROJECT_EXPIRED:['A licença deste projeto expirou. Ativa uma licença nova.','This project licence has expired. Activate a new licence.'],
 ORBIT_APP_KEY_INVALID:['A chave pública do projeto não corresponde.','The project public key does not match.'],
 ORBIT_ORIGIN_DENIED:['A origem da app não está autorizada neste projeto.','The app origin is not authorised for this project.'],
 ORBIT_SIGNATURE_INVALID:['A assinatura da carteira não é válida.','The wallet signature is not valid.'],
 ORBIT_LICENSE_INVALID:['A licença não é válida para este projeto.','The licence is not valid for this project.'],
 ORBIT_LICENSE_EXPIRED:['A licença expirou.','The licence has expired.'],
 ORBIT_SESSION_REQUIRED:['A sessão expirou. Volta a entrar com a carteira.','The session expired. Sign in with the wallet again.'],
 ORBIT_DISABLED:['Este nó ainda não tem o módulo Orbit. Atualiza o nó.','This node does not have the Orbit module yet. Update the node.'],
 PEER_IDENTITY_CHANGED:['A identidade do nó mudou. Confirma o novo nodeId.','The node identity changed. Check the new nodeId.'],
 PEER_CONNECTION_FAILED:['Não foi possível ligar ao nó. Confirma o URL e o WSS.','Could not connect to the node. Check the URL and WSS.'],
 PEER_IDENTITY_INVALID:['O nó devolveu uma identidade inválida.','The node returned an invalid identity.']
};

export function OrbitPanel(){
 const language=useContext(LanguageContext),en=language==='en',t=(pt,english)=>en?english:pt;
 const defaultUrl=()=>{try{return localStorage.getItem('cellcloud-orbit-url')||(location.protocol==='https:'?'wss://cellcloud-banana.duckdns.org/peer':'ws://127.0.0.1:8080/peer');}catch{return 'ws://127.0.0.1:8080/peer';}};
 const [url,setUrl]=useState(defaultUrl);
 const [token,setToken]=useState(()=>{try{return sessionStorage.getItem('cellcloud-orbit-token')||'';}catch{return '';}});
 const [peer,setPeer]=useState(null),[hello,setHello]=useState(null),[trusted,setTrusted]=useState(false),[authed,setAuthed]=useState(false);
 const [projects,setProjects]=useState([]),[selected,setSelected]=useState(null),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const [name,setName]=useState(''),[owner,setOwner]=useState(''),[appOrigin,setAppOrigin]=useState('https://kaspacell.cloud'),[license,setLicense]=useState('');
 const [copied,setCopied]=useState('');
 useEffect(()=>()=>{peer?.close();},[peer]);
 const report=error=>setMessage((errors[error?.message]||[])[en?1:0]||error?.message||String(error));
 const reset=()=>{setPeer(null);setHello(null);setTrusted(false);setAuthed(false);setProjects([]);setSelected(null);setMessage('');};
 async function connect(){
  if(busy)return;setBusy(true);setMessage('');peer?.close();
  try{
   reset();const client=new PeerClient({url,network:'testnet-10',pin:''});const body=await client.connect();
   setPeer(client);setHello(body);try{localStorage.setItem('cellcloud-orbit-url',url);}catch{}
   const saved=localStorage.getItem('cellcloud-orbit-pin:'+url);
   if(saved===body.nodeId){client.trust(body.nodeId);setTrusted(true);}
  }catch(error){report(error);}finally{setBusy(false);}
 }
 function trust(){
  if(!peer||!hello)return;peer.trust(hello.nodeId);try{localStorage.setItem('cellcloud-orbit-pin:'+url,hello.nodeId);}catch{}setTrusted(true);setMessage('');
 }
 async function authenticate(){
  if(!peer||!trusted||busy)return;setBusy(true);setMessage('');
  try{
   await peer.request('auth',{token});try{sessionStorage.setItem('cellcloud-orbit-token',token);}catch{}
   setAuthed(true);await loadProjects();
  }catch(error){report(error);}finally{setBusy(false);}
 }
 async function loadProjects(){
  if(!peer)return;const result=await peer.request('orbitProjectList',{});setProjects(result.projects||[]);if(selected)setSelected((result.projects||[]).find(project=>project.id===selected.id)||null);
 }
 async function createProject(event){
  event.preventDefault();if(!peer||busy)return;setBusy(true);setMessage('');
  try{
   const result=await peer.request('orbitProjectCreate',{name,owner:owner.trim(),appOrigin:appOrigin.trim()});
   setName('');await loadProjects();setSelected(result.project);setMessage(t('Projeto criado com licença de piloto de 6 meses.','Project created with a six-month pilot licence.'));
  }catch(error){report(error);}finally{setBusy(false);}
 }
 async function useWallet(){
  try{
   const kasware=window.kasware;
   if(kasware){
    let accounts=typeof kasware.getAccounts==='function'?await kasware.getAccounts():null;
    if(!accounts?.length&&typeof kasware.requestAccounts==='function')accounts=await kasware.requestAccounts();
    if(accounts?.[0]){setOwner(accounts[0]);return;}
   }
   const kastle=window.kastle;
   if(kastle?.getAccount){const account=await kastle.getAccount();if(account?.address){setOwner(account.address);return;}}
   setMessage(t('Liga a carteira KasWare ou Kastle e tenta outra vez.','Connect KasWare or Kastle and try again.'));
  }catch(error){report(error);}
 }
 async function activateLicense(){
  if(!peer||!selected||busy)return;setBusy(true);setMessage('');
  try{
   const parsed=JSON.parse(license);const result=await peer.request('orbitLicenseActivate',{projectId:selected.id,license:parsed});
   await loadProjects();setSelected(result.project);setLicense('');setMessage(t('Licença ativada.','Licence activated.'));
  }catch(error){report(error);}finally{setBusy(false);}
 }
 async function removeProject(project){
  if(!peer||busy||!confirm(t('Apagar este projeto e todos os registos cifrados?','Delete this project and every encrypted record?')))return;setBusy(true);setMessage('');
  try{await peer.request('orbitProjectDelete',{projectId:project.id});if(selected?.id===project.id)setSelected(null);await loadProjects();setMessage(t('Projeto apagado.','Project deleted.'));}catch(error){report(error);}finally{setBusy(false);}
 }
 async function copyConfig(project){
  const config={url,network:'testnet-10',projectId:project.id,appKey:project.appKey,...(hello?{nodeId:hello.nodeId}:{})};
  try{await navigator.clipboard.writeText(JSON.stringify(config,null,2));setCopied(project.id);setTimeout(()=>setCopied(''),3000);}catch{setMessage(t('Não foi possível copiar.','Could not copy.'));}
 }
 const date=value=>{try{return new Date(value).toLocaleDateString(en?'en-GB':'pt-PT');}catch{return '—';}};
 return <div className="orbit-panel">
  <section className="surface">
   <div className="surface-title"><h2>Orbit</h2><span className="status-badge">{t('250 tKAS / 6 meses','250 tKAS / 6 months')}</span></div>
   <p className="muted">{t('Base de dados privada para apps, no teu nó. O dono vê apenas metadados; o conteúdo fica cifrado com a chave da carteira de cada utilizador.','Private app database on your node. The owner sees metadata only; content is encrypted with each user’s wallet-derived key.')}</p>
   <div className="peer-fields orbit-connection">
    <label>{t('URL do nó','Node URL')}<input value={url} onChange={event=>setUrl(event.target.value)} placeholder="wss://o-teu-no/peer"/></label>
    <label>{t('Token de operador','Operator token')}<input type="password" value={token} onChange={event=>setToken(event.target.value)} autoComplete="off"/></label>
    <button type="button" disabled={busy} onClick={connect}>{t('Ligar ao nó','Connect node')}</button>
   </div>
   <small className="muted">{t('O token de operador fica em storage/upload-token.private.json na pasta de dados do nó. Nunca o publiques.','The operator token is in storage/upload-token.private.json inside the node data folder. Never publish it.')}</small>
   {hello&&<div className="orbit-connection-status"><span className="muted">nodeId</span><code>{hello.nodeId}</code>{!trusted?<button type="button" className="secondary" disabled={busy} onClick={trust}>{t('Confiar neste nó','Trust this node')}</button>:<span className="status-badge">{t('Nó verificado','Node verified')}</span>}</div>}
   {trusted&&!authed&&<div className="peer-fields"><label>{t('Token do nó','Node token')}<input type="password" value={token} onChange={event=>setToken(event.target.value)} autoComplete="off"/></label><button type="button" disabled={busy} onClick={authenticate}>{t('Entrar','Sign in')}</button></div>}
  </section>

  {message&&<p className="access-note" role="status">{message}</p>}

  {authed&&<>
   <section className="surface">
    <div className="surface-title"><h2>{t('Projetos','Projects')}</h2><button type="button" className="secondary" disabled={busy} onClick={()=>loadProjects()}><RefreshCw size={14}/>{t('Atualizar','Refresh')}</button></div>
    <div className="orbit-project-grid">{projects.map(project=><button type="button" key={project.id} aria-pressed={selected?.id===project.id} onClick={()=>setSelected(project)}><Database size={18}/><span><strong>{project.name}</strong><small>{project.license.status==='active'?t('Licença ativa','Active licence'):t('Licença de piloto','Pilot licence')} · {date(project.license.expiresAt)}</small></span></button>)}</div>
    {!projects.length&&<p className="muted">{t('Ainda não há projetos. Cria o primeiro abaixo.','No projects yet. Create the first one below.')}</p>}
    <form className="orbit-create" onSubmit={createProject}>
     <h3>{t('Novo projeto','New project')}</h3>
     <div className="peer-fields">
      <label>{t('Nome','Name')}<input required maxLength={80} value={name} onChange={event=>setName(event.target.value)} placeholder="Notas"/></label>
      <label>{t('Carteira do dono (Testnet-10)','Owner wallet (Testnet-10)')}<input required value={owner} onChange={event=>setOwner(event.target.value)} placeholder="kaspatest:..."/><button type="button" className="secondary small" onClick={useWallet}>{t('Usar a minha carteira','Use my wallet')}</button></label>
      <label>{t('Origem da app','App origin')}<input required value={appOrigin} onChange={event=>setAppOrigin(event.target.value)} placeholder="https://kaspacell.cloud"/></label>
      <button type="submit" disabled={busy}><Plus size={15}/>{t('Criar projeto','Create project')}</button>
     </div>
    </form>
   </section>

   {selected&&<section className="surface">
    <div className="surface-title"><h2>{selected.name}</h2><button type="button" className="secondary" disabled={busy} onClick={()=>removeProject(selected)}><Trash2 size={14}/>{t('Apagar','Delete')}</button></div>
    <div className="orbit-options">
     <p><strong>{t('Projeto','Project')}</strong> <code>{selected.id}</code></p>
     <p><strong>{t('Chave pública','Public key')}</strong> <code>{selected.appKey}</code></p>
     <p><strong>{t('Origem','Origin')}</strong> <code>{selected.appOrigin}</code></p>
     <p><strong>{t('Licença','Licence')}</strong> {selected.license.status==='active'?t('Ativa','Active'):t('Piloto','Pilot')} · {t('até','until')} {date(selected.license.expiresAt)} · 250 tKAS / 6 {t('meses','months')}</p>
     <p><strong>{t('Uso','Usage')}</strong> {selected.stats.users} {t('utilizadores','users')} · {selected.stats.records} {t('registos','records')} · {(selected.stats.bytes/1024).toFixed(1)} KiB</p>
    </div>
    <div className="publication-actions"><button type="button" className="secondary" onClick={()=>copyConfig(selected)}><Copy size={14}/>{copied===selected.id?t('Copiado','Copied'):t('Copiar configuração','Copy configuration')}</button></div>
    <div className="orbit-license">
     <h3><KeyRound size={16}/>{t('Licença paga','Paid licence')}</h3>
     <p className="muted">{t('Preço: 250 tKAS por projeto e por 6 meses, 100% para a plataforma. A licença de piloto já cobre os primeiros 6 meses.','Price: 250 tKAS per project for six months, 100% to the platform. The pilot licence already covers the first six months.')}</p>
     <p><strong>{t('Pagamento Testnet-10','Testnet-10 payment')}</strong> <code>kaspatest:qrcr94cg97wttesqe666c0tedchgsla8v0t0xtz36h0kq4c9sra7sg874r00y</code> <button type="button" className="secondary small" onClick={()=>navigator.clipboard?.writeText('kaspatest:qrcr94cg97wttesqe666c0tedchgsla8v0t0xtz36h0kq4c9sra7sg874r00y')}>{t('Copiar','Copy')}</button></p>
     <p className="muted">{t('Envia 250 tKAS com o ID do projeto na referência e pede a licença assinada. Depois cola o token aqui. O pagamento é verificado antes de a licença ser emitida.','Send 250 tKAS with the project ID as the reference and request the signed licence. Then paste the token here. The payment is verified before the licence is issued.')}</p>
     <textarea value={license} onChange={event=>setLicense(event.target.value)} rows={3} placeholder='{"body":{...},"signature":"..."}'/>
     <button type="button" className="secondary" disabled={busy||!license.trim()} onClick={activateLicense}>{t('Ativar licença','Activate licence')}</button>
    </div>
    <div className="orbit-privacy"><ShieldCheck size={16}/><p>{t('O dono vê carteira, coleções, contagens e datas. Nunca vê o conteúdo dos registos; só a carteira do utilizador consegue decifrá-lo.','The owner sees wallet, collections, counts and dates. They never see record content; only the user’s wallet can decrypt it.')}</p></div>
   </section>}
  </>}
 </div>;
}
