import {browserOnly} from './public-testnet.js';
import {deploymentPrice} from './upload-policy.js';
import {LEGACY_UPLOAD_LIMIT} from '../lab/lib/large-policy.mjs';
import {StorageUsage} from './StorageUsage.jsx';
import { useContext,useEffect, useState, useRef,useCallback } from 'react';
import { createPortal } from 'react-dom';
import { uiReact as React,LanguageContext } from './ui-language.jsx';
import {PeerPanel} from './PeerPanel.jsx';
import {usePublicPackage} from './use-public-package.js';
import {packageCanPublish} from './package-inspection.js';
import {PackageInspection} from './PackageInspection.jsx';
import {CheckCircle2, RefreshCw, Upload, FileCode} from 'lucide-react';
import { PROTOCOL_CONFIG } from './config/protocol';
import { request, publish, inspectUpload, setAccessToken, shouldStreamFile } from './service';
import { Publications } from './Publications';
import {WalletPanel} from './WalletPanel';
import {OwnershipPanel} from './OwnershipPanel.jsx';
import {rememberVaultName} from './vault-names.js';
import {NodesPanel} from './NodesPanel.jsx';
import {uploadError} from './upload-errors.js';
import {VaultPanel} from './VaultPanel.jsx';
import {estimateVaultSize} from './vault-crypto.js';
import {inspectZipLocal} from './inspect-zip-local.js';
import {recommendedTier} from './upload-policy.js';
import {readDrafts,saveDraft} from './publication-drafts.js';
import {publicationProgress,resumePublication,updateIntentForApp} from './publication-progress.js';
import {updatePricePreview} from './update-price-preview.js';
import {updatePaymentAccess,originalPaymentDraft} from './update-payment-access.js';
import {TIER_LIMITS, PILOT_UPLOAD_LIMIT, tierAfterUpload, uploadValidation} from './upload-policy';

export default function App({page,openRequest,onService,onWallet}) {
  const language=useContext(LanguageContext),t=(pt,en)=>language==='en'?en:pt;
  const [deployEngine,setDeployEngine]=useState('peer'),[peerBusy,setPeerBusy]=useState(false);
  const [peerDestination,setPeerDestination]=useState('files');
  const publicMode=window.CELLCLOUD_CONFIG?.publicTestnet===true,privatePreview=browserOnly(window.CELLCLOUD_CONFIG);
  const directPage=privatePreview||page==='nodes'||page==='applications'||page==='deploy'&&deployEngine==='peer';
  const directPageRef=useRef(directPage);directPageRef.current=directPage;
  const currentPage=useRef(page);currentPage.current=page;
  const activeTab=page;
  const [selectedTier, setSelectedTier] = useState('STANDARD');
  const [uploadedFile, setUploadedFile] = useState(null);
  const [isPrivate,setIsPrivate]=useState(false);
  const publicPackage=usePublicPackage(uploadedFile,deployEngine==='lab'&&!isPrivate);
  const publicPackageOK=isPrivate||packageCanPublish(publicPackage.result,publicPackage.result?.kind==='app'?'apps':'files',publicPackage.accepted);
  const [vaultBusy,setVaultBusy]=useState(false);
  const [uploadMode,setUploadMode]=useState(null);
  const [tierNotice,setTierNotice]=useState('');
  const [checkedSize,setCheckedSize]=useState(0),[inspection,setInspection]=useState('idle');
  const inspecting=inspection==='pending';
  const [isProcessing, setIsProcessing] = useState(false);
  const [sliceProgress, setSliceProgress] = useState(0);
  const [deployment, setDeployment] = useState(null);
  const [testnetDeploy,setTestnetDeploy]=useState(true),[paymentRequest,setPaymentRequest]=useState(null);
  const [receipts,setReceipts]=useState([]),[flowLocation,setFlowLocation]=useState('deploy'),[paymentBusy,setPaymentBusy]=useState(false);
  const receiveReceipt=useCallback(receipt=>setReceipts(previous=>[receipt,...previous.filter(item=>item.transactionId!==receipt.transactionId)]),[]);
  const [service, setService] = useState(null);
  const [error, setError] = useState('');
  const [serviceError, setServiceError] = useState('');
  const [privateAccess, setPrivateAccess] = useState(false);
  const [accessCode, setAccessCode] = useState('');
  const processingRef=useRef(false),uploadAbort=useRef(null);
  const walletConnection=useRef(null),[wallet,setWallet]=useState(null);
  const updateWallet=useCallback(value=>{setWallet(value);onWallet(value);},[onWallet]);
  const ownershipEnabled=service?.ownership?.ownedAliasesEnabled===true;
  const [bindAuthor,setBindAuthor]=useState(true);
  const [publicationName,setPublicationName]=useState(''),[targetAppId,setTargetAppId]=useState(null),[activeDraft,setActiveDraft]=useState(null),[drafts,setDrafts]=useState([]),[draftWarning,setDraftWarning]=useState('');
  const draftScope=service?.ownership?.instanceId;
  const [ownershipBusy,setOwnershipBusy]=useState(false);
  const targetApp=service?.apps?.find(app=>app.id===targetAppId);
  const updateAccess=targetApp&&testnetDeploy?updatePaymentAccess(targetApp,wallet,receipts):null;
  const updateQuote=targetApp?updatePricePreview({app:targetApp,wallet,receipts,sizeBytes:uploadedFile?checkedSize:undefined}):null;
  useEffect(()=>{setDrafts(readDrafts(localStorage,draftScope));setActiveDraft(null);},[draftScope]);
  function go(next){window.dispatchEvent(new CustomEvent('cellcloud:go',{detail:{page:next}}));}
  function startPublication(app){if(processingRef.current||paymentBusy||ownershipBusy||vaultBusy||peerBusy)return;setDeployEngine(app?'lab':'peer');if(!app)setPeerDestination('files');setFlowLocation('deploy');setPaymentRequest(null);setTestnetDeploy(!app||service?.ownership?.updatePaymentsEnabled===true);setTargetAppId(app?.id||null);setPublicationName(app?.name||'');setActiveDraft(null);setUploadedFile(null);setDeployment(null);setInspection('idle');setError('');setBindAuthor(true);setIsPrivate(false);go('deploy');}
  function resumeDraft(saved,destination){if(processingRef.current||paymentBusy||ownershipBusy||vaultBusy||peerBusy)return;setDeployEngine('lab');const original=saved.appId&&service?.apps.find(app=>app.id===saved.appId),intent=saved.updateIntent||(original&&service.ownership.updatePaymentsEnabled?updateIntentForApp(original):undefined);const draft=resumePublication({...saved,...(intent?{updateIntent:intent,paymentRequired:true}:{})},receipts);const resumePage=destination||(service?.deployments.find(item=>item.id===draft.id)?.mode==='vault'?'deploy':'apps');setFlowLocation(resumePage);setIsPrivate(service?.deployments.find(item=>item.id===draft.id)?.mode==='vault');setActiveDraft(draft);setPublicationName(draft.name);setTestnetDeploy(draft.paymentRequired===true);setPaymentRequest(draft.paymentRequired?{manifestId:draft.id,name:draft.name,updateIntent:draft.updateIntent,nonce:Date.now()}:null);setTargetAppId(draft.appId);setDeployment(null);setUploadedFile(null);setError('');try{setDrafts(saveDraft(localStorage,draftScope,draft));}catch{setDraftWarning('O navegador não permitiu guardar o rascunho. Conclui a autorização antes de fechar esta página.');}go(resumePage);}
  function finishPublication(){const privateResult=service?.deployments.find(item=>item.id===activeDraft?.id)?.mode==='vault';setPaymentRequest(null);setActiveDraft(null);setDeployment(null);setUploadedFile(null);setPublicationName('');setTargetAppId(null);go(privateResult?'vaults':'apps');}
  function reviewOriginal(appId){
    if(processingRef.current||paymentBusy||ownershipBusy||vaultBusy)return;
    const app=service?.apps.find(item=>item.id===appId),access=updatePaymentAccess(app,wallet,receipts);
    if(!access.action){setError(access.reason||'O pagamento inicial já está confirmado.');return;}
    try{resumeDraft(originalPaymentDraft(app,service,access),page);}catch(error){setError(error.message);}
  }
  function applied(){refresh();}
  function showPeerDeploy(destination='files'){setPeerDestination(destination==='apps'?'apps':'files');setDeployEngine('peer');setFlowLocation('deploy');setTargetAppId(null);setActiveDraft(null);setPaymentRequest(null);setIsPrivate(false);go('deploy');}
  function chooseDeploy(engine,privateMode=false,destination='files'){if(peerBusy||isProcessing||paymentBusy||ownershipBusy||vaultBusy||privatePreview&&engine!=='peer')return;setDeployEngine(engine);setIsPrivate(privateMode);setPeerDestination(destination);}
  useEffect(()=>{setActiveDraft(null);setPaymentRequest(null);setDeployment(null);},[wallet?.publicKey,wallet?.address,wallet?.network]);
  const pendingDrafts=service?drafts.filter(draft=>{if(wallet?.network!=='testnet-10'||!wallet?.publicKey||draft.author!==wallet.publicKey)return false;const progress=publicationProgress(draft,service,receipts);return progress.publication&&!progress.complete;}):[];
  const activeProgress=activeDraft&&service?publicationProgress(activeDraft,service,receipts):null;
  useEffect(()=>{if(activeDraft&&flowLocation==='apps'){const frame=requestAnimationFrame(()=>document.getElementById(activeDraft.paymentRequired?'operations-library-payment':'operations-library-ownership')?.scrollIntoView({behavior:'smooth',block:'start'}));return()=>cancelAnimationFrame(frame);}},[activeDraft?.id,flowLocation]);
  useEffect(()=>{if(page==='deploy'&&flowLocation==='apps'&&!paymentBusy&&!ownershipBusy)startPublication();},[page]);
  const ownershipReady=wallet?.network==='testnet-10'&&wallet?.messageSigningSupported===true;
  async function refresh(signal,force=false){if(directPageRef.current&&!force)return;try{const data=await request('status',null,signal);if(!Array.isArray(data.nodes)||!Array.isArray(data.deployments)||!Array.isArray(data.apps))throw Error('Resposta inválida do armazenamento. Atualiza a ligação.');setService(data);onService(data);setServiceError('');setPrivateAccess(false);try{const result=await request('kaspa/receipts',{},signal);if(!signal?.aborted)setReceipts(result.receipts);}catch{}}catch(e){if(e.name==='AbortError')return;if(e.status===401){setService(null);onService(null);}setServiceError(e.message);setPrivateAccess(e.status===401);}}
  useEffect(()=>{const controller=new AbortController();refresh(controller.signal);return()=>controller.abort();},[page,deployEngine]);
  useEffect(()=>{const focus=()=>refresh();window.addEventListener('focus',focus);return()=>window.removeEventListener('focus',focus);},[]);
  useEffect(()=>{if(!serviceError||directPage)return;const controller=new AbortController();let running=false;const timer=setInterval(async()=>{if(running)return;running=true;try{await refresh(controller.signal);}finally{running=false;}},5000);return()=>{controller.abort();clearInterval(timer);};},[Boolean(serviceError),directPage]);
  useEffect(()=>{const reload=()=>refresh();window.addEventListener('cellcloud:refresh',reload);return()=>window.removeEventListener('cellcloud:refresh',reload);},[]);
  const online=service?.nodes.filter(n=>n.online).length||0;

  const pricing = {
    MICRO: { name: 'Micro App', price: PROTOCOL_CONFIG.PRICING_TIERS.MICRO, size: 'Até 5 MiB', desc: 'Ideal para landing pages e micro-sites estáticos.' },
    STANDARD: { name: 'Standard (Base)', price: PROTOCOL_CONFIG.PRICING_TIERS.STANDARD, size: 'Até 50 MiB', desc: 'Para PWAs e aplicações estáticas com vários recursos.' },
    HEAVY: { name: 'Heavy App', price: PROTOCOL_CONFIG.PRICING_TIERS.HEAVY, size: 'Até 500 MiB', desc: 'Disponível em testnet-10' },
    SUPER_HEAVY:{name:'Super Heavy',price:500,size:'Até 1 GiB',desc:'Upload por blocos'},
    ENTERPRISE:{name:'Enterprise',price:800,size:'Até 2 GiB',desc:'Upload por blocos'},
    ENTERPRISE_PLUS:{name:'Enterprise Plus',price:1000,size:'Até 5 GiB',desc:'800 + 200 por GiB adicional acima de 2 GiB'},
    UPDATE: { name: 'Updates / Fixes', price: PROTOCOL_CONFIG.PRICING_TIERS.UPDATE, size: 'Até 5 GiB', desc: 'Atualização assinada pelo autor, mantendo o mesmo endereço.' }
  };

  const currentPrice = targetApp?(updateQuote?.priceKas??pricing.UPDATE.price):deploymentPrice(selectedTier,checkedSize);
  const founderFee = (currentPrice * PROTOCOL_CONFIG.FOUNDER_FEE_PERCENTAGE).toFixed(2);
  const p2pFee = (currentPrice * PROTOCOL_CONFIG.P2P_POOL_PERCENTAGE).toFixed(2);
  const validation=uploadedFile?uploadValidation(checkedSize,selectedTier,isPrivate?LEGACY_UPLOAD_LIMIT:service?.limits?.maxUploadBytes):null;

  const handleFileUpload = (e) => {
    const file = e.target.files[0];
    e.target.value='';
    if (file) {
      if(/\.ccvault$/i.test(file.name)){setError('Usa o ficheiro original para um novo Deploy privado.');return;}
      setUploadedFile(file);
      setDeployment(null);setError('');setUploadMode(null);setTierNotice('');setCheckedSize(file.size);setInspection('pending');
    }
  };
  useEffect(()=>{
    if(!uploadedFile)return;let cancelled=false;setInspection('pending');setError('');setUploadMode(null);setTierNotice('');
    async function preview(){
      try{
        let info;
        if(isPrivate)info={sizeBytes:estimateVaultSize(uploadedFile,publicationName),mode:'vault'};
        else if(/\.zip$/i.test(uploadedFile.name)){info=await inspectZipLocal(uploadedFile);}
        else info={sizeBytes:uploadedFile.size,mode:/\.html?$/i.test(uploadedFile.name)?'web':'drive'};
        if(cancelled)return;const tier=recommendedTier(info.sizeBytes);setCheckedSize(info.sizeBytes);setUploadMode(info.mode);setSelectedTier(current=>tierAfterUpload(current,info.sizeBytes));setInspection('ready');
        setTierNotice(info.pendingBackend?'Plano provisório: este ZIP será validado ao confirmares o Deploy. Nenhum ficheiro foi enviado.':tier?`Escalão selecionado: ${tier} · ${deploymentPrice(tier,info.sizeBytes)} tKAS. Tamanho considerado: ${(info.sizeBytes/1048576).toFixed(2)} MiB.`:'O ficheiro excede 5 GiB.');
      }catch(error){if(!cancelled){setInspection('failed');setError(uploadError(error));}}
    }
    preview();return()=>{cancelled=true;};
  },[uploadedFile,isPrivate,isPrivate?publicationName:'']);

  const handleProcessAndDeploy = async () => {
    if (!uploadedFile || processingRef.current) return;
    if(!publicPackageOK){setError(t('Conclui a inspeção do pacote público e revê os avisos antes de continuar.','Complete public package inspection and review the notices before continuing.'));return;}
    if(updateAccess?.blocked){setError(updateAccess.reason);return;}
    if(ownershipEnabled&&!publicationName.trim()){setError('Dá um nome à publicação antes de carregar o ficheiro.');return;}
    if(inspection!=='ready'||uploadValidation(checkedSize,selectedTier,isPrivate?LEGACY_UPLOAD_LIMIT:service?.limits?.maxUploadBytes).blocked){setError('O tamanho do ficheiro ou ZIP ainda não foi validado para este escalão. Consulta os avisos.');return;}
    if(testnetDeploy&&(targetAppId&&!service?.ownership?.updatePaymentsEnabled||selectedTier==='UPDATE'&&!targetAppId)){setError('O pagamento UPDATE continua desativado. Desmarca a preparação do pagamento para testar apenas autoria.');return;}
    processingRef.current=true;
    setIsProcessing(true);
    setSliceProgress(0);setError('');setDeployment(null);
    try{
      if(/\.zip$/i.test(uploadedFile.name)&&!shouldStreamFile(uploadedFile)){
        const inspected=await inspectUpload(uploadedFile);
        if(inspected.sizeBytes!==checkedSize){setCheckedSize(inspected.sizeBytes);setSelectedTier(recommendedTier(inspected.sizeBytes));setTierNotice('Plano confirmado pelo conteúdo descomprimido. Revê os valores antes de continuar.');throw Error('O tamanho validado alterou o plano. Revê os valores e continua novamente.');}
      }
      if(testnetDeploy){const current=await walletConnection.current?.current();if(current?.network!=='testnet-10'||!current.signingSupported)throw Error('Liga uma carteira compatível em Testnet-10 antes de preparar o Deploy.');}
      const paymentIntent=targetApp&&testnetDeploy?updateIntentForApp(targetApp):undefined;
      const account=ownershipEnabled&&bindAuthor?await walletConnection.current?.current():null;
      if(ownershipEnabled&&bindAuthor&&(!account?.messageSigningSupported||account.network!=='testnet-10'))throw Error('OWNERSHIP_COMPATIBLE_TESTNET_WALLET_REQUIRED');
      if(targetApp&&account?.publicKey!==targetApp.author_pubkey)throw Error('ORIGINAL_AUTHOR_REQUIRED');
      uploadAbort.current=new AbortController();const result=await publish(uploadedFile,selectedTier,setSliceProgress,{authorPublicKey:account?.publicKey,signal:uploadAbort.current.signal});
      const existing=service.apps?.find(app=>app.ownershipVerified&&(targetAppId?app.id===targetAppId&&app.current===result.id:app.rootManifestId===result.id));
      setDeployment({...result,alreadyApplied:Boolean(existing)});
      {
        const draft={id:result.id,name:publicationName.trim()||uploadedFile.name,fileName:uploadedFile.name,author:account?.publicKey||null,appId:targetAppId,createdAt:Date.now(),paymentRequired:testnetDeploy,ownershipRequired:Boolean(ownershipEnabled&&account&&!existing),...(paymentIntent?{updateIntent:paymentIntent}:{})};setActiveDraft(draft);setFlowLocation('deploy');
        try{setDrafts(saveDraft(localStorage,draftScope,draft));setDraftWarning('');}
        catch{setDrafts(previous=>[...previous.filter(item=>item.id!==draft.id),draft]);setDraftWarning('O navegador não permitiu guardar o rascunho. Conclui a autorização antes de fechar esta página.');}
      }
      await refresh();
      if(testnetDeploy)setPaymentRequest({manifestId:result.id,name:publicationName.trim()||uploadedFile.name,updateIntent:paymentIntent,requestSignature:true,nonce:Date.now()});
    }
    catch(e){if(e.metadata){setCheckedSize(e.metadata.sizeBytes);setSelectedTier(e.metadata.recommendedTier);}setError(e.name==='AbortError'?'Envio ou acompanhamento pausado. Continua com o mesmo ficheiro; os blocos recebidos ficam guardados. A verificação já iniciada continua no motor.':uploadError(e));await refresh();}
    finally{setIsProcessing(false);processingRef.current=false;}
  };

  async function publishPrivate(file,owner,privateName){
    if(processingRef.current||paymentBusy||ownershipBusy)throw Error('Conclui a operação atual antes de criar outro cofre.');
    if(!ownershipEnabled||service?.privateVaults?.enabled!==true||online<6)throw Error('Liga o laboratório de autoria com os seis nós disponíveis.');
    const account=await walletConnection.current.current();if(account.network!=='testnet-10'||account.publicKey!==owner||!account.signingSupported)throw Error('VAULT_WALLET_CHANGED');
    const tier=recommendedTier(file.size);if(!tier||file.size>LEGACY_UPLOAD_LIMIT)throw Error('O cofre excede 500 MiB.');
    processingRef.current=true;setIsProcessing(true);setError('');
    try{
      const result=await publish(file,tier,setSliceProgress,{authorPublicKey:owner});
      rememberVaultName(localStorage,owner,result.id,privateName);
      const draft={id:result.id,name:'Cofre privado',fileName:'content.ccvault',author:owner,appId:null,createdAt:Date.now(),paymentRequired:true,ownershipRequired:true};
      setDrafts(saveDraft(localStorage,draftScope,draft));setFlowLocation('deploy');setActiveDraft(draft);setTestnetDeploy(true);setSelectedTier(tier);setPublicationName('');setUploadedFile(null);await refresh();
      setPaymentRequest({manifestId:result.id,name:'Cofre privado',requestSignature:true,nonce:Date.now()});
    }catch(error){await refresh();throw error;}finally{processingRef.current=false;setIsProcessing(false);}
  }

  const completionPanel=activeDraft&&activeProgress&&<section className="publication-completion publication-entry">
      {activeProgress.historicalCompletion&&<p>A operação já foi aplicada e confirmada anteriormente. A confirmação atual do recibo está a ser revista no Histórico; não voltes a pagar nem a assinar autoria.</p>}
      {activeProgress.ownershipRequired&&!activeProgress.ownershipDone&&(activeProgress.paymentDone?<>
        <h3>Último passo: autoria</h3><p>O pagamento e a autoria têm estados separados. Esta autorização não movimenta KAS.</p>
        {service.ownership.domain===location.origin?<OwnershipPanel compact key={activeDraft.id+':'+(activeDraft.appId||'new')} service={service} wallet={wallet} connection={walletConnection} refresh={refresh} selection={{manifestId:activeDraft.id,appId:activeDraft.appId||'',name:activeDraft.name,updateIntent:activeDraft.updateIntent}} onApplied={applied} onBusyChange={setOwnershipBusy}/>:<div role="status"><p>O endereço estável está vinculado ao laboratório local. O conteúdo e o recibo ficam guardados; conclui a autoria no domínio original.</p><a className="app-link" href={service.ownership.domain+'/#apps'} target="_blank" rel="noopener noreferrer">Abrir laboratório de autoria →</a></div>}
      </>:<p>Depois da confirmação do pagamento, a autorização de autoria aparece aqui.</p>)}
      {activeProgress.complete&&<><h3>Publicação concluída</h3><p>{activeProgress.publication?.mode==='vault'?'Cofre guardado. Abre a secção Cofres para desbloquear o conteúdo.':'Os passos pedidos foram concluídos. Encontras o conteúdo e o histórico em Ficheiros.'}</p><button type="button" onClick={finishPublication}>{activeProgress.publication?.mode==='vault'?'Ver nos Cofres':'Ver em Ficheiros'}</button></>}
      {draftWarning&&<p role="alert">{draftWarning}</p>}
    </section>;
  return <>
    {createPortal(<div className="operations">{!directPage&&!['apps','guide','home'].includes(page)&&(page==='overview'||!service||serviceError)&&<div className="service-banner" role="status">
      <span>{serviceError||(service ? `Armazenamento ligado · ${online}/${service.nodes.length} nós online` : 'A contactar armazenamento…')}</span>
      <button onClick={()=>refresh()} type="button">Atualizar ligação</button>
      {privateAccess&&<form onSubmit={e=>{e.preventDefault();setAccessToken(accessCode);setAccessCode('');refresh();}}><label>Acesso ao serviço <input type="password" value={accessCode} onChange={e=>setAccessCode(e.target.value)} autoComplete="off" required /></label><button type="submit">Ligar</button></form>}
    </div>}</div>,document.getElementById('operations-status'))}
    {createPortal(<div className="operations"><WalletPanel browserOnly={privatePreview} visible={page==='overview'} paymentVisible={!privatePreview&&page==='receipts'} deployVisible={!privatePreview&&page===flowLocation&&Boolean(activeDraft)} flowLocation={flowLocation} openRequest={openRequest} service={service} tier={selectedTier} onWallet={updateWallet} sharedConnection={walletConnection} paymentRequest={paymentRequest} receipts={receipts} names={drafts} completion={completionPanel} checkoutProgress={activeProgress} onOriginalPayment={reviewOriginal} onPause={()=>activeProgress?.complete?finishPublication():go(isPrivate?'vaults':'apps')} onReceipt={receiveReceipt} onBusyChange={setPaymentBusy}/></div>,document.getElementById('operations-wallet'))}
    {createPortal(page==='deploy'?<section className="operations deploy-destinations" aria-label={t('Tipo de publicação','Publication type')}><h2>{t('O que vais publicar?','What will you publish?')}</h2><div className="deploy-choice-grid">
      <button type="button" aria-pressed={deployEngine==='peer'&&peerDestination==='files'} disabled={peerBusy||isProcessing||paymentBusy||ownershipBusy||vaultBusy||Boolean(targetApp)||Boolean(activeDraft)} onClick={()=>chooseDeploy('peer')}><strong>{t('Publicar ficheiros','Publish files')}</strong><span>{t('Imagens, documentos e backups públicos.','Public images, documents and backups.')}</span></button>
      <button type="button" aria-pressed={deployEngine==='peer'&&peerDestination==='apps'} disabled={peerBusy||isProcessing||paymentBusy||ownershipBusy||vaultBusy||Boolean(targetApp)||Boolean(activeDraft)} onClick={()=>chooseDeploy('peer',false,'apps')}><strong>{t('Publicar uma app','Publish an app')}</strong><span>{t('ZIP compilado com index.html na raiz.','Compiled ZIP with index.html at its root.')}</span></button>
      {publicMode?<button type="button" onClick={()=>go('vaults')}><strong>{t('Guardar num cofre','Save to a vault')}</strong><span>{t('Cofres P2P em preparação. Ver detalhes.','P2P Vaults in development. See details.')}</span></button>:<button type="button" aria-pressed={deployEngine==='lab'&&isPrivate} disabled={privatePreview||peerBusy||isProcessing||paymentBusy||ownershipBusy||vaultBusy||Boolean(targetApp)||Boolean(activeDraft)} onClick={()=>chooseDeploy('lab',true)}><strong>{t('Guardar num cofre','Save to a vault')}</strong><span>{t('Proteção por carteira e palavra-passe.','Wallet and password protection.')}</span></button>}
    </div><p className="muted">{deployEngine==='peer'?t('Conclui o pagamento e ativa o teu link estável, passo a passo.','Complete payment and activate your stable link, step by step.'):isPrivate?t('Cofre protegido por carteira e palavra-passe, no percurso local existente.','Wallet and password protected vault, using the existing local path.'):t('Percurso local anterior selecionado. Os registos existentes são preservados.','Previous local flow selected. Existing records are preserved.')}</p>
    <details className="legacy-deploy-options" hidden={publicMode}><summary>{t('Avançado · percurso local anterior','Advanced · previous local flow')}</summary><p>{t('Para continuar a testar os endereços criados no motor local anterior. As novas publicações P2P também têm link estável e versões; não precisas desta opção para fazer UPDATE.','For continuing tests of addresses created with the previous local engine. New P2P publications also have stable links and versions; this option is not needed for UPDATE.')}</p><button type="button" aria-pressed={deployEngine==='lab'&&!isPrivate} disabled={privatePreview||peerBusy||isProcessing||paymentBusy||ownershipBusy||vaultBusy||Boolean(targetApp)||Boolean(activeDraft)} onClick={()=>chooseDeploy('lab')}>{t('Usar percurso local anterior','Use previous local flow')}</button></details>
    </section>:null,document.getElementById('operations-deploy-options'))}
    <PeerPanel wallet={wallet} connection={walletConnection} page={page} destination={peerDestination} deployVisible={page==='deploy'&&deployEngine==='peer'} onDeploy={showPeerDeploy} onLibrary={destination=>go(destination==='apps'?'applications':'apps')} onBusyChange={setPeerBusy}/>
    {createPortal(<div className="operations">        {/* DEPLOY TAB */}
        {activeTab === 'deploy' && deployEngine==='lab' && (
          <div className="max-w-3xl mx-auto space-y-8">
            {ownershipEnabled&&<><ol className="publication-steps" aria-label="Etapas da publicação"><li className={!activeDraft?'active':'done'}><b>01</b><span>Nome e ficheiro</span></li><li className={isProcessing?'active':activeDraft?'done':''}><b>02</b><span>Guardar e verificar</span></li><li className={activeProgress?.stage==='payment'||activeProgress?.stage==='tracking'?'active':activeDraft?'done':''}><b>03</b><span>Pagamento</span></li><li className={activeProgress?.stage==='ownership'?'active':activeProgress?.complete?'done':''}><b>04</b><span>Autoria e conclusão</span></li></ol>
              {draftWarning&&<p role="alert">{draftWarning}</p>}
              {!activeDraft&&pendingDrafts.length>0&&<details className="draft-shelf"><summary>Retomar uma publicação por concluir</summary>{pendingDrafts.map(draft=><div className="draft-row" key={draft.id}><span>{draft.name} · {draft.fileName}</span><button type="button" disabled={isProcessing} onClick={()=>resumeDraft(draft)}>Retomar publicação</button></div>)}</details>}
              {targetApp&&<div className="access-note"><div><strong>Atualizar: {targetApp.name}</strong><p>O endereço mantém-se. A versão atual só muda depois de assinares.</p><p>{service.ownership.updatePaymentsEnabled?'UPDATE: 10 até 100 MiB; 50 até 500 MiB; 100 até 1 GiB; 150 até 2 GiB; +50 por GiB adicional. Taxa de rede à parte.':'Regra UPDATE por tamanho até 5 GiB. Pagamento indisponível neste serviço.'}</p>{updateQuote&&<div className="update-price-preview"><strong>Preço previsto da atualização</strong>{updateQuote.blocked?<p>{updateQuote.reason}</p>:<><p>Capacidade paga: {updateQuote.paidTier} · {updateQuote.capacityBytes/1048576} MiB</p><p>Nova versão: {(checkedSize/1048576).toFixed(2)} MiB · {updateQuote.newTier}</p><p><span>Taxa fixa UPDATE:</span> {updateQuote.priceKas} tKAS</p></>}</div>}<button type="button" disabled={isProcessing} onClick={()=>startPublication()}>Criar outra publicação</button></div></div>}
              {updateAccess?.blocked&&!activeDraft&&<div className="access-note" role="status"><p>{updateAccess.reason}</p>{updateAccess.action&&<><p>O pagamento inicial usa o preço do plano original. Se já guardaste a atualização, podes retomá-la nos Pendentes.</p><button type="button" disabled={isProcessing||paymentBusy||ownershipBusy} onClick={()=>reviewOriginal(targetApp.id)}>{updateAccess.action==='track'?'Consultar recibo inicial':'Rever pagamento inicial'}</button></>}</div>}

              {activeDraft&&<div className="draft-completion"><div className="access-note"><div><strong>{activeDraft.name}</strong><p>{activeDraft.fileName}</p><p>Ficheiro guardado e verificado. Conclui os passos abaixo nesta página; não precisas de o carregar novamente.</p></div></div>{!isPrivate&&<button type="button" disabled={ownershipBusy||paymentBusy} onClick={()=>go('apps')}>Continuar mais tarde em Ficheiros</button>}</div>}

            </>}
            {isProcessing&&shouldStreamFile(uploadedFile||{})&&<button type="button" onClick={()=>uploadAbort.current?.abort()}>Pausar e retomar mais tarde</button>}
            {!activeDraft&&<>
            <section className="publication-setup"><div className="publication-privacy publication-entry"><strong>Destino da publicação</strong><div className="publication-actions"><button type="button" aria-pressed={!isPrivate} disabled={isProcessing||vaultBusy} onClick={()=>setIsPrivate(false)}>Público · Ficheiros</button><button type="button" aria-pressed={isPrivate} disabled={isProcessing||vaultBusy||Boolean(targetApp)} onClick={()=>setIsPrivate(true)}>Privado · Cofres</button></div><p>{isPrivate?'Conclui o Deploy aqui. Depois do pagamento e da autoria, o conteúdo fica em Cofres, protegido por carteira e palavra-passe.':'Depois de concluir o Deploy, o conteúdo fica em Ficheiros e pode ser aberto por quem tiver o link.'}</p></div>{!activeDraft&&<div className="publication-name"><label>{isPrivate?'Nome privado':'Nome da publicação'}<input value={publicationName} onChange={event=>setPublicationName(event.target.value)} maxLength={80} placeholder="Ex.: Fotografias da viagem" disabled={isProcessing||vaultBusy||Boolean(targetApp)} required/></label><p>{isPrivate?'Este nome fica cifrado e só aparece depois do desbloqueio.':'Este nome identifica o conteúdo em Ficheiros. Depois de assinado, fica associado ao endereço estável.'}</p></div>}</section>{ownershipEnabled&&!activeDraft&&!isPrivate&&<div className="access-note"><div><strong>Autoria da publicação</strong><p>Depois de guardar o ficheiro, revês e assinas aqui a autorização. Só depois aparece como concluído em Ficheiros.</p>{!ownershipReady&&<button type="button" onClick={()=>window.dispatchEvent(new Event('cellcloud:open-wallet'))}>Ligar carteira para autoria</button>}<details><summary>Teste de armazenamento sem autoria</summary><label className="wallet-confirm"><input type="checkbox" checked={bindAuthor} disabled={isProcessing||Boolean(targetApp)} onChange={event=>setBindAuthor(event.target.checked)}/>Preparar autoria para criar versões assinadas</label><p>Sem autoria, o ficheiro fica como publicação avulsa e não pode receber proprietário retroativamente.</p></details></div></div>}
            <div className="bg-slate-900 p-6 rounded-2xl border border-slate-800 space-y-6">
              <h3 className="text-xl font-bold text-white flex items-center gap-2">
                <Upload className="w-5 h-5 text-cyan-400" /> Carregar conteúdo
              </h3>

              {!targetApp&&<div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                {Object.keys(pricing).filter(key=>key!=='UPDATE'&&(!isPrivate||TIER_LIMITS[key]<=LEGACY_UPLOAD_LIMIT)).map((tierKey) => (
                  <button
                    key={tierKey}
                    disabled={isProcessing||inspecting||vaultBusy} onClick={() => {setSelectedTier(tierKey);setTierNotice('');}}
                    className={`pricing-tier p-3 rounded-xl border text-left transition ${
                      selectedTier === tierKey 
                        ? 'border-cyan-500 bg-cyan-500/10 text-white' 
                        : 'border-slate-800 bg-slate-950 text-slate-400 hover:border-slate-700'
                    }`}
                  >
                    <div className="font-bold text-sm">{pricing[tierKey].name}</div>
                    <div className="text-xs text-cyan-400 font-mono mt-1">{deploymentPrice(tierKey,checkedSize||0)} tKAS</div>
                    <div className="pricing-limit">{pricing[tierKey].size}</div>
                    {['HEAVY','ENTERPRISE_PLUS'].includes(tierKey)&&<div className="pricing-availability">{pricing[tierKey].desc}</div>}
                  </button>
                ))}
              </div>}

              {!targetApp&&<p className="pricing-capacity-note">Público: até 5 GiB por blocos. Cofres: até 500 MiB. Para ZIPs, considera-se o maior entre o arquivo e o conteúdo descomprimido.</p>}
              <div className="border-2 border-dashed border-slate-800 hover:border-cyan-500/50 rounded-2xl p-8 text-center space-y-3 bg-slate-950/50 transition">
                <FileCode className="w-10 h-10 text-slate-500 mx-auto" />
                <div className="text-sm text-slate-300">Carrega um ficheiro ou ZIP. Sites abrem diretamente; outros conteúdos abrem em Drive.</div>
                {!isPrivate&&<p className="text-xs text-slate-400">ZIP para abrir no gateway: até 1.000 entradas e índice interno até 4 MiB. Para sites, carrega a versão compilada sem node_modules nem .git.</p>}
                <input type="file" onChange={handleFileUpload} disabled={isProcessing||inspecting||vaultBusy} id="file-input" className="file-picker" aria-label="Selecionar ficheiro ou ZIP" />
                <label htmlFor="file-input" className="inline-block px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-lg text-xs cursor-pointer transition">
                  Selecionar Ficheiro
                </label>
                {uploadedFile && (
                  <div className="text-xs text-emerald-400 font-mono pt-2">
                    Ficheiro selecionado: {uploadedFile.name} ({(uploadedFile.size / 1024 / 1024).toFixed(2)} MiB · {uploadedFile.size.toLocaleString('pt-PT')} bytes)
                  </div>
                )}
              </div>

              {inspecting&&<p role="status">A calcular o plano neste navegador…</p>}
              {uploadedFile&&uploadMode&&!inspecting&&<p className="text-sm text-slate-400">{isPrivate?'Modo Cofre: nome e ficheiro cifrados antes do envio.':uploadMode==='drive'?'Modo Drive: lista de ficheiros, abertura e download do original.':'Modo Web: index.html será apresentado diretamente no navegador.'}</p>}
              {tierNotice&&!inspecting&&<p role="status" className="text-sm text-cyan-400">{tierNotice}</p>}
              {uploadedFile&&!isPrivate&&<PackageInspection inspection={publicPackage.result} error={publicPackage.error} destination={publicPackage.result?.kind==='app'?'apps':'files'} accepted={publicPackage.accepted} onAccept={publicPackage.setAccepted}/>}
              {uploadedFile&&checkedSize>uploadedFile.size&&<p className="text-sm text-slate-400">{isPrivate?'Tamanho cifrado considerado:':'Tamanho descomprimido considerado:'} {(checkedSize/1048576).toFixed(2)} MiB.</p>}
              {validation?.blocked&&<div role="alert" className="operation-error space-y-2">
                {validation.excessBytes>0&&<p>O ficheiro excede o escalão {selectedTier} ({TIER_LIMITS[selectedTier]/1048576} MiB) em {(validation.excessBytes/1048576).toFixed(2)} MiB ({validation.excessBytes.toLocaleString('pt-PT')} bytes).</p>}
                {!validation.recommended&&<p>O ficheiro ultrapassa o máximo público de 5 GiB. Reduz o tamanho antes de publicar.</p>}
                {validation.excessBytes>0&&validation.recommended&&selectedTier!==validation.recommended&&<button type="button" disabled={isProcessing} onClick={()=>{setSelectedTier(validation.recommended);setTierNotice('Escalão recomendado selecionado.');setError('');}}>Mudar para {validation.recommended} · {deploymentPrice(validation.recommended,checkedSize)} tKAS</button>}
                {validation.transportExceeded&&<p>Este serviço aceita até {validation.operationalLimit/1048576} MiB por publicação.</p>}
              </div>}

              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 text-xs space-y-2 font-mono">
                <div className="flex justify-between text-slate-400">
                  <span>Preço previsto (sem cobrança automática):</span>
                  <span className="text-white font-bold">{currentPrice} tKAS</span>
                </div>
                <div className="flex justify-between text-slate-400">
                  <span>Recompensa Nós P2P (95%):</span>
                  <span className="text-emerald-400">{p2pFee} tKAS</span>
                </div>
                <div className="flex justify-between text-slate-400">
                  <span>Comissão Protocolo (5%):</span>
                  <span className="text-cyan-400">{founderFee} tKAS</span>
                </div>
              </div>

              {isPrivate&&<VaultPanel createOnly visible={page==='deploy'&&!activeDraft} wallet={wallet} connection={walletConnection} creationName={publicationName} creationFile={uploadedFile} canPublish={Boolean(service?.privateVaults?.enabled&&!serviceError&&online===6&&inspection==='ready'&&!validation?.blocked&&!isProcessing&&!paymentBusy)} onPublish={publishPrivate} onBusyChange={setVaultBusy}/>}
              {!isPrivate&&<><label className="wallet-confirm"><input type="checkbox" checked={testnetDeploy} disabled={isProcessing} onChange={event=>setTestnetDeploy(event.target.checked)}/>Preparar pagamento testnet após guardar</label>
              <p>Ao continuar, abre o resumo do Deploy. Revê os valores, pede a assinatura na carteira e confirma o envio no passo seguinte.</p>
              <button
                onClick={handleProcessAndDeploy}
                disabled={!uploadedFile || !publicPackageOK || inspection!=='ready' || validation?.blocked || updateAccess?.blocked || isProcessing || !service || Boolean(serviceError) || online<6 || testnetDeploy&&(wallet?.network!=='testnet-10'||!wallet?.signingSupported) || ownershipEnabled&&(!publicationName.trim()||bindAuthor&&!ownershipReady)}
                className="w-full py-3 bg-cyan-500 hover:bg-cyan-400 disabled:bg-slate-800 text-slate-950 font-bold rounded-xl transition flex justify-center items-center gap-2"
              >
                {isProcessing ? <><RefreshCw className="w-5 h-5 animate-spin" /> A publicar e verificar…</> : testnetDeploy?(targetApp?'Update · assinar na carteira':'Deploy · assinar na carteira'):'Guardar ficheiro e continuar'}
              </button>
              </>}

              {testnetDeploy&&(wallet?.network!=='testnet-10'||!wallet?.signingSupported)&&<p role="status">Liga uma carteira compatível em Testnet-10 antes de preparar o Deploy.</p>}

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
              <p className="text-xs text-slate-400">Micro: até 5 MiB · Standard: até 50 MiB · Heavy: até 500 MiB. ZIP com index.html na raiz abre como site; sem index.html abre como Drive. Ficheiros públicos até 5 GiB usam envio retomável. São necessários os seis nós online.</p>
              {deployment && (
                <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 space-y-3">
                  <div className="flex items-center gap-2 text-emerald-400 font-bold text-sm">
                    <CheckCircle2 className="w-5 h-5" /> App guardada e reconstrução verificada!
                  </div>
                  <p className="text-xs text-slate-400">Conteúdo guardado e verificado. O pagamento é um passo separado.</p>
                  {deployment.alreadyApplied&&<p>Este conteúdo já está autorizado nesta publicação. Não foi criada uma publicação duplicada.</p>}
                  <button type="button" onClick={()=>go('apps')}>Ver em Ficheiros</button>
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
    {createPortal(<div className="operations">{page==='apps'&&!privatePreview&&!publicMode&&<details className="surface legacy-library" open><summary>{t('Endereços com versões · percurso local','Versioned addresses · local path')}</summary><Publications service={service} refresh={refresh} showDeployments={false} wallet={wallet} connection={walletConnection} drafts={drafts} receipts={receipts} onResume={resumeDraft} onNew={startPublication} onApplied={applied}/>{!service&&<p>{t('O serviço local de versões não está ligado. As publicações P2P acima são independentes deste serviço.','The local versioning service is not connected. P2P publications above are independent of this service.')}</p>}</details>}</div>,document.getElementById('operations-apps'))}
    {createPortal(<div className="operations">{publicMode?<section className="surface"><h2>{t('Cofres P2P em preparação','P2P Vaults in development')}</h2><p>{t('Nesta versão, podes publicar ficheiros e apps públicos. O modo privado será ativado quando a cifragem antes do envio e o desbloqueio com carteira e palavra-passe estiverem validados no fluxo P2P.','This release supports public files and apps. Private uploads will be enabled once encryption before upload and unlocking with both wallet and password are validated in the P2P flow.')}</p></section>:privatePreview?<section className="surface"><h2>{t('Cofres · percurso local','Vaults · local path')}</h2><p>{t('Este preview testa publicações públicas P2P. Os Cofres ainda usam o serviço local: testa-os em http://127.0.0.1:5191/. Não envies ficheiros privados neste percurso público.','This preview tests public P2P publications. Vaults still use the local service: test them at http://127.0.0.1:5191/. Do not upload private files through this public path.')}</p></section>:<VaultPanel visible={page==='vaults'} service={service} wallet={wallet} connection={walletConnection} pendingDrafts={pendingDrafts.filter(d=>service?.deployments.find(p=>p.id===d.id)?.mode==='vault'&&d.author===wallet?.publicKey)} onResume={resumeDraft}/>}</div>,document.getElementById('operations-vaults'))}
    {createPortal(<div className="operations">{!privatePreview&&<StorageUsage service={service} wallet={wallet}/>}</div>,document.getElementById('operations-storage-usage'))}
    {createPortal(<div className="operations">{!privatePreview&&<NodesPanel service={service} refresh={refresh} wallet={wallet} connection={walletConnection}/>}</div>,document.getElementById('operations-nodes'))}
    {!paymentRequest&&completionPanel&&createPortal(<div className="operations">{completionPanel}</div>,document.getElementById(flowLocation==='vaults'?'operations-vault-ownership':flowLocation==='apps'?'operations-library-ownership':'operations-deploy-ownership'))}
  </>;
}
