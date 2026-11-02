import { useEffect, useState, useRef,useCallback } from 'react';
import { createPortal } from 'react-dom';
import { uiReact as React } from './ui-language.jsx';
import {CheckCircle2, RefreshCw, Upload, FileCode} from 'lucide-react';
import { PROTOCOL_CONFIG } from './config/protocol';
import { request, publish, inspectUpload, setAccessToken } from './service';
import { Publications } from './Publications';
import {WalletPanel} from './WalletPanel';
import {OwnershipPanel} from './OwnershipPanel.jsx';
import {readDrafts,saveDraft,removeDraft,visibleDrafts} from './publication-drafts.js';
import {TIER_LIMITS, PILOT_UPLOAD_LIMIT, tierAfterUpload, uploadValidation} from './upload-policy';

export default function App({page,openRequest,onService,onWallet}) {
  const activeTab=page;
  const [selectedTier, setSelectedTier] = useState('STANDARD');
  const [uploadedFile, setUploadedFile] = useState(null);
  const [uploadMode,setUploadMode]=useState(null);
  const [tierNotice,setTierNotice]=useState('');
  const [checkedSize,setCheckedSize]=useState(0),[inspection,setInspection]=useState('idle');
  const inspecting=inspection==='pending';
  const [isProcessing, setIsProcessing] = useState(false);
  const [sliceProgress, setSliceProgress] = useState(0);
  const [deployment, setDeployment] = useState(null);
  const [testnetDeploy,setTestnetDeploy]=useState(true),[paymentRequest,setPaymentRequest]=useState(null);
  const [service, setService] = useState(null);
  const [error, setError] = useState('');
  const [serviceError, setServiceError] = useState('');
  const [privateAccess, setPrivateAccess] = useState(false);
  const [accessCode, setAccessCode] = useState('');
  const processingRef=useRef(false);
  const walletConnection=useRef(null),[wallet,setWallet]=useState(null);
  const updateWallet=useCallback(value=>{setWallet(value);onWallet(value);},[onWallet]);
  const ownershipEnabled=service?.ownership?.ownedAliasesEnabled===true;
  const [bindAuthor,setBindAuthor]=useState(true);
  const [publicationName,setPublicationName]=useState(''),[targetAppId,setTargetAppId]=useState(null),[activeDraft,setActiveDraft]=useState(null),[drafts,setDrafts]=useState([]),[draftWarning,setDraftWarning]=useState('');
  const draftScope=service?.ownership?.instanceId;
  const [ownershipBusy,setOwnershipBusy]=useState(false);
  const targetApp=service?.apps?.find(app=>app.id===targetAppId);
  useEffect(()=>{setDrafts(readDrafts(localStorage,draftScope));setActiveDraft(null);},[draftScope]);
  function go(next){window.dispatchEvent(new CustomEvent('cellcloud:go',{detail:{page:next}}));}
  function startPublication(app){if(processingRef.current)return;setTestnetDeploy(!app);setTargetAppId(app?.id||null);setPublicationName(app?.name||'');setActiveDraft(null);setUploadedFile(null);setDeployment(null);setInspection('idle');setError('');setBindAuthor(true);go('deploy');}
  function resumeDraft(draft){if(processingRef.current)return;setActiveDraft(draft);setPublicationName(draft.name);setTargetAppId(draft.appId);setDeployment(null);setUploadedFile(null);setError('');try{setDrafts(saveDraft(localStorage,draftScope,draft));}catch{setDraftWarning('O navegador não permitiu guardar o rascunho. Conclui a autorização antes de fechar esta página.');}go('deploy');}
  function renameDraft(value){setPublicationName(value);const next={...activeDraft,name:value};setActiveDraft(next);if(value.trim()){try{setDrafts(saveDraft(localStorage,draftScope,next));}catch{setDraftWarning('O navegador não permitiu guardar o rascunho. Conclui a autorização antes de fechar esta página.');}}}
  function discardDraft(){try{setDrafts(removeDraft(localStorage,draftScope,activeDraft.id));startPublication();}catch{setDraftWarning('Não foi possível atualizar o rascunho neste navegador. A autorização ficou guardada no serviço.');}}
  function applied(result){if(activeDraft?.id===result.currentManifestId){try{setDrafts(removeDraft(localStorage,draftScope,activeDraft.id));}catch{setDraftWarning('Não foi possível atualizar o rascunho neste navegador. A autorização ficou guardada no serviço.');}}setActiveDraft(null);setDeployment(null);setUploadedFile(null);setPublicationName('');setTargetAppId(null);go('apps');}
  const ownershipReady=wallet?.network==='testnet-10'&&wallet?.messageSigningSupported===true;
  async function refresh(signal){try{const data=await request('status',null,signal);setService(data);onService(data);setServiceError('');setPrivateAccess(false);}catch(e){if(e.name==='AbortError')return;setService(null);onService(null);setServiceError(e.message);setPrivateAccess(e.status===401);}}
  useEffect(()=>{const controller=new AbortController();refresh(controller.signal);return()=>controller.abort();},[]);
  useEffect(()=>{const reload=()=>refresh();window.addEventListener('cellcloud:refresh',reload);return()=>window.removeEventListener('cellcloud:refresh',reload);},[]);
  const online=service?.nodes.filter(n=>n.online).length||0;

  const pricing = {
    MICRO: { name: 'Micro App', price: PROTOCOL_CONFIG.PRICING_TIERS.MICRO, size: 'Até 5 MB', desc: 'Ideal para landing pages e micro-sites estáticos.' },
    STANDARD: { name: 'Standard (Base)', price: PROTOCOL_CONFIG.PRICING_TIERS.STANDARD, size: 'Até 50 MB', desc: 'Para PWAs e aplicações estáticas com vários recursos.' },
    HEAVY: { name: 'Heavy App', price: PROTOCOL_CONFIG.PRICING_TIERS.HEAVY, size: 'Até 500 MB', desc: 'Para dApps pesadas, e-commerces e galerias HD.' },
    UPDATE: { name: 'Updates / Fixes', price: PROTOCOL_CONFIG.PRICING_TIERS.UPDATE, size: 'Até 50 MB neste piloto', desc: 'Taxa prevista. Pagamento indisponível até existir autorização de propriedade da aplicação.' }
  };

  const currentPrice = targetApp?pricing.UPDATE.price:pricing[selectedTier].price;
  const founderFee = (currentPrice * PROTOCOL_CONFIG.FOUNDER_FEE_PERCENTAGE).toFixed(2);
  const p2pFee = (currentPrice * PROTOCOL_CONFIG.P2P_POOL_PERCENTAGE).toFixed(2);
  const validation=uploadedFile?uploadValidation(checkedSize,selectedTier,service?.limits?.maxUploadBytes):null;

  const handleFileUpload = async (e) => {
    const file = e.target.files[0];
    e.target.value='';
    if (file) {
      function selectForSize(bytes){const nextTier=tierAfterUpload(selectedTier,bytes);setSelectedTier(nextTier);setTierNotice(targetApp?'Tamanho validado para a atualização. A taxa UPDATE prevista é 10 KAS; não há cobrança neste piloto.':`Escalão selecionado: ${nextTier} · ${pricing[nextTier].price} KAS previstos. Tamanho considerado: ${(bytes/1048576).toFixed(2)} MiB.`);}
      setCheckedSize(file.size);selectForSize(file.size);setInspection('ready');
      setUploadedFile(file);
      setUploadMode(/\.html?$/i.test(file.name)?'web':/\.zip$/i.test(file.name)?null:'drive');
      setDeployment(null);setError('');
      if(/\.zip$/i.test(file.name)&&file.size<=PILOT_UPLOAD_LIMIT){
        setInspection('pending');
        try{const result=await inspectUpload(file);if(!Number.isSafeInteger(result.sizeBytes)||result.sizeBytes<file.size)throw Error('Tamanho inválido na inspeção do ZIP.');setCheckedSize(result.sizeBytes);setUploadMode(result.mode==='drive'?'drive':'web');selectForSize(result.sizeBytes);setInspection('ready');}
        catch(error){setInspection('failed');setError('Não foi possível validar o ZIP: '+error.message);}
      }
    }
  };

  const handleProcessAndDeploy = async () => {
    if (!uploadedFile || processingRef.current) return;
    if(ownershipEnabled&&!publicationName.trim()){setError('Dá um nome à publicação antes de carregar o ficheiro.');return;}
    if(inspection!=='ready'||uploadValidation(checkedSize,selectedTier,service?.limits?.maxUploadBytes).blocked){setError('O tamanho do ficheiro ou ZIP ainda não foi validado para este escalão. Consulta os avisos.');return;}
    if(testnetDeploy&&(targetAppId||selectedTier==='UPDATE')){setError('O pagamento UPDATE continua desativado. Desmarca a preparação do pagamento para testar apenas autoria.');return;}
    processingRef.current=true;
    setIsProcessing(true);
    setSliceProgress(0);setError('');setDeployment(null);
    try{
      if(testnetDeploy){const current=await walletConnection.current?.current();if(current?.network!=='testnet-10'||!current.signingSupported)throw Error('Liga KasWare ou Kastle em testnet-10 antes de preparar o Deploy.');}
      const account=ownershipEnabled&&bindAuthor?await walletConnection.current?.current():null;
      if(ownershipEnabled&&bindAuthor&&(!account?.messageSigningSupported||account.network!=='testnet-10'))throw Error('OWNERSHIP_COMPATIBLE_TESTNET_WALLET_REQUIRED');
      if(targetApp&&account?.publicKey!==targetApp.author_pubkey)throw Error('ORIGINAL_AUTHOR_REQUIRED');
      const result=await publish(uploadedFile,selectedTier,setSliceProgress,{authorPublicKey:account?.publicKey});
      const existing=service.apps?.find(app=>app.ownershipVerified&&(targetAppId?app.id===targetAppId&&app.current===result.id:app.rootManifestId===result.id));
      setDeployment({...result,alreadyApplied:Boolean(existing)});
      if(ownershipEnabled&&account&&!existing){
        const draft={id:result.id,name:publicationName.trim(),fileName:uploadedFile.name,author:account.publicKey,appId:targetAppId,createdAt:Date.now()};setActiveDraft(draft);
        try{setDrafts(saveDraft(localStorage,draftScope,draft));setDraftWarning('');}
        catch{setDrafts(previous=>[...previous.filter(item=>item.id!==draft.id),draft]);setDraftWarning('O navegador não permitiu guardar o rascunho. Conclui a autorização antes de fechar esta página.');}
      }
      await refresh();
      if(testnetDeploy){setPaymentRequest({manifestId:result.id,nonce:Date.now()});go('receipts');}
    }
    catch(e){setError(e.message);await refresh();}
    finally{setIsProcessing(false);processingRef.current=false;}
  };

  return <>
    {createPortal(<div className="operations">{(page==='overview'||!service)&&<div className="service-banner" role="status">
      <span>{service ? `Armazenamento ligado · ${online}/${service.nodes.length} nós online` : serviceError||'A contactar armazenamento…'}</span>
      <button onClick={()=>refresh()} type="button">Atualizar ligação</button>
      {privateAccess&&<form onSubmit={e=>{e.preventDefault();setAccessToken(accessCode);setAccessCode('');refresh();}}><label>Acesso ao serviço <input type="password" value={accessCode} onChange={e=>setAccessCode(e.target.value)} autoComplete="off" required /></label><button type="submit">Ligar</button></form>}
    </div>}</div>,document.getElementById('operations-status'))}
    {createPortal(<div className="operations"><WalletPanel visible={page==='overview'} paymentVisible={page==='receipts'} openRequest={openRequest} service={service} tier={selectedTier} onWallet={updateWallet} sharedConnection={walletConnection} paymentRequest={paymentRequest}/></div>,document.getElementById('operations-wallet'))}
    {createPortal(<div className="operations">        {/* DEPLOY TAB */}
        {activeTab === 'deploy' && (
          <div className="max-w-3xl mx-auto space-y-8">
            {ownershipEnabled&&<><ol className="publication-steps" aria-label="Etapas da publicação"><li className={!activeDraft?'active':'done'}><b>01</b><span>Nome e ficheiro</span></li><li className={isProcessing?'active':activeDraft?'done':''}><b>02</b><span>Guardar e verificar</span></li><li className={activeDraft?'active':''}><b>03</b><span>Autorizar e concluir</span></li></ol>
              {draftWarning&&<p role="alert">{draftWarning}</p>}
              {!activeDraft&&visibleDrafts(drafts,service).length>0&&<details className="draft-shelf"><summary>Retomar uma publicação por concluir</summary>{visibleDrafts(drafts,service).map(draft=><div className="draft-row" key={draft.id}><span>{draft.name} · {draft.fileName}</span><button type="button" disabled={isProcessing} onClick={()=>resumeDraft(draft)}>Retomar publicação</button></div>)}</details>}
              {targetApp&&<div className="access-note"><div><strong>Atualizar: {targetApp.name}</strong><p>O endereço mantém-se. A versão atual só muda depois de assinares.</p><p>Taxa UPDATE prevista: 10 KAS. Cobrança desativada; a autorização não movimenta KAS.</p><button type="button" disabled={isProcessing} onClick={()=>startPublication()}>Criar outra publicação</button></div></div>}
              {!activeDraft&&<div className="publication-name"><label>Nome da publicação<input value={publicationName} onChange={event=>setPublicationName(event.target.value)} maxLength={80} placeholder="Ex.: Fotografias da viagem" disabled={isProcessing||Boolean(targetApp)} required/></label><p>Este nome identifica o conteúdo na Biblioteca. Depois de assinado, fica associado ao endereço estável.</p></div>}
              {activeDraft&&<div className="draft-completion"><div className="access-note"><div><strong>Ficheiro guardado e verificado</strong><p>{activeDraft.fileName}</p><p>Falta apenas rever e autorizar. Não voltes a carregar o ficheiro.</p></div></div>{!activeDraft.appId&&<label>Nome da publicação<input value={activeDraft.name} onChange={event=>renameDraft(event.target.value)} maxLength={80} disabled={ownershipBusy}/></label>}<OwnershipPanel key={activeDraft.id+':'+(activeDraft.appId||'new')} service={service} wallet={wallet} connection={walletConnection} refresh={refresh} selection={{manifestId:activeDraft.id,appId:activeDraft.appId||'',name:activeDraft.name}} onApplied={applied} onBusyChange={setOwnershipBusy}/><button type="button" disabled={ownershipBusy} onClick={()=>go('apps')}>Continuar mais tarde na Biblioteca</button><details className="technical-details"><summary>Retirar rascunho</summary><p>Remove apenas este rascunho do navegador. Os ficheiros continuam guardados e acessíveis nas publicações avulsas.</p><button type="button" disabled={ownershipBusy} onClick={discardDraft}>Retirar rascunho deste navegador</button></details></div>}
              {!activeDraft&&<div className="access-note"><div><strong>Autoria da publicação</strong><p>Depois de guardar o ficheiro, revês e assinas aqui a autorização. Só depois aparece como concluído na Biblioteca.</p>{!ownershipReady&&<button type="button" onClick={()=>window.dispatchEvent(new Event('cellcloud:open-wallet'))}>Ligar carteira para autoria</button>}<details><summary>Teste de armazenamento sem autoria</summary><label className="wallet-confirm"><input type="checkbox" checked={bindAuthor} disabled={isProcessing||Boolean(targetApp)} onChange={event=>setBindAuthor(event.target.checked)}/>Preparar autoria para criar versões assinadas</label><p>Sem autoria, o ficheiro fica como publicação avulsa e não pode receber proprietário retroativamente.</p></details></div></div>}
            </>}
            {!activeDraft&&<>
            <div className="bg-slate-900 p-6 rounded-2xl border border-slate-800 space-y-6">
              <h3 className="text-xl font-bold text-white flex items-center gap-2">
                <Upload className="w-5 h-5 text-cyan-400" /> Carregar conteúdo
              </h3>

              {!targetApp&&<div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                {Object.keys(pricing).filter(key=>key!=='UPDATE').map((tierKey) => (
                  <button
                    key={tierKey}
                    disabled={isProcessing||inspecting||tierKey==='HEAVY'} onClick={() => {setSelectedTier(tierKey);setTierNotice('');}}
                    className={`p-3 rounded-xl border text-left transition ${
                      selectedTier === tierKey 
                        ? 'border-cyan-500 bg-cyan-500/10 text-white' 
                        : 'border-slate-800 bg-slate-950 text-slate-400 hover:border-slate-700'
                    }`}
                  >
                    <div className="font-bold text-sm">{pricing[tierKey].name}</div>
                    <div className="text-xs text-cyan-400 font-mono mt-1">{pricing[tierKey].price} KAS</div>
                  </button>
                ))}
              </div>}

              <div className="border-2 border-dashed border-slate-800 hover:border-cyan-500/50 rounded-2xl p-8 text-center space-y-3 bg-slate-950/50 transition">
                <FileCode className="w-10 h-10 text-slate-500 mx-auto" />
                <div className="text-sm text-slate-300">Carrega um ficheiro ou ZIP. Sites abrem diretamente; outros conteúdos abrem em Drive.</div>
                <input type="file" onChange={handleFileUpload} disabled={isProcessing||inspecting} id="file-input" className="file-picker" aria-label="Selecionar ficheiro ou ZIP" />
                <label htmlFor="file-input" className="inline-block px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-lg text-xs cursor-pointer transition">
                  Selecionar Ficheiro
                </label>
                {uploadedFile && (
                  <div className="text-xs text-emerald-400 font-mono pt-2">
                    Ficheiro selecionado: {uploadedFile.name} ({(uploadedFile.size / 1024 / 1024).toFixed(2)} MiB · {uploadedFile.size.toLocaleString('pt-PT')} bytes)
                  </div>
                )}
              </div>

              {inspecting&&<p role="status">A validar o conteúdo e o tamanho descomprimido do ZIP…</p>}
              {uploadedFile&&uploadMode&&!inspecting&&<p className="text-sm text-slate-400">{uploadMode==='drive'?'Modo Drive: lista de ficheiros, abertura e download do original.':'Modo Web: index.html será apresentado diretamente no navegador.'}</p>}
              {tierNotice&&!inspecting&&<p role="status" className="text-sm text-cyan-400">{tierNotice}</p>}
              {uploadedFile&&checkedSize>uploadedFile.size&&<p className="text-sm text-slate-400">Tamanho descomprimido considerado: {(checkedSize/1048576).toFixed(2)} MiB.</p>}
              {validation?.blocked&&<div role="alert" className="operation-error space-y-2">
                {validation.excessBytes>0&&<p>O ficheiro excede o escalão {selectedTier} ({TIER_LIMITS[selectedTier]/1048576} MiB) em {(validation.excessBytes/1048576).toFixed(2)} MiB ({validation.excessBytes.toLocaleString('pt-PT')} bytes).</p>}
                {!validation.recommended&&<p>O ficheiro ultrapassa o máximo Heavy de 500 MiB. Reduz o tamanho antes de publicar.</p>}
                {validation.excessBytes>0&&validation.recommended&&selectedTier!==validation.recommended&&<button type="button" disabled={isProcessing} onClick={()=>{setSelectedTier(validation.recommended);setTierNotice('Escalão recomendado selecionado.');setError('');}}>Mudar para {validation.recommended} · {pricing[validation.recommended].price} KAS</button>}
                {validation.transportExceeded&&<p>O serviço local aceita até {validation.operationalLimit/1048576} MiB por upload. Heavy prevê até 500 MiB, mas esse envio ainda não está disponível neste piloto.</p>}
              </div>}

              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 text-xs space-y-2 font-mono">
                <div className="flex justify-between text-slate-400">
                  <span>Preço previsto (sem cobrança automática):</span>
                  <span className="text-white font-bold">{currentPrice} KAS</span>
                </div>
                <div className="flex justify-between text-slate-400">
                  <span>Recompensa Nós P2P (95%):</span>
                  <span className="text-emerald-400">{p2pFee} KAS</span>
                </div>
                <div className="flex justify-between text-slate-400">
                  <span>Comissão Protocolo (5%):</span>
                  <span className="text-cyan-400">{founderFee} KAS</span>
                </div>
              </div>

              <label className="wallet-confirm"><input type="checkbox" checked={testnetDeploy} disabled={isProcessing} onChange={event=>setTestnetDeploy(event.target.checked)}/>Preparar pagamento testnet após guardar</label>
              <p>Deploy guarda e verifica o ficheiro, depois abre a revisão 95%/5%. A assinatura na carteira e o envio são confirmados por ti.</p>
              <button
                onClick={handleProcessAndDeploy}
                disabled={!uploadedFile || inspection!=='ready' || validation?.blocked || isProcessing || !service || online<6 || testnetDeploy&&(wallet?.network!=='testnet-10'||!wallet?.signingSupported) || ownershipEnabled&&(!publicationName.trim()||bindAuthor&&!ownershipReady)}
                className="w-full py-3 bg-cyan-500 hover:bg-cyan-400 disabled:bg-slate-800 text-slate-950 font-bold rounded-xl transition flex justify-center items-center gap-2"
              >
                {isProcessing ? <><RefreshCw className="w-5 h-5 animate-spin" /> A publicar e verificar…</> : testnetDeploy?'Deploy · rever pagamento testnet':'Guardar ficheiro e continuar'}
              </button>

              {testnetDeploy&&(wallet?.network!=='testnet-10'||!wallet?.signingSupported)&&<p role="status">Liga KasWare ou Kastle em testnet-10 antes de preparar o Deploy.</p>}

              {isProcessing && (
                <div className="space-y-2">
                  <div className="flex justify-between text-xs text-slate-400 font-mono">
                    <span>{sliceProgress<100?'A carregar ficheiro…':'Ficheiro enviado. A criar células, distribuir e verificar…'}</span>
                    <span>{sliceProgress<100?sliceProgress+'%':''}</span>
                  </div>
                  <div className="w-full h-2 bg-slate-950 rounded-full overflow-hidden">
                    <div className="h-full bg-cyan-500 transition-all duration-300" style={{ width: `${sliceProgress}%` }}></div>
                  </div>
                </div>
              )}

              {error&&<p role="alert" className="operation-error">{error}</p>}
              <p className="text-xs text-slate-400">Qualquer ficheiro ou ZIP até 50 MiB (Micro: 5 MiB). ZIP com index.html na raiz abre como site; sem index.html abre como Drive. São necessários os seis nós online.</p>
              {deployment && (
                <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 space-y-3">
                  <div className="flex items-center gap-2 text-emerald-400 font-bold text-sm">
                    <CheckCircle2 className="w-5 h-5" /> App guardada e reconstrução verificada!
                  </div>
                  <p className="text-xs text-slate-400">Conteúdo guardado e verificado. O pagamento é um passo separado.</p>
                  {deployment.alreadyApplied&&<p>Este conteúdo já está autorizado nesta publicação. Não foi criada uma publicação duplicada.</p>}
                  <button type="button" onClick={()=>go('apps')}>Ver na Biblioteca</button>
                  <div className="text-xs font-mono text-slate-300 break-all bg-slate-950 p-2 rounded border border-slate-800">
                    <strong>SHA-256 do manifesto:</strong> {deployment.id}
                  </div>
                  <div className="text-xs text-slate-400">
                    <a className="app-link" href={deployment.url} target="_blank" rel="noopener noreferrer">Pré-visualizar conteúdo local (sem confirmação de pagamento)</a>
                  </div>
                </div>
              )}
            </div>
            </>}

          </div>
        )}

</div>,document.getElementById('operations-deploy'))}
    {createPortal(<div className="operations"><Publications service={service} refresh={refresh} showDeployments={false} wallet={wallet} connection={walletConnection} drafts={drafts} onResume={resumeDraft} onNew={startPublication} onApplied={applied}/></div>,document.getElementById('operations-apps'))}
  </>;
}
