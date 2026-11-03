import { useState } from 'react';
import {uiReact as React} from './ui-language.jsx';
import { request } from './service';
import {OwnershipPanel} from './OwnershipPanel.jsx';
import {ApplicationLibrary} from './ApplicationLibrary.jsx';
function AppLink({url,children}){try{if(!['http:','https:'].includes(new URL(url).protocol))return null;}catch{return null;}return <a className="app-link" href={url} target="_blank" rel="noopener noreferrer">{children}</a>;}
export function Publications({service,refresh,showDeployments=true,wallet,connection,drafts=[],receipts=[],onResume,onNew,onApplied}){
  const [message,setMessage]=useState(''),[pending,setPending]=useState(false),[name,setName]=useState(''),[appId,setAppId]=useState(''),[deploymentId,setDeploymentId]=useState('');
  if(!service)return null;
  if(service.ownership?.ownedAliasesEnabled)return <ApplicationLibrary key={(wallet?.publicKey||'disconnected')+':'+wallet?.network} {...{service,refresh,wallet,connection,drafts,receipts,onResume,onNew,onApplied}}/>;
  async function run(action){if(pending)return;setPending(true);setMessage('A verificar…');try{setMessage(await action());}catch(e){setMessage('Falha: '+e.message);}finally{await refresh();setPending(false);}}
  return <section className="publication-panel p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-4">
    <h3 className="font-bold text-white text-lg">Endereços estáveis e versões</h3>
    {service.ownership?.ownedAliasesEnabled?<p className="text-sm text-slate-400">Os novos endereços exigem a assinatura do autor. Os antigos ficam em leitura. As provas são guardadas no coordenador e no backup; não são registos on-chain.</p>:<p className="text-sm text-slate-400">Cada publicação tem um endereço imutável. O endereço estável e as versões são geridos pelo coordenador deste piloto; ainda não são registos assinados na Kaspa.</p>}
    {!service.ownership?.ownedAliasesEnabled&&service.registry?.mode==='signed-replicated'&&<p className="text-sm text-slate-400">Histórico assinado pelo operador local e replicado nos nós · revisão {service.registry.revision}.{service.registry.readOnly?' Recuperação em modo de leitura: identidade privada não carregada.':''}</p>}
    {service.registry?.pending&&<p role="alert" className="operation-error">Há uma atualização pendente por falta de confirmações dos nós. Mantém a seleção e volta a tentar quando os nós estiverem disponíveis.</p>}
    {!service.deployments.length&&<p className="text-sm text-slate-400">Ainda não há publicações neste serviço.</p>}
    {showDeployments&&service.deployments.map(d=><article key={d.id} className="publication-entry">
      <strong>{d.files.map(f=>f.name).join(', ')}</strong><code>{d.id}</code>
      <div className="publication-actions"><AppLink url={d.url}>Abrir publicação →</AppLink><button type="button" disabled={pending} onClick={()=>run(async()=>{await request('verify',{id:d.id});return 'Integridade confirmada: todos os ficheiros foram reconstruídos e verificados.';})}>Verificar integridade</button></div>
    </article>)}
    {service.ownership?.ownedAliasesEnabled&&<OwnershipPanel service={service} wallet={wallet} connection={connection} refresh={refresh}/>}
    {!service.ownership?.ownedAliasesEnabled&&service.deployments.length>0&&<form className="version-form" onSubmit={e=>{e.preventDefault();run(async()=>{await request('version',{appId:appId||undefined,deploymentId,name});setName('');return 'Versão atual guardada. O endereço estável já serve esta publicação.';});}}>
      <label>Aplicação<select value={appId} onChange={e=>setAppId(e.target.value)} disabled={pending}><option value="">Criar nova aplicação</option>{service.apps?.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select></label>
      {!appId&&<label>Nome da aplicação<input value={name} onChange={e=>setName(e.target.value)} maxLength={80} required disabled={pending} placeholder="Ex.: Banana Arcade" /></label>}
      <label>Publicação a usar<select value={deploymentId} onChange={e=>setDeploymentId(e.target.value)} required disabled={pending}><option value="">Selecionar versão</option>{service.deployments.map(d=><option key={d.id} value={d.id}>{d.id.slice(0,16)}… · {d.files.length} ficheiro(s)</option>)}</select></label>
      {!showDeployments&&<button type="button" disabled={pending||!deploymentId} onClick={()=>run(async()=>{await request('verify',{id:deploymentId});return 'Integridade confirmada: todos os ficheiros foram reconstruídos e verificados.';})}>Verificar integridade</button>}
      <button type="submit" disabled={pending||service.registry?.readOnly}>{appId?'Definir versão atual / rollback':'Criar endereço estável'}</button>
    </form>}
    {service.apps?.map(a=><article key={a.id} className="publication-entry"><strong>{a.name}</strong><code>Versão atual: {a.current}</code><AppLink url={a.url}>Abrir endereço estável →</AppLink><p className="text-xs text-slate-400">{a.history.length} alteração(ões) registada(s).</p></article>)}
    <p role="status" aria-live="polite" className="text-sm text-slate-400">{message}</p>
  </section>;
}
