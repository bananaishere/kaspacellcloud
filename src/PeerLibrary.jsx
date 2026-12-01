import {WalletAction} from './WalletAction.jsx';
import {useContext,useState} from 'react';
import {AppWindow,Archive,FileText,FolderOpen,History,Plus,Settings2,Wallet} from 'lucide-react';
import {uiReact as React,LanguageContext} from './ui-language.jsx';
import {publicationLink as viewerLink} from '../viewer/file-policy.js';
import {showcaseEntry} from './showcase-submit.js';
import {publicationIncomplete} from './checkout-flow.js';
import {PeerCopyStatus} from './PeerCopyStatus.jsx';
import {RetentionStatus} from './RetentionStatus.jsx';
import {PorStatus} from './PorStatus.jsx';
import {WorkspaceCard} from './WorkspaceCard.jsx';
import {copyPublicationLink} from './copy-publication-link.js';

export function PeerLibrary(props){
 const {wallet,kind='files'}=props;
 const scope=wallet?.network&&wallet?.address?'cellcloud-library:v1:'+kind+':'+wallet.network+':'+wallet.address:'';
 return <WalletLibrary key={scope} scope={scope} {...props}/>;
}

function readPreferences(scope){
 if(!scope)return {};
 try {
  const value=JSON.parse(localStorage.getItem(scope)||'{}');
  return value&&typeof value==='object'&&!Array.isArray(value)?value:{};
 }catch{return {};}
}

function WalletLibrary({scope,records,wallet,busy,onResume,onUpdate,onNew,onVersions,onCopies,onShowcase,copyReports={},retentionReports={},porReports={},onRetention,onPor,now,kind='files'}){
 const language=useContext(LanguageContext),t=(pt,en)=>language==='en'?en:pt;
 const [query,setQuery]=useState(''),[message,setMessage]=useState('');
 const [submitting,setSubmitting]=useState(false);
 const [preferences,setPreferences]=useState(()=>readPreferences(scope));
 const [editing,setEditing]=useState(null),[name,setName]=useState('');
 const isApp=kind==='app';
 const RecordIcon=isApp?AppWindow:FileText;
 const titleId=isApp?'peer-apps-title':'peer-library-title';
 const search=query.trim().toLowerCase();
 const recordKey=record=>record.application?.rootManifestId||record.nodeId+':'+record.id;
 const displayName=record=>preferences[recordKey(record)]?.name||record.name;
 const listed=records.filter(record=>publicationIncomplete(record)||preferences[recordKey(record)]?.status!=='removed');
 const filtered=listed.filter(record=>(displayName(record)+' '+record.name+' '+(record.fileName||'')+' '+record.id).toLowerCase().includes(search));
 const pending=filtered.filter(publicationIncomplete);
 const complete=filtered.filter(record=>!publicationIncomplete(record)&&preferences[recordKey(record)]?.status!=='archived');
 const archived=filtered.filter(record=>!publicationIncomplete(record)&&preferences[recordKey(record)]?.status==='archived');
 const singleNode=complete.filter(record=>record.distributed&&Math.max(1,record.peers?.length||1)<2);
 const label=record=>record.state==='CONFIRMED'&&!record.application?t('Pagamento confirmado · falta autorizar a versão','Payment confirmed · authorize the version next'):record.state==='CONFIRMED'?t('Confirmação observada','Confirmation observed'):record.submitted?t('Verificar pagamento existente','Check existing payment'):record.state==='SIGNED'?t('Assinado · por enviar','Signed · not submitted'):t('Por concluir','Incomplete');
 async function copy(value,kind){try{await copyPublicationLink(value,kind);setMessage(t('Copiado.','Copied.'));}catch{setMessage(t('Não foi possível copiar.','Could not copy.'));}}
 async function submit(record,link){
  setSubmitting(true);setMessage('');
  try{await onShowcase(record,link);}
  catch{setMessage(t('Não foi possível autorizar a Vitrine. Confirma a assinatura com a carteira do autor.','Could not authorize the Showcase. Confirm the signature with the author wallet.'));}
  finally{setSubmitting(false);}
 }
 function savePreference(record,changes,notice){
  const id=recordKey(record);
  try {
   const next=readPreferences(scope);
   next[id]={...next[id],...changes};
   localStorage.setItem(scope,JSON.stringify(next));
   setPreferences(next);
   setMessage(notice);
   return true;
  } catch {
   setMessage(t('Não foi possível guardar a alteração neste navegador.','Could not save this change in this browser.'));
   return false;
  }
 }
 function card(record){
  let link='';if(record.state==='CONFIRMED')try{link=viewerLink({base:window.CELLCLOUD_CONFIG?.viewerBase,kind:kind==='app'?'app':'files',privateLocalTestnetPreview:window.CELLCLOUD_CONFIG?.privateLocalTestnetPreview===true,appOrigin:location.origin,network:record.network,id:record.id,application:record.application,name:record.name,peers:record.peers||[{url:record.url,nodeId:record.nodeId}],language});}catch{}
  const isPending=publicationIncomplete(record);
  const showcase=!isPending&&showcaseEntry({...record,kind},link,language);
  const id=recordKey(record);
  const isArchived=preferences[id]?.status==='archived';
  return <article className="peer-library-card workspace-record" key={record.nodeId+record.id}>
   <div className="workspace-record-heading">
    <div className="workspace-title"><span className="node-setup-symbol"><RecordIcon size={18} aria-hidden="true"/></span><div>
     <h3>{displayName(record)}</h3>
     <p>{record.fileName||t('Publicação pública','Public publication')}{record.sizeBytes!==undefined?' · '+(record.sizeBytes/1048576).toFixed(2)+' MiB':''}</p>
    </div></div>
    <span className="status-badge">{isPending?label(record):record.application?
      t('Revisão','Revision')+' '+record.application.revision:t('Concluído','Completed')}</span>
   </div>
   <div className="publication-actions">
    {isPending&&<button className="primary" type="button" disabled={busy} onClick={()=>onResume(record)}>{t('Continuar','Continue')}</button>}
    {link&&<><a className="publication-action-link" href={link} target="_blank" rel="noopener noreferrer">{t('Abrir conteúdo','Open content')}</a>
     <button type="button" onClick={()=>copy(link,kind)}>{t('Copiar link','Copy link')}</button></>}
    {showcase&&<button type="button" disabled={busy||submitting} onClick={()=>submit({...record,kind},link)}>{t('Submeter à Vitrine','Submit to Showcase')}</button>}
   </div>
   {!isPending&&!showcase&&<p className="muted">{t('A Vitrine requer um link público HTTPS para esta publicação.','The Showcase requires a public HTTPS link for this publication.')}</p>}
   <WorkspaceCard icon={Settings2} title={t('Gerir publicação','Manage publication')}>
    <div className="publication-actions">
     {!isPending&&<button type="button" disabled={busy} onClick={()=>onResume(record)}>{t('Ver recibo','View receipt')}</button>}
     {record.application&&onUpdate&&<button type="button" disabled={busy} onClick={()=>onUpdate(record)}>UPDATE</button>}
     {record.application&&onVersions&&<button type="button" disabled={busy} onClick={()=>onVersions(record)}>{t('Versões e restauro','Versions and restore')}</button>}
    </div>
    {!isPending&&<section className="workspace-library-options" aria-label={t('Organizar neste navegador','Organize in this browser')}>
     <h4>{t('Organizar neste navegador','Organize in this browser')}</h4>
     {editing===id?<form onSubmit={event=>{
      event.preventDefault();
      if(name.trim()&&savePreference(record,{name:name.trim()},t('Nome atualizado neste navegador.','Name updated in this browser.')))setEditing(null);
     }}>
      <label>{t('Nome na biblioteca','Library name')}<input value={name} onChange={event=>setName(event.target.value)} maxLength={80} required/></label>
      <div className="publication-actions"><button type="submit" disabled={!name.trim()}>{t('Guardar nome','Save name')}</button>
       <button type="button" onClick={()=>setEditing(null)}>{t('Cancelar','Cancel')}</button></div>
     </form>:<div className="publication-actions">
      <button type="button" onClick={()=>{setEditing(id);setName(displayName(record));}}>{t('Editar nome','Edit name')}</button>
      <button type="button" onClick={()=>savePreference(record,{status:isArchived?'active':'archived'},
        isArchived?t('Publicação restaurada.','Publication restored.'):t('Publicação arquivada.','Publication archived.'))}>
       {isArchived?t('Retirar do arquivo','Restore from archive'):t('Arquivar','Archive')}
      </button>
      <button className="workspace-remove" type="button" onClick={()=>{
       if(window.confirm(t('Remover esta publicação da biblioteca neste navegador? O link público, os dados nos nós e o recibo ficam disponíveis.','Remove this publication from the library in this browser? The public link, data stored on nodes and receipt remain available.'))){
        savePreference(record,{status:'removed'},t('Publicação removida desta biblioteca.','Publication removed from this library.'));
       }
      }}>{t('Remover da lista','Remove from list')}</button>
     </div>}
    </section>}
    {record.distributed&&<p>{t('Células distribuídas por','Cells distributed across')} {record.peers.length} {t('nós de armazenamento','storage nodes')}</p>}
    {record.distributed&&Math.max(1,record.peers?.length||1)<2&&<p className="workspace-copy-warning" role="note">{t('Este link depende de um só nó. Mantém uma cópia local e considera replicar para outro operador.','This link depends on a single node. Keep a local copy and consider replicating to another operator.')}</p>}
    {record.state==='CONFIRMED'&&!record.distributed&&onCopies&&<PeerCopyStatus report={copyReports[record.nodeId+record.id]} now={now} busy={busy} onCheck={()=>onCopies(record)}/>}
    {record.state==='CONFIRMED'&&onRetention&&<RetentionStatus report={retentionReports[recordKey(record)]} busy={busy} onCheck={()=>onRetention(record)}/>}
    {record.state==='CONFIRMED'&&onPor&&<PorStatus report={porReports[recordKey(record)]} busy={busy} onCheck={()=>onPor(record)}/>}
    <details className="workspace-technical">
     <summary>{t('Dados da publicação','Publication data')}</summary>
     <p>{t('Manifesto','Manifest')} <code>{record.id}</code></p>
     {record.transactionId&&<p>{t('Transação','Transaction')} <code>{record.transactionId}</code></p>}
     <p>{t('Nó de armazenamento','Storage node')} <code>{record.url}</code></p>
     <button type="button" onClick={()=>copy(JSON.stringify({name:record.name,manifestId:record.id,transactionId:record.transactionId,network:record.network,url:link||undefined},null,2))}>{t('Copiar dados','Copy data')}</button>
    </details>
   </WorkspaceCard>
  </article>;
 }
 return <section className="peer-library workspace-layout" aria-labelledby={titleId}>
  <div className="surface workspace-toolbar">
   <div className="workspace-title"><span className="node-setup-symbol"><RecordIcon size={20} aria-hidden="true"/></span><div>
    <h2 id={titleId}>{isApp?t('Apps publicadas','Published apps'):t('Ficheiros publicados','Published files')}</h2>
    <p>{t('Registos guardados neste navegador para a carteira ligada.','Records saved in this browser for the connected wallet.')}</p>
   </div></div>
   <button className="primary" type="button" disabled={busy} onClick={onNew}><Plus size={16} aria-hidden="true"/>{isApp?t('Publicar app','Publish app'):t('Carregar ficheiro','Upload a file')}</button>
  </div>
  {wallet&&singleNode.length>0&&<p className="workspace-copy-warning" role="note">{t('Publicações que dependem de um só nó:','Publications that depend on a single node:')} {singleNode.length}. {t('Mantém uma cópia local e replica para outro operador quando possível.','Keep a local copy and replicate to another operator when possible.')}</p>}
  {!wallet?<section className="surface workspace-panel">
   <div className="workspace-title"><span className="node-setup-symbol"><Wallet size={20} aria-hidden="true"/></span><h3>{t('A tua carteira','Your wallet')}</h3></div>
   <p>{t('Liga a carteira no topo para consultar os teus registos P2P neste navegador.','Connect your wallet at the top to see your P2P records in this browser.')}</p>
   <WalletAction/>
  </section>:<>
   {listed.length>0&&<label className="surface workspace-search">{t('Pesquisar publicações P2P','Search P2P publications')}<input type="search" value={query} onChange={event=>setQuery(event.target.value)} placeholder={t('Nome ou ficheiro…','Name or file…')}/></label>}
   {!filtered.length&&<p className="surface workspace-empty">{search?t('Sem resultados.','No results.'):t('Ainda não há registos P2P desta carteira neste navegador.','No P2P records for this wallet in this browser yet.')}</p>}
   {pending.length>0&&<WorkspaceCard icon={History} title={t('Pendentes','Pending')} description={t('Por concluir','Incomplete')+' · '+pending.length} open={complete.length===0}>
    <div className="workspace-grid">{pending.map(card)}</div>
   </WorkspaceCard>}
   {complete.length>0&&<WorkspaceCard icon={FolderOpen} title={t('Concluídos','Completed')} description={String(complete.length)} open>
    <div className="workspace-grid">{complete.map(card)}</div>
   </WorkspaceCard>}
   {archived.length>0&&<WorkspaceCard icon={Archive} title={t('Arquivo','Archive')} description={String(archived.length)} open={Boolean(search)}>
    <div className="workspace-grid">{archived.map(card)}</div>
   </WorkspaceCard>}
   {records.length>0&&<WorkspaceCard icon={Archive} title={t('Como funciona o histórico','How publication history works')}>
    <p>{t('Ao retomar, a app consulta o recibo existente. Em “Ver recibo”, podes confirmar o estado atual no nó.','Resuming checks the existing receipt. Use “View receipt” to confirm the current status on the node.')}</p>
   </WorkspaceCard>}
  </>}
  {message&&<p role="status">{message}</p>}
 </section>;
}
