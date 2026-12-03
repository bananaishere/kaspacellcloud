import {useContext,useEffect,useState} from 'react';
import {uiReact as React,LanguageContext} from './ui-language.jsx';
import {PeerClient} from './peer-client.js';
import {Database,Copy,KeyRound,Plus,RefreshCw,ShieldCheck,Trash2,Wallet,User} from 'lucide-react';
import {WalletConnection,detectWallets} from './wallets.js';
import {BrowserKaspaClient} from './peer-kaspa.js';
import {NETWORKS} from '../protocol/network.js';
import {createOrbit} from './orbit-client.js';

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
 ORBIT_OWNER_WALLET_REQUIRED:['A carteira ligada tem de ser a do dono do projeto.','The connected wallet must be the project owner.'],
 ORBIT_REVIEW_APPROVAL_REQUIRED:['Confirma o pagamento antes de assinar.','Confirm the payment before signing.'],
 ORBIT_REVIEW_EXPIRED:['A revisão do pagamento expirou. Tenta outra vez.','The payment review expired. Try again.'],
 ORBIT_PLAN_NOT_VERIFIED:['O plano de pagamento não foi verificado.','The payment plan was not verified.'],
 PAYMENT_CONFIRMATION_REQUIRED:['O pagamento ainda não tem confirmação suficiente. Tenta novamente dentro de instantes.','The payment does not have enough confirmations yet. Try again shortly.'],
 MORE_CONFIRMED_TEST_KAS_REQUIRED:['A carteira não tem tKAS confirmado suficiente.','The wallet does not have enough confirmed tKAS.'],
 FEE_CAP_EXCEEDED:['A taxa de rede ultrapassou o limite. Tenta mais tarde.','The network fee exceeded the cap. Try later.'],
 ORBIT_PAYMENT_CONTEXT_CHANGED:['O projeto ou o valor do pagamento mudou. Tenta outra vez.','The project or payment amount changed. Try again.'],
 INVALID_ORBIT_PAYMENT:['A transação de pagamento não corresponde ao projeto.','The payment transaction does not match the project.'],
 ORBIT_WALLET_REQUIRED:['Liga uma carteira Testnet-10 com assinatura de mensagens.','Connect a Testnet-10 wallet with message signing.'],
 ORBIT_WALLET_CHANGED:['A carteira mudou durante a assinatura. Tenta outra vez.','The wallet changed during signing. Try again.'],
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
 const [wallets]=useState(()=>typeof window==='undefined'?[]:detectWallets(window));
 const [wallet,setWallet]=useState(null);
 const [walletConnection]=useState(()=>typeof window==='undefined'?null:new WalletConnection(window,setWallet));
 const [orbitProfile,setOrbitProfile]=useState(null);
 useEffect(()=>()=>{peer?.close();},[peer]);
 useEffect(()=>()=>{walletConnection?.dispose();},[walletConnection]);
 useEffect(()=>{setOrbitProfile(null);},[selected?.id]);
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
 async function connectWallet(id){
  if(!walletConnection)return;setMessage('');
  try{await walletConnection.connect(id);}catch(error){report(error);}
 }
 async function payLicense(){
  if(!peer||!selected||!wallet||!walletConnection||busy)return;
  if(wallet.address!==selected.owner){setMessage(t('A carteira ligada não é o dono deste projeto.','The connected wallet is not this project owner.'));return;}
  setBusy(true);setMessage('');let client;
  try{
   client=new BrowserKaspaClient();
   const {plan}=await client.call('orbitPlan',{network:'testnet-10',url:'',args:[{address:wallet.address,projectId:selected.id}]});
   const signed=await walletConnection.signOrbitPlan(plan,{projectId:selected.id,address:wallet.address,approved:true});
   await client.call('submit',{network:'testnet-10',url:'',args:[signed.signedJson,{approved:true}]});
   let activated=null,lastError=null;
   for(let attempt=0;attempt<15;attempt++){
    try{activated=await peer.request('orbitActivatePayment',{projectId:selected.id,plan,signedJson:signed.signedJson});break;}
    catch(error){lastError=error;if(error.message!=='PAYMENT_CONFIRMATION_REQUIRED')throw error;await new Promise(resolve=>setTimeout(resolve,3000));}
   }
   if(!activated)throw lastError||Error('PAYMENT_CONFIRMATION_REQUIRED');
   await loadProjects();setSelected(activated.project);setMessage(t('Pagamento confirmado. Licença ativa até '+date(activated.project.license.expiresAt)+'.','Payment confirmed. Licence active until '+date(activated.project.license.expiresAt)+'.'));
  }catch(error){report(error);}finally{client?.close();setBusy(false);}
 }
 async function testOrbitUser(){
  if(!wallet||!selected||!walletConnection||busy)return;
  setBusy(true);setMessage('');let orbit;
  try{
   orbit=createOrbit({url,networkId:'testnet-10',projectId:selected.id,appKey:selected.appKey,nodeId:hello?.nodeId,wallet:{address:wallet.address,publicKey:wallet.publicKey,signMessage:message=>walletConnection.signOrbitMessage(message)}});
   await orbit.signIn();
   let existing=null;
   try{existing=(await orbit.profile.get('me')).value;}catch(error){if(error.message!=='ORBIT_RECORD_NOT_FOUND')throw error;}
   const profile={...(existing||{}),name:existing?.name||'Orbit user',updatedAt:Date.now()};
   await orbit.profile.put('me',profile);
   const read=await orbit.profile.get('me');
   setOrbitProfile({address:wallet.address,projectId:selected.id,value:read.value});
   await loadProjects();
   setMessage(t('Login Orbit concluído. O perfil foi cifrado no browser e gravado no nó; o dono só vê a contagem.','Orbit login complete. The profile was encrypted in the browser and stored on the node; the owner sees only the count.'));
  }catch(error){report(error);}finally{orbit?.close();setBusy(false);}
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
    <div className="orbit-payment">
     <h3><Wallet size={16}/>{t('Pagar com a carteira','Pay with the wallet')}</h3>
     <p className="muted">{t('250 tKAS + taxa de rede. A licença é ativada depois da confirmação na Testnet-10.','250 tKAS + network fee. The licence is activated after Testnet-10 confirmation.')}</p>
     {!wallet?<div className="publication-actions">{wallets.length?wallets.map(item=><button type="button" className="secondary" key={item.id} disabled={busy} onClick={()=>connectWallet(item.id)}>{item.name}</button>):<span className="muted">{t('Nenhuma carteira detetada neste navegador.','No wallet detected in this browser.')}</span>}</div>:
      <p><strong>{wallet.name}</strong> <code>{wallet.address}</code> <span className="muted">· {wallet.network}</span></p>}
     <button type="button" className="primary" disabled={busy||!wallet||wallet.address!==selected.owner} onClick={payLicense}>{t('Pagar 250 tKAS / 6 meses','Pay 250 tKAS / 6 months')}</button>
     {wallet&&wallet.address!==selected.owner&&<p className="muted">{t('A carteira ligada tem de ser a carteira do dono do projeto.','The connected wallet must be the project owner wallet.')}</p>}
     <p className="muted">{t('A transação é enviada para a tesouraria Testnet-10. O nó verifica o valor, o projeto e as confirmações antes de ativar.','The transaction goes to the Testnet-10 treasury. The node checks the amount, project and confirmations before activation.')}</p>
    </div>
    <div className="orbit-user-test">
     <h3><User size={16}/>{t('Testar como utilizador','Test as a user')}</h3>
     <p className="muted">{t('Liga uma carteira e escreve um perfil cifrado. O dono do projeto vê apenas a contagem, nunca o conteúdo.','Connect a wallet and write an encrypted profile. The project owner sees only the count, never the content.')}</p>
     <button type="button" className="secondary" disabled={busy||!wallet} onClick={testOrbitUser}>{t('Entrar e gravar perfil','Sign in and save profile')}</button>
     {orbitProfile&&<><p className="muted">{t('Perfil decifrado neste browser:','Profile decrypted in this browser:')}</p><pre>{JSON.stringify(orbitProfile.value,null,2)}</pre><p className="muted">{orbitProfile.address}</p></>}
    </div>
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
