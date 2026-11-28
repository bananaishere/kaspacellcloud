import {WalletAction} from './WalletAction.jsx';
import {gatewayLanguageUrl} from './gateway-language.js';
import {formatBytes} from './storage-usage.js';
import {ExternalLink as LinkIcon,FileLock2,History,Info,KeyRound,LockKeyhole,LockKeyholeOpen,Plus,ShieldCheck,Wallet} from 'lucide-react';
import {useCallback,useEffect,useRef,useState,useContext} from 'react';
import {uiReact as React,LanguageContext} from './ui-language.jsx';
import {request,readVaultBytes} from './service.js';
import {LEGACY_UPLOAD_LIMIT as PILOT_UPLOAD_LIMIT} from '../lab/lib/large-policy.mjs';
import {vaultMasterKey,encryptVault,decryptVault,decryptVaultMetadata} from './vault-crypto.js';
import {PrivateDrive} from './PrivateDrive.jsx';
import {readVaultNames,rememberVaultName} from './vault-names.js';
import {readVaultHeader,VAULT_FILE} from '../lab/lib/vault-format.mjs';
import {vaultWalletIssue} from './vault-compatibility.js';
import {WorkspaceCard} from './WorkspaceCard.jsx';

const loadHeader=id=>request('vault/header?id='+encodeURIComponent(id));
const safeURL=value=>{try{const url=new URL(value);return ['http:','https:'].includes(url.protocol)&&!url.username&&!url.password?url.href:undefined;}catch{return undefined;}};
export function VaultPanel({visible=true,wallet,connection,service,peerVaults,onPublish,requiredOwner,pendingDrafts=[],onResume,onCreate,createDisabled=false,createOnly=false,peerCreation=false,creationFile,creationName='',canPublish=true,onBusyChange,fetchHeader=loadHeader,fetchBytes=readVaultBytes}){
 const language=useContext(LanguageContext);
 const t=(pt,en)=>language==='en'?en:pt;
 const walletIssue=vaultWalletIssue(wallet);
 const [password,setPassword]=useState(''),[confirm,setConfirm]=useState(''),[consent,setConsent]=useState(false),[busy,setBusy]=useState(false),[unlocked,setUnlocked]=useState(false),[items,setItems]=useState([]),[opened,setOpened]=useState(null),[message,setMessage]=useState('');
 const [selectedVaultId,setSelectedVaultId]=useState(requiredOwner?service?.deployments?.[0]?.id:null),[localNames,setLocalNames]=useState({});
 useEffect(()=>{setLocalNames(readVaultNames(localStorage,wallet?.publicKey));},[wallet?.publicKey,service]);
 const session=useRef(null),generation=useRef(0),operation=useRef(false),urls=useRef([]),clearBytes=useRef(null),abort=useRef(null);
 const accessCard=useRef(null);
 useEffect(()=>{onBusyChange?.(busy);return()=>onBusyChange?.(false);},[busy,onBusyChange]);
 const lock=useCallback(()=>{generation.current++;session.current=null;abort.current?.abort();clearBytes.current?.fill(0);clearBytes.current=null;for(const url of urls.current)URL.revokeObjectURL(url);urls.current=[];setOpened(null);setItems([]);setUnlocked(false);setPassword('');setConfirm('');setConsent(false);},[]);
 useEffect(()=>{if(!visible||walletIssue||wallet?.network!=='testnet-10'||session.current&&session.current.owner!==wallet?.publicKey)lock();},[visible,walletIssue,wallet?.publicKey,wallet?.network,lock]);
 useEffect(()=>{const hide=()=>{if(document.hidden)lock();};let timer;const reset=()=>{clearTimeout(timer);timer=setTimeout(lock,120000);};document.addEventListener('visibilitychange',hide);window.addEventListener('pointerdown',reset);window.addEventListener('keydown',reset);reset();return()=>{clearTimeout(timer);document.removeEventListener('visibilitychange',hide);window.removeEventListener('pointerdown',reset);window.removeEventListener('keydown',reset);session.current=null;clearBytes.current?.fill(0);urls.current.forEach(url=>URL.revokeObjectURL(url));abort.current?.abort();};},[lock]);
 const vaults=(peerVaults||service?.deployments||[]).filter(item=>item.mode==='vault'&&item.author_pubkey===wallet?.publicKey&&(peerVaults||requiredOwner||service?.apps?.some(app=>app.ownershipVerified&&app.history.some(version=>version.deploymentId===item.id))));
 const checkEpoch=epoch=>{if(epoch!==generation.current)throw Error('O cofre foi bloqueado. Volta a desbloquear.');};
 async function list(key,epoch){
   const next=[];for(const publication of vaults.filter(p=>p.id===selectedVaultId)){checkEpoch(epoch);try{const {header}=await fetchHeader(publication.id);if(header.owner!==wallet.publicKey)continue;const info=await decryptVaultMetadata(header,key);checkEpoch(epoch);rememberVaultName(localStorage,wallet.publicKey,publication.id,info.name);setLocalNames(readVaultNames(localStorage,wallet.publicKey));next.push({publication,header,info});}catch(error){checkEpoch(epoch);if(error.source==='storage'||error instanceof TypeError)throw error;}}
   return next;
 }
 useEffect(()=>{if(peerVaults||!unlocked||!session.current||!visible)return;const active=session.current,epoch=generation.current;let live=true;list(active.key,epoch).then(next=>{if(live&&epoch===generation.current)setItems(next);}).catch(()=>{});return()=>{live=false;};},[service,peerVaults,unlocked,visible,wallet?.publicKey]);
 async function run(action){if(operation.current)return;operation.current=true;setBusy(true);setMessage('');try{await action();}catch(error){setMessage(error.code===4001?'Pedido recusado na carteira.':error.message||'Não foi possível abrir o cofre.');}finally{operation.current=false;setBusy(false);}}
 async function getKey({creating=false}={}){
   if(!consent)throw Error('Confirma primeiro os requisitos do cofre.');
   const account=await connection.current.current();if(account.network!=='testnet-10')throw Error('Seleciona testnet-10 na carteira.');
   const issue=vaultWalletIssue(account);if(issue)throw Error(issue);
   if(requiredOwner&&account.publicKey!==requiredOwner)throw Error('Liga a carteira original deste cofre.');
   if(password.length<12)throw Error('Usa uma palavra-passe com pelo menos 12 caracteres.');
   if(creating&&password!==confirm)throw Error('As palavras-passe não coincidem.');
   const epoch=generation.current;setMessage(creating?'Confirma dois pedidos de assinatura da chave privada do cofre. Não há pagamento nestes pedidos.':'Confirma a assinatura da chave do cofre. Não há pagamento neste pedido.');
   let first,second;
   try{
     first=await connection.current.signVaultFactor({approved:true});checkEpoch(epoch);
     if(creating){second=await connection.current.signVaultFactor({approved:true});checkEpoch(epoch);if(first.owner!==second.owner||first.signature!==second.signature)throw Error('Esta carteira não reproduz a mesma chave do cofre. Nada foi carregado. Experimenta a KasWare compatível.');}
     const key=await vaultMasterKey(first.owner,password,first.signature);checkEpoch(epoch);setPassword('');setConfirm('');return {key,owner:first.owner,epoch};
   }finally{first=null;second=null;}
 }
 async function unlock(){
   if(!selectedVaultId)throw Error('Escolhe primeiro um cofre.');
   const {key,owner,epoch}=await getKey();checkEpoch(epoch);
   if(peerVaults){
     const publication=vaults.find(item=>item.id===selectedVaultId);
     if(!publication)throw Error('Escolhe primeiro um cofre.');
     const item={publication};
     session.current={key,owner};
     try{
       const info=await open(item);checkEpoch(epoch);
       rememberVaultName(localStorage,owner,publication.id,info.name);
       setLocalNames(readVaultNames(localStorage,owner));
       setItems([{publication,info}]);setUnlocked(true);
     }catch(error){lock();throw error;}
     return;
   }
   const next=await list(key,epoch);checkEpoch(epoch);
   if(!next.length)throw Error('Não foi possível desbloquear cofres com esta carteira e palavra-passe.');
   session.current={key,owner};setItems(next);setUnlocked(true);setMessage('Cofre desbloqueado apenas nesta sessão.');await open(next[0]);
 }
 async function create(){
   const chosen=creationFile,privateName=creationName.trim();
   if(!chosen||!privateName||privateName.length>80)throw Error('Seleciona um ficheiro e um nome privado.');
   if(!canPublish)throw Error('Atualiza a ligação ao armazenamento antes de continuar.');
   if(chosen.size>PILOT_UPLOAD_LIMIT-8192-16)throw Error('O limite de 500 MiB inclui a cifragem. Reduz ligeiramente o original.');
   const {key,owner,epoch}=await getKey({creating:true});
   let bytes,sealed;
   try{
     bytes=new Uint8Array(await chosen.arrayBuffer());checkEpoch(epoch);setMessage('A cifrar no browser. Só os bytes cifrados serão enviados.');
     sealed=await encryptVault(bytes,{name:privateName,fileName:chosen.name,type:chosen.type||'application/octet-stream'},key,owner);checkEpoch(epoch);
     const reopened=await decryptVaultMetadata(sealed.header,key);if(reopened.name!==privateName)throw Error('VAULT_LOCAL_CHECK_FAILED');
     setConsent(false);
     const encryptedFile=new File([sealed.bytes],VAULT_FILE,{type:'application/octet-stream'});
     bytes.fill(0);sealed.bytes.fill(0);
     await onPublish(encryptedFile,owner,privateName);
     setMessage(peerCreation?'Cofre cifrado guardado. Revê e confirma o pagamento Testnet.':'Cofre cifrado guardado. Conclui o pagamento e a autoria no resumo.');
   }finally{bytes?.fill(0);sealed?.bytes.fill(0);}
 }
 async function open(item){
   const active=session.current;if(!active||active.owner!==wallet?.publicKey)throw Error('Desbloqueia o cofre novamente.');
   const epoch=generation.current;abort.current=new AbortController();setMessage('A reconstruir e decifrar apenas neste browser.');
   const bundle=await fetchBytes(item.publication.id,abort.current.signal);checkEpoch(epoch);
   if(readVaultHeader(bundle).header.owner!==active.owner)throw Error('Liga a carteira original deste cofre.');
   const result=await decryptVault(bundle,active.key);if(epoch!==generation.current){result.bytes.fill(0);checkEpoch(epoch);}
   if(clearBytes.current)clearBytes.current.fill(0);urls.current.forEach(url=>URL.revokeObjectURL(url));urls.current=[];clearBytes.current=result.bytes;
   setOpened({info:result.info});setMessage('Ficheiro decifrado em memória.');return result.info;
 }
 if(createOnly&&walletIssue)return <section className="surface vault-form"><h3>Proteção do Cofre privado</h3><p role="status">{walletIssue}</p><WalletAction>Escolher KasWare</WalletAction></section>;
 if(createOnly)return <section className="surface vault-form"><h3>Proteção do Cofre privado</h3><p>{peerCreation?'O nome e o ficheiro ficam cifrados antes do envio. Conclui o pagamento Testnet aqui em Deploy.':'O nome e o ficheiro ficam cifrados antes do envio. Conclui a cifragem, o pagamento e a autoria aqui em Deploy.'}</p>{peerCreation&&wallet?.network!=='testnet-10'&&<WalletAction>Ligar carteira testnet</WalletAction>}<label>Palavra-passe do cofre<input type="password" autoComplete="off" value={password} onChange={e=>setPassword(e.target.value)} minLength={12} maxLength={1024} disabled={busy}/></label><label>Confirmar palavra-passe<input type="password" autoComplete="off" value={confirm} onChange={e=>setConfirm(e.target.value)} disabled={busy}/></label><label className="wallet-confirm"><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)} disabled={busy}/>Compreendo que a assinatura da chave do cofre é secreta: não a devo copiar, publicar ou assinar noutros sites.</label><p>A criação pede duas assinaturas da chave, sem pagamento. Depois aparece a transação testnet para rever e assinar.</p><button type="button" disabled={busy||!canPublish||!consent||!creationFile||!creationName.trim()||password.length<12||confirm!==password||wallet?.network!=='testnet-10'} onClick={()=>run(create)}>{busy?'A cifrar e preparar…':'Deploy privado · cifrar e assinar'}</button><p role="status" aria-live="polite">{message}</p></section>;
 const unlockFields=<>
   <label>Palavra-passe do cofre<input type="password" autoComplete="off" value={password} onChange={e=>setPassword(e.target.value)} minLength={12} maxLength={1024} disabled={busy}/></label>
   <label className="wallet-confirm"><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)} disabled={busy}/>Compreendo que a assinatura da chave do cofre é secreta: não a devo copiar, publicar ou assinar noutros sites.</label>
   <button type="button" disabled={Boolean(walletIssue)||busy||!selectedVaultId||!consent||password.length<12||wallet?.network!=='testnet-10'} onClick={()=>run(unlock)}>Desbloquear com carteira + palavra-passe</button>
 </>;
 if(onCreate){
  const ready=wallet?.network==='testnet-10';
  const selected=vaults.find(vault=>vault.id===selectedVaultId);
  const vaultName=vault=>localNames[vault.id]||t('Cofre ','Vault ')+vault.id.slice(0,8);
  const AccessIcon=unlocked?LockKeyholeOpen:LockKeyhole;
  return <div className="vault-workspace workspace-layout">
   <section className="surface workspace-toolbar">
    <div className="workspace-title"><span className="node-setup-symbol"><FileLock2 size={20} aria-hidden="true"/></span><div>
     <h2>{t('Os teus cofres','Your vaults')}</h2>
     <p>{t('Guarda ficheiros cifrados e abre-os com a carteira original e a palavra-passe.','Store encrypted files and open them with the original wallet and password.')}</p>
    </div></div>
    <button className="primary" type="button" disabled={createDisabled||busy} onClick={onCreate}><Plus size={16} aria-hidden="true"/>{t('Criar cofre','Create vault')}</button>
   </section>
   <div className="vault-columns">
    <section className="surface workspace-panel" aria-labelledby="vault-catalog-title">
     <div className="workspace-title"><span className="node-setup-symbol"><Wallet size={20} aria-hidden="true"/></span><h2 id="vault-catalog-title">{t('Cofres da carteira','Wallet vaults')}</h2>{ready&&<span className="status-badge">{vaults.length}</span>}</div>
     {ready&&vaults.length>0?<div className="vault-catalog-grid workspace-grid">
      {vaults.map(vault=><article className="workspace-vault-tile" key={vault.id} data-selected={selectedVaultId===vault.id}>
       <div className="workspace-title"><span className="node-setup-symbol"><FileLock2 size={18} aria-hidden="true"/></span><h3>{vaultName(vault)}</h3></div>
       <p>{formatBytes(vault.sizeBytes)} · <span>cifrado</span></p>
       <button type="button" disabled={busy} aria-controls="vault-access" aria-pressed={selectedVaultId===vault.id} onClick={()=>{
        if(selectedVaultId!==vault.id){lock();setSelectedVaultId(vault.id);setMessage('');}
        accessCard.current?.focus();
       }}>{selectedVaultId===vault.id?t('Cofre selecionado','Vault selected'):t('Selecionar cofre','Select vault')}</button>
      </article>)}
     </div>:<p className="workspace-empty">{ready?t('Ainda não tens cofres guardados neste navegador para esta carteira.','This wallet has no vaults saved in this browser yet.'):t('Liga a carteira em Testnet-10 para consultar os teus cofres.','Connect a Testnet-10 wallet to view your vaults.')}</p>}
     {pendingDrafts.length>0&&<WorkspaceCard icon={History} title={t('Deploys privados por concluir','Pending private deployments')} description={String(pendingDrafts.length)}>
      <p>Retoma o resumo na fase em falta. O ficheiro cifrado e os recibos são reutilizados.</p>
      {pendingDrafts.map(draft=><button type="button" key={draft.id} disabled={busy||createDisabled} onClick={()=>onResume(draft)}>Retomar Deploy privado</button>)}
     </WorkspaceCard>}
    </section>
    <section id="vault-access" className="surface workspace-panel vault-form" ref={accessCard} tabIndex={-1} aria-labelledby="vault-access-title">
     <div className="workspace-title"><span className="node-setup-symbol"><AccessIcon size={20} aria-hidden="true"/></span><h2 id="vault-access-title">{unlocked?t('Cofre desbloqueado','Vault unlocked'):t('Desbloquear cofre','Unlock vault')}</h2></div>
     {walletIssue?<><p role="status">{walletIssue}</p><WalletAction>Escolher KasWare</WalletAction></>:
      !ready?<WalletAction>Ligar carteira testnet</WalletAction>:
      !selected?<p className="muted">{t('Seleciona um cofre para desbloquear.','Select a vault to unlock it.')}</p>:
      unlocked?<><p className="muted">{t('O cofre bloqueia ao sair desta página ou após dois minutos de inatividade.','The vault locks when you leave this page or after two minutes of inactivity.')}</p><button type="button" onClick={()=>{lock();setMessage('');}}>Bloquear agora</button></>:
      <><strong>{vaultName(selected)}</strong>{unlockFields}</>}
     <p className="workspace-status" role="status" aria-live="polite">{busy?'A processar… ':''}{message}</p>
    </section>
   </div>
   {opened&&<PrivateDrive bytes={clearBytes.current} info={opened.info}/>}
   <div className="node-install-options workspace-help">
    <WorkspaceCard icon={ShieldCheck} title={t('Como funciona a proteção','How protection works')} description={t('Cifragem e acesso ao ficheiro.','Encryption and file access.')}>
     <p>{t('O ficheiro é cifrado no navegador antes do envio. Guarda a palavra-passe e conserva acesso à carteira original para o poderes recuperar.','The file is encrypted in the browser before upload. Keep the password and access to the original wallet to recover it.')}</p>
     <p>{t('Os nomes ficam guardados apenas neste navegador.','Vault names are saved only in this browser.')}</p>
    </WorkspaceCard>
    <WorkspaceCard icon={KeyRound} title={t('Compatibilidade de carteiras','Wallet compatibility')} description={t('Carteiras suportadas em Testnet-10.','Supported wallets on Testnet-10.')}>
     <p>Os Cofres privados usam a KasWare validada. A Kastle e a Kaspire estão disponíveis para publicação pública na Testnet-10.</p>
    </WorkspaceCard>
   </div>
  </div>;
 }
 return <section className="vault-workspace">
   <aside className="surface vault-compatibility" role="note"><Info size={20} aria-hidden="true"/><div><strong>Compatibilidade de carteiras</strong><p>Os Cofres privados usam a KasWare validada. A Kastle e a Kaspire estão disponíveis para publicação pública na Testnet-10.</p></div></aside>
   {!requiredOwner&&<p>Os conteúdos privados concluídos em Deploy ficam aqui. Para criar um novo, abre Deploy e escolhe Privado · Cofres.</p>}
   {!requiredOwner&&<section className="vault-catalog"><h2>Cofres <span>({vaults.length})</span></h2><p>Os nomes ficam guardados apenas neste navegador. Cada cofre exige o seu próprio desbloqueio.</p><div className="vault-catalog-grid">{vaults.map(vault=><article className="surface" key={vault.id}><h3>{localNames[vault.id]||'Cofre '+vault.id.slice(0,8)}</h3><p>{formatBytes(vault.sizeBytes)} · <span>cifrado</span></p><button type="button" disabled={busy} aria-pressed={selectedVaultId===vault.id} onClick={()=>{lock();setSelectedVaultId(vault.id);}}>Selecionar cofre</button></article>)}</div></section>}
   {pendingDrafts.length>0&&<section className="draft-shelf"><h3>Deploys privados por concluir</h3><p>Retoma o resumo na fase em falta. O ficheiro cifrado e os recibos são reutilizados.</p>{pendingDrafts.map(draft=><button type="button" key={draft.id} onClick={()=>onResume(draft)}>Retomar Deploy privado</button>)}</section>}
   <p className="vault-experiment">Cofre experimental · testnet-10. Usa apenas ficheiros de teste. A carteira e a palavra-passe são necessárias; não há recuperação sem elas.</p>
   {walletIssue?<article className="surface vault-form"><h2>Cofre bloqueado</h2><p role="status">{walletIssue}</p><WalletAction>Escolher KasWare</WalletAction></article>:unlocked?<><div className="publication-actions"><strong>Cofre desbloqueado</strong><button type="button" onClick={lock}>Bloquear agora</button></div><p>Usa Abrir aqui para consultar os ficheiros nesta sessão sem voltar a assinar. Ao sair deste separador ou após dois minutos de inatividade, o cofre bloqueia.</p><div className="vault-list">{items.map(item=><article className="surface" key={item.publication.id}><h3>{item.info.name}</h3><p>{item.info.fileName} · {(item.info.size/1048576).toFixed(2)} MiB</p><button type="button" disabled={busy} onClick={()=>run(()=>open(item))}>Abrir aqui</button>{!peerVaults&&<details className="technical-details"><summary>Abrir num separador separado</summary><p>O gateway tem uma sessão independente. Vai pedir novamente a carteira e a palavra-passe.</p><a className="app-link" href={safeURL(gatewayLanguageUrl(item.publication.url,item.publication,language))} target="_blank" rel="noopener noreferrer">Abrir gateway e desbloquear novamente <LinkIcon size={14} aria-hidden="true"/></a></details>}</article>)}</div>{opened&&<PrivateDrive bytes={clearBytes.current} info={opened.info}/>}<button type="button" disabled={busy} onClick={lock}>Fechar e bloquear</button></>:<article className="surface vault-form"><h2>{localNames[selectedVaultId]||'Cofre bloqueado'}</h2><p>Nomes, ficheiros e pré-visualizações só aparecem depois de validar os dois fatores.</p>{wallet?.network!=='testnet-10'&&<WalletAction>Ligar carteira testnet</WalletAction>}{unlockFields}
   </article>}
   <p role="status" aria-live="polite">{busy?'A processar… ':''}{message}</p>
 </section>;
}
