import {UploadAccess} from './UploadAccess.jsx';
import {publicPeerRecord} from './public-testnet.js';
import {useContext,useEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {uiReact as React,LanguageContext} from './ui-language.jsx';
import {PeerClient,WorkerClient,savedPeers,rememberPeer} from './peer-client.js';
import {BrowserKaspaClient} from './peer-kaspa.js';
import {transferFile,retrieveFile,checkBrowserCodec} from './peer-transfer.js';
import {validateManifest} from '../protocol/manifest.js';
import {verifyPaymentReview} from './wallet-verifier.js';
import {isDigest} from '../protocol/integrity.js';
import {viewerLink} from '../viewer/policy.js';
import {readJournal,writeJournal,walletRecords,recordKind,latestRecords} from './peer-journal.js';
import {PeerLibrary} from './PeerLibrary.jsx';
import {recommendedTier,deploymentPrice,TIER_LIMITS} from './upload-policy.js';
import {verifyRecoveredReceipt} from './peer-recovery.js';
import {packageCanPublish} from './package-inspection.js';
import {PackageInspection} from './PackageInspection.jsx';
import {usePublicPackage} from './use-public-package.js';
import {expectedHead,verifyHeadChain,proofHash} from '../protocol/heads.js';
import {verifyResolvedHead} from '../viewer/heads.js';
import {updateIntent,updatePrice} from '../lab/lib/payment-intent.mjs';
import {publicationPeers} from '../protocol/replicas.js';
import {publicationCopies} from './peer-replica-status.js';
import {PeerCopyStatus} from './PeerCopyStatus.jsx';
import {PeerVersions} from './PeerVersions.jsx';
import {PeerOperatorTools} from './PeerOperatorTools.jsx';
import {browserPeerPolicy} from './local-preview-policy.js';
import {CommunityNodes} from './CommunityNodes.jsx';
import {PeerNetworkStatus} from './PeerNetworkStatus.jsx';
import {requirePublicationMode} from './community-mode.js';
import {PeerCheckout} from './PeerCheckout.jsx';
import {CHECKOUT_STAGES,publicationIncomplete} from './checkout-flow.js';
import {startReceiptTracker} from './receipt-tracker.js';
import {PeerHistory} from './PeerHistory.jsx';

const peerError=(code,t)=>({PUBLIC_UPLOADS_DISABLED:t('O operador ainda não ativou uploads públicos neste nó.','The operator has not enabled public uploads on this node yet.'),UPLOAD_SESSION_EXPIRED:t('A sessão expirou. Volta a autorizar com a mesma carteira em Nós e retoma o registo, sem repetir o pagamento.','Your session expired. Reauthorize with the same wallet in Nodes and resume the record without paying again.'),UPLOAD_AUTHORIZATION_REQUIRED:t('Autoriza o acesso com a carteira na página Nós. Se o nó ainda for privado, o operador tem de ativar uploads públicos.','Authorize wallet access on the Nodes page. If the node is still private, its operator must enable public uploads.'),PUBLIC_UPLOAD_PENDING_LIMIT:t('O limite de publicações pendentes foi atingido. Conclui os registos existentes ou tenta mais tarde.','The pending publication limit was reached. Complete existing records or try later.'),PUBLIC_UPLOAD_PENDING_BYTES_LIMIT:t('O espaço reservado para uploads pendentes está cheio neste nó. Escolhe outro nó ou tenta mais tarde.','This node’s pending upload allowance is full. Choose another node or try later.'),PUBLIC_UPLOAD_SIZE_LIMIT:t('O ficheiro ultrapassa o limite público deste nó, mostrado em Nós. Escolhe um nó com capacidade para este ficheiro.','This file exceeds the node’s public limit shown in Nodes. Choose a node that supports this file size.'),UPDATE_ALREADY_STAGED:t('Já existe um UPDATE reservado para esta revisão. Retoma o registo pendente; não repitas o pagamento.','An UPDATE is already reserved for this revision. Resume the pending record; do not repeat payment.'),VERSION_CONSISTENCY_ERROR:t('A versão assinada mudou ou o nó devolveu uma versão antiga. Atualiza o cartão e revê novamente.','The signed version changed or the node returned an older version. Refresh the record and review again.'),HEAD_REVIEW_EXPIRED:t('A revisão de autoria expirou. Volta ao recibo e prepara outra autorização, sem repetir o pagamento.','The authorship review expired. Return to the receipt and prepare another authorization without repeating payment.'),HEAD_ALREADY_EXISTS:t('O link estável já foi criado. Volta à lista e verifica o recibo para recuperar a prova.','The stable link already exists. Return to the list and verify the receipt to recover its proof.'),HEAD_NOT_FOUND:t('Este nó ainda não tem o índice assinado desta publicação.','This node does not have this publication’s signed index yet.'),HEAD_CONFIRMED_PAYMENT_REQUIRED:t('Confirma o recibo existente antes de autorizar a versão.','Confirm the existing receipt before authorizing the version.')})[code]||code;
function contentLink({id,name,url,nodeId,network}){
 const link=new URL(location.pathname,location.origin);link.hash='nodes';link.search=new URLSearchParams({peer:url,pin:nodeId,manifest:id,name,network}).toString();return link.href;
}
const initialLink=()=>{const args=new URLSearchParams(location.search);return {url:args.get('peer')||'ws://127.0.0.1:6091/peer',pin:args.get('pin')||'',manifest:args.get('manifest')||'',network:args.get('network')==='mainnet'?'mainnet':'testnet-10'};};
const previewError=(code,t)=>({LOCAL_PREVIEW_TESTNET_ONLY:t('Este preview só permite Testnet-10.','This preview only allows Testnet-10.'),LOCAL_PREVIEW_CONSENT_REQUIRED:t('Autoriza o acesso aos teus nós locais na configuração da ligação.','Allow access to your local nodes in the connection settings.'),LOCAL_PREVIEW_PIN_REQUIRED:t('Introduz a identidade esperada do nó antes de ligar.','Enter the expected node identity before connecting.')})[code];

export function PeerPanel({wallet,connection,page,destination='files',deployVisible,onDeploy,onLibrary,onBusyChange}){
 const language=useContext(LanguageContext),t=(pt,en)=>language==='en'?en:pt;
 const config=window.CELLCLOUD_CONFIG,privatePreview=config?.privateLocalTestnetPreview===true,communityMode=config?.communityTestnet===true,publicMode=config?.publicTestnet===true;
 const [localApproved,setLocalApproved]=useState(false),[nodePin,setNodePin]=useState(()=>initialLink().pin);
 const [notice,setNotice]=useState('');
 const [uploadWallet,setUploadWallet]=useState(null);
 const [tracking,setTracking]=useState({});
 const [replication,setReplication]=useState(null);
 const [copyReports,setCopyReports]=useState({}),[copyClock,setCopyClock]=useState(Date.now()),[versions,setVersions]=useState(null);
 const [updateTarget,setUpdateTarget]=useState(null),[headReview,setHeadReview]=useState(null);
 const [initial]=useState(()=>({...initialLink(),...(privatePreview||communityMode||publicMode?{network:'testnet-10'}:{}),...(communityMode||publicMode?{url:'',pin:'',manifest:''}:{})})),[network,setNetwork]=useState(initial.network),[url,setUrl]=useState(initial.url),[hello,setHello]=useState(null),[trusted,setTrusted]=useState(false),[authenticated,setAuthenticated]=useState(false),[token,setToken]=useState(''),[known,setKnown]=useState(()=>savedPeers(localStorage,initial.network).filter(peer=>!publicMode||publicPeerRecord({...peer,network:initial.network})));
 const [busy,setBusy]=useState(false),[message,setMessage]=useState(''),[rpcStatus,setRpcStatus]=useState(null),[rpcUrl,setRpcUrl]=useState(''),[progress,setProgress]=useState(null),[name,setName]=useState(''),[file,setFile]=useState(null),[publication,setPublication]=useState(null),[payment,setPayment]=useState(null),[stage,setStage]=useState('idle'),[sendApproved,setSendApproved]=useState(false),[receipt,setReceipt]=useState(null),[records,setRecords]=useState(()=>readJournal(localStorage,initial.network)),[openId,setOpenId]=useState(initial.manifest),[listing,setListing]=useState(null),[link,setLink]=useState(''),[pendingResume,setPendingResume]=useState(null);
 const session=useRef(null),codec=useRef(null),kaspa=useRef(null),operation=useRef(false),signed=useRef(null),journal=useRef(null),modal=useRef(null),mounted=useRef(true),trackingCheck=useRef(null),walletRef=useRef(wallet),checkoutWanted=useRef(true);
 walletRef.current=wallet;
 useEffect(()=>{if(uploadWallet&&(uploadWallet.address!==wallet?.address||wallet?.network!=='testnet-10')){setAuthenticated(false);setUploadWallet(null);}},[wallet?.address,wallet?.network,uploadWallet]);
 const {result:inspected,error:inspectionError,accepted:inspectionAccepted,setAccepted:setInspectionAccepted}=usePublicPackage(file);
 const coder=()=>{if(!codec.current||codec.current.closed)codec.current=new WorkerClient('/peer-worker.js');return codec.current;};
 const rpc=(operation,args=[])=>{if(!kaspa.current||kaspa.current.closed)kaspa.current=new BrowserKaspaClient();return kaspa.current.call(operation,{network,url:rpcUrl,args});};
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;session.current?.close();codec.current?.close();kaspa.current?.close();};},[]);
 const accountMatches=Boolean(journal.current&&journal.current.address===wallet?.address&&journal.current.network===wallet?.network);
 useEffect(()=>{if(modal.current){if(accountMatches&&CHECKOUT_STAGES.includes(stage)&&checkoutWanted.current){if(!modal.current.open)modal.current.showModal();}else if(modal.current.open)modal.current.close();}},[stage,accountMatches]);
 useEffect(()=>{onBusyChange?.(busy||Boolean(tracking.checking));},[busy,tracking.checking,onBusyChange]);
 useEffect(()=>{const timer=setInterval(()=>setCopyClock(Date.now()),10000);return()=>clearInterval(timer);},[]);
 useEffect(()=>{setVersions(null);setCopyReports({});},[wallet?.address,wallet?.network]);
 useEffect(()=>{const reload=()=>setRecords(readJournal(localStorage,network));window.addEventListener('storage',reload);return()=>window.removeEventListener('storage',reload);},[network]);
 trackingCheck.current=check;
 const activeReceipt=journal.current?.id,activeTransaction=payment?.plan?.transactionId;
 useEffect(()=>{
  if(stage!=='pending'||!accountMatches||!authenticated||!activeReceipt||!activeTransaction)return;
  const tracker=startReceiptTracker({
   canCheck:()=>!operation.current&&document.visibilityState!=='hidden',
   check:async isCurrent=>{
    operation.current=true;
    try{return await trackingCheck.current(undefined,isCurrent);}finally{operation.current=false;}
   },
   onError:error=>{
    if(error.message==='UPLOAD_SESSION_EXPIRED'){setAuthenticated(false);setNotice(t('Volta a autorizar a mesma carteira em Nós e retoma este recibo, sem repetir o pagamento.','Reauthorize the same wallet in Nodes and resume this receipt without paying again.'));}
    const needsConnection=!session.current?.socket;
    if(needsConnection){setAuthenticated(false);setHello(null);setTrusted(false);setToken('');}
    setTracking(previous=>({...previous,checking:false,error:error.message||String(error),needsConnection,fatal:['TRANSACTION_ID_CHANGED','WALLET_CHANGED'].includes(error.message)}));
   }
  });
  const wake=()=>{if(document.visibilityState!=='hidden')tracker.wake();};
  document.addEventListener('visibilitychange',wake);window.addEventListener('online',wake);window.addEventListener('focus',wake);
  return()=>{tracker.stop();document.removeEventListener('visibilitychange',wake);window.removeEventListener('online',wake);window.removeEventListener('focus',wake);};
 },[stage,accountMatches,authenticated,activeReceipt,activeTransaction]);
 async function run(action){if(operation.current)return;operation.current=true;setBusy(true);setMessage('');setNotice('');try{await action();}catch(error){if(mounted.current){if(error.message==='UPLOAD_SESSION_EXPIRED')setAuthenticated(false);if(session.current&&!session.current.socket){setAuthenticated(false);setHello(null);setTrusted(false);setToken('');}setMessage(error.code===4001?t('Pedido recusado. Nenhum envio foi iniciado.','Request declined. Nothing was submitted.'):(previewError(error.message,t)||peerError(error.message||String(error),t)));}}finally{operation.current=false;if(mounted.current)setBusy(false);}}
 function resetConnection(){setUploadWallet(null);session.current?.close();session.current=null;setHello(null);setTrusted(false);setAuthenticated(false);setToken('');setReplication(null);setPublication(null);setPayment(null);setReceipt(null);setTracking({});setListing(null);setLink('');setStage('idle');setPendingResume(null);setUpdateTarget(null);setHeadReview(null);signed.current=null;journal.current=null;}
 function selectNetwork(value){if((privatePreview||communityMode||publicMode)&&value!=='testnet-10')return;resetConnection();kaspa.current?.close();kaspa.current=null;setRpcStatus(null);setNetwork(value);setKnown(savedPeers(localStorage,value));setRecords(readJournal(localStorage,value));setProgress(null);}
 async function connect(record){
  resetConnection();
  const endpoint=record?.url||url,saved=known.find(p=>p.url===endpoint),pin=record?.nodeId||saved?.nodeId||nodePin.trim();
  const policy=browserPeerPolicy({config,origin:location.origin,url:endpoint,network:record?.network||network,pin,approved:localApproved});
  const peer=new PeerClient({url:endpoint,network:record?.network||network,pin,...policy,timeoutMs:privatePreview?20000:120000});
  try{const info=await peer.connect();session.current=peer;setHello(info);setTrusted(peer.trusted);}catch(error){peer.close();throw error;}
 }
 function trust(){session.current.trust(hello.nodeId);rememberPeer(localStorage,network,{url:session.current.url,nodeId:hello.nodeId});setKnown(savedPeers(localStorage,network));setTrusted(true);}
 async function afterUploadAuth(){setAuthenticated(true);if(pendingResume){onDeploy(recordKind(pendingResume)==='app'?'apps':'files');if(pendingResume.action==='UPDATE')await startUpdate(pendingResume,true);else await resume(pendingResume,true);setPendingResume(null);}}
 async function authenticate(){await session.current.request('auth',{token});setToken('');setUploadWallet(null);await afterUploadAuth();}
 async function authenticateWallet(){
  const peer=session.current,current=await connection.current();
  if(current.network!=='testnet-10'||!current.messageSigningSupported)throw Error(t('Liga KasWare ou Kastle na Testnet-10.','Connect KasWare or Kastle on Testnet-10.'));
  const expected={nodeId:peer.hello.nodeId,origin:location.origin,address:current.address,author_pubkey:current.publicKey,policy:peer.hello.publicUploads};
  const challenge=await peer.request('uploadChallenge',{address:current.address,author_pubkey:current.publicKey});
  const proof=await connection.signPeerUpload(challenge,expected,{approved:true});
  if(peer!==session.current||!peer.socket)throw Error('PEER_DISCONNECTED');
  await peer.request('uploadAuth',proof);setUploadWallet({address:current.address});await afterUploadAuth();
 }
 function remember(update={}){
  const item={...journal.current,...update};journal.current=item;setRecords(writeJournal(localStorage,item.network,item));return item;
 }
 async function readPeerRecord(record,action){
  const policy=browserPeerPolicy({config,origin:location.origin,url:record.url,network:record.network,pin:record.nodeId,approved:localApproved});
  const client=new PeerClient({url:record.url,network:record.network,pin:record.nodeId,...policy,timeoutMs:30000});
  try{const info=await client.connect();return await action(client,info);}finally{client.close();}
 }
 async function checkCopies(record){
  const report=await readPeerRecord(record,async(client,info)=>{
   const publication=await client.request('manifest',{manifestId:record.id}),metadata=validateManifest(publication.manifest,record.id);
   if(publication.transactionId!==record.transactionId||publication.state!=='CONFIRMED')throw Error('TRANSACTION_ID_CHANGED');
   return publicationCopies(await client.request('publicationStatus',{manifestId:record.id}),record,metadata,publicationPeers({url:record.url,nodeId:record.nodeId},info));
  });
  setCopyClock(Date.now());setCopyReports(prior=>({...prior,[record.nodeId+record.id]:report}));return report;
 }
 async function openVersions(record){
  if(record.address!==wallet?.address||record.network!==wallet?.network)throw Error('WALLET_CHANGED');
  const resolved=await readPeerRecord(record,client=>client.request('resolve',{rootManifestId:record.application.rootManifestId})),head=verifyResolvedHead(resolved,record.application,{minimum:record.application});
  if(head.author_pubkey!==wallet.publicKey)throw Error('ORIGINAL_AUTHOR_REQUIRED');
  modal.current?.close();setVersions({record,resolved,head});
 }
 async function prepareRollback(target){
  requirePublicationMode(config);
  const value=versions,account=await connection.current.current();
  if(account.address!==value.record.address||account.network!==value.record.network||account.publicKey!==value.head.author_pubkey)throw Error('WALLET_CHANGED');
  if(!authenticated||session.current?.hello?.nodeId!==value.record.nodeId||session.current.url!==value.record.url)throw Error(t('Liga e autoriza o nó em Nós antes de restaurar. Depois volta a abrir este histórico.','Connect and authorise the node in Nodes before restoring. Then reopen this history.'));
  const resolved=await session.current.request('resolve',{rootManifestId:value.head.rootManifestId}),head=verifyResolvedHead(resolved,value.record.application,{minimum:value.record.application});
  if(head.proof!==value.head.proof)throw Error('VERSION_CONSISTENCY_ERROR');
  if(!resolved.records.some(r=>r.body.manifestId===target.manifestId&&r.body.transactionId===target.transactionId&&r.body.merkleRoot===target.merkleRoot))throw Error('ROLLBACK_TARGET_NOT_IN_HISTORY');
  const challenge=await session.current.request('headChallenge',{manifestId:target.manifestId,rootManifestId:head.rootManifestId,operation:'ROLLBACK'});
  const expected=expectedHead(challenge,{id:target.manifestId,merkleRoot:target.merkleRoot,author:account.publicKey,name:head.name,transactionId:target.transactionId,prior:head,operation:'ROLLBACK'});
  setVersions({...value,review:{challenge,expected,targetRevision:target.revision},done:false});
 }
 async function signRollback(){
  requirePublicationMode(config);
  const value=versions,review=value.review;
  const record=await connection.current.signPeerHead(review.challenge,review.expected,{approved:true}),resolved=await session.current.request('headAuthorize',{record}),head=verifyResolvedHead(resolved,value.record.application,{minimum:{rootManifestId:value.head.rootManifestId,author:value.head.author_pubkey,revision:value.head.revision,proof:value.head.proof}});
  if(head.proof!==proofHash(record))throw Error('VERSION_CONSISTENCY_ERROR');
  const restored=await session.current.request('resume',{manifestId:head.manifestId}),metadata=validateManifest(restored.manifest,head.manifestId);
  const item={...value.record,id:head.manifestId,transactionId:head.transactionId,state:restored.state,fileName:metadata.entries[0]?.name,sizeBytes:metadata.sizeBytes,update:restored.update||undefined,peers:publicationPeers({url:session.current.url,nodeId:value.record.nodeId},session.current.hello),application:{rootManifestId:head.rootManifestId,author:head.author_pubkey,revision:head.revision,proof:head.proof}};
  verifyRecoveredReceipt(restored,item,wallet);setRecords(writeJournal(localStorage,item.network,item));
  setVersions({...value,record:item,resolved,head,review:null,done:true});
 }
 async function prepare(){
  requirePublicationMode(config);
  if(!file||!name.trim()||!authenticated||!session.current?.trusted)throw Error(t('Escolhe o ficheiro e liga um nó autorizado.','Choose a file and connect an authorised node.'));
  const packageResult=inspected;
  if(!packageCanPublish(packageResult,destination,inspectionAccepted))throw Error(t('Conclui a inspeção e revê o destino antes de publicar.','Complete inspection and review the destination before publishing.'));
  const account=await connection.current?.current();if(account?.network!=='testnet-10'||!account.publicKey)throw Error(t('Liga a carteira em Testnet-10 no botão do topo.','Connect your Testnet-10 wallet using the top button.'));
  checkoutWanted.current=true;setTracking({});setPayment(null);setReceipt(null);setSendApproved(false);signed.current=null;setStage('analyse');
  const result=await coder().call('analyse',{files:[file],author:account.publicKey},setProgress);setPublication(result);
  const context=updateTarget?updateIntent({...updateTarget,operation:'UPDATE',previousManifestId:updateTarget.manifestId,revision:updateTarget.revision+1}):null;
  if(updateTarget){const fresh=await session.current.request('resolve',{rootManifestId:updateTarget.rootManifestId}),current=verifyResolvedHead(fresh,{rootManifestId:updateTarget.rootManifestId,author:account.publicKey});if(current.proof!==updateTarget.proof)throw Error('VERSION_CONSISTENCY_ERROR');}
  const record={id:result.id,name:updateTarget?.name||name.trim(),address:account.address,author:account.publicKey,fileName:file.name,sizeBytes:file.size,kind:packageResult.kind==='app'?'app':'files',url:session.current.url,nodeId:hello.nodeId,peers:publicationPeers({url:session.current.url,nodeId:hello.nodeId},hello),network,state:'STAGED',submitted:false,createdAt:Date.now(),...(context?{update:context}:{})};
  const existing=readJournal(localStorage,network).find(item=>item.id===record.id&&item.nodeId===record.nodeId);
  if(existing&&(existing.transactionId||existing.submitted||existing.state==='CONFIRMED')){await resume({...existing,kind:record.kind});return;}
  journal.current=record;remember();
  setStage('transfer');await transferFile({peer:session.current,worker:coder(),file,publication:result,name:record.name,address:account.address,update:context,progress:setProgress});
  // Prepare only after durable cell acknowledgements, so a large transfer cannot
  // exhaust the wallet review's two-minute validity window.
  const current=await connection.current.current();if(current.address!==account.address||current.network!==network)throw Error('WALLET_CHANGED');
  await reviewPublication(result,account.address);setProgress(null);
 }
 async function reviewPublication(result=publication,address=journal.current?.address){
  requirePublicationMode(config);
  const current=await connection.current.current();if(current.address!==address||current.network!==network)throw Error('WALLET_CHANGED');
  const review=await rpc('prepare',[{address,manifestId:result.id,sizeBytes:result.sizeBytes,update:journal.current?.update}]);verifyPaymentReview(review.plan,review.expected);
  await session.current.request('review',{id:result.id,...review});setPayment(review);setStage('review');
 }
 async function sign(){
  requirePublicationMode(config);
  verifyPaymentReview(payment.plan,payment.expected);
  const result=signed.current?{signedJson:signed.current}:await connection.current.signReview(payment.plan,payment.expected,{approved:true});signed.current=result.signedJson;
  await rpc('validate',[payment.plan,payment.expected,result.signedJson]);
  const authorization=await session.current.request('authorize',{id:publication.id,...payment,signedJson:result.signedJson});
  if(authorization.id!==publication.id||authorization.transactionId!==payment.plan.transactionId)throw Error('TRANSACTION_ID_CHANGED');
  remember({state:'SIGNED',transactionId:authorization.transactionId});setReceipt(authorization);setSendApproved(false);setStage('signed');
 }
 async function send(){
  requirePublicationMode(config);
  if(!sendApproved||!signed.current)throw Error('EXPLICIT_TESTNET_SEND_REQUIRED');
  const account=await connection.current.current();if(account.address!==journal.current.address||account.network!==network)throw Error('WALLET_CHANGED');
  // Persist the send intent BEFORE calling wRPC. A timeout/reload must only
  // resume tracking, never automatically submit a second transaction.
  await rpc('validate',[payment.plan,payment.expected,signed.current]);
  await session.current.request('beginSend',{manifestId:publication.id});
  remember({state:'SUBMITTED',submitted:true,submittedAt:Date.now()});setStage('pending');
  await rpc('submit',[signed.current,{approved:true}]);await check();
 }
 async function check(plan=payment?.plan,isCurrent=()=>true){
  const record=journal.current,peer=session.current,id=record?.id;if(!id)throw Error('RECEIPT_REQUIRED');
  const current=()=>isCurrent()&&mounted.current&&journal.current===record&&session.current===peer&&walletRef.current?.address===record.address&&walletRef.current?.network===record.network;
  setTracking(previous=>({...previous,checking:true}));
  try{
   const result=await peer.request('confirm',{manifestId:id});
   if(!current())return;
   if(result.id!==id||result.transactionId!==plan?.transactionId)throw Error('TRANSACTION_ID_CHANGED');
   setReceipt(result);remember({state:result.state,transactionId:result.transactionId});
   setTracking({checking:false,lastCheckedAt:Date.now()});
   if(result.state==='CONFIRMED'){
    setLink(contentLink(journal.current));setOpenId(id);setHeadReview(null);setStage(journal.current.application?'done':'paid');
   }else setStage('pending');
   return result.state;
  }catch(error){if(current())setTracking(previous=>({...previous,checking:false,error:error.message||String(error),needsConnection:!peer.socket}));throw error;}
  finally{if(mounted.current&&!current())setTracking(previous=>previous.checking?{...previous,checking:false}:previous);}
 }
 async function resume(record,justAuthenticated=false){
  if(record.address!==wallet?.address||record.network!==wallet?.network)throw Error('WALLET_CHANGED');
  if(!(authenticated||justAuthenticated)||session.current?.hello?.nodeId!==record.nodeId||session.current.network!==record.network)throw Error(t('Liga primeiro o nó deste registo e autoriza o acesso.','Connect this record’s node and authorise access first.'));
  checkoutWanted.current=true;setTracking({});setStage('resuming');
  const restored=await session.current.request('resume',{manifestId:record.id}),{metadata,expected,application}=verifyRecoveredReceipt(restored,record,wallet);
  journal.current=record;
  setHeadReview(null);setUpdateTarget(restored.update?verifyHeadChain(restored.updateChain):null);
  setName(restored.name);setPublication({id:record.id,manifest:restored.manifest,...metadata});setReceipt(restored);setPayment(restored.plan?{plan:restored.plan,expected}:null);signed.current=restored.signedJson;
  if(restored.recoveryReadOnly)setNotice(t('Este nó foi restaurado de um backup. Só verifica pagamentos existentes; não inicia novos envios.','This node was restored from a backup. It only checks existing payments; it cannot initiate new sends.'));
  remember({author:wallet.publicKey,fileName:metadata.entries[0]?.name,sizeBytes:metadata.sizeBytes,peers:publicationPeers({url:session.current.url,nodeId:hello.nodeId},hello),...(application?{application}:{}),state:restored.submissionIntentAt&&restored.state!=='CONFIRMED'?'SUBMITTED':restored.state,...(restored.transactionId?{transactionId:restored.transactionId}:{}),submitted:Boolean(restored.submissionIntentAt)});
  if(restored.state==='STAGED'){setStage('idle');setFile(null);setNotice(t('Seleciona o mesmo ficheiro para retomar o upload guardado. Não houve pagamento.','Select the same file to resume the saved upload. No payment was made.'));}
  else if(restored.state==='SIGNED'&&!restored.submissionIntentAt&&!restored.recoveryReadOnly){setSendApproved(false);setStage('signed');}
  else {setStage('pending');await check(restored.plan);}
 }
 async function openRecord(record){
  if(record.address!==wallet?.address||record.network!==wallet?.network)throw Error('WALLET_CHANGED');
  onDeploy(recordKind(record)==='app'?'apps':'files');
  if(record.network!==network)selectNetwork(record.network);
  if(authenticated&&session.current?.trusted&&session.current.hello.nodeId===record.nodeId&&session.current.url===record.url)await resume(record);
  else{setUrl(record.url);await connect(record);setPendingResume(record);window.dispatchEvent(new CustomEvent('cellcloud:go',{detail:{page:'nodes'}}));setNotice(t('Autoriza o nó abaixo para retomar este registo. O ficheiro e o pagamento existentes serão reutilizados.','Authorise the node below to resume this record. The existing file and payment will be reused.'));}
 }
 function startNew(kind='files'){if(busy||tracking.checking)return;setUpdateTarget(null);setHeadReview(null);setFile(null);setName('');setPublication(null);setPayment(null);setReceipt(null);setTracking({});setStage('idle');setProgress(null);setMessage('');setNotice('');setPendingResume(null);signed.current=null;journal.current=null;onDeploy(kind);}
 async function prepareOwnership(){
  requirePublicationMode(config);
  const account=await connection.current.current();if(account.address!==journal.current.address||account.network!==network)throw Error('WALLET_CHANGED');
  const challenge=await session.current.request('headChallenge',{manifestId:publication.id,...(journal.current.update?{rootManifestId:journal.current.update.rootManifestId}:{})});
  const expected=expectedHead(challenge,{id:publication.id,merkleRoot:summary.merkleRoot,author:account.publicKey,name:journal.current.name,transactionId:payment.plan.transactionId,prior:updateTarget});
  setHeadReview({challenge,expected});setStage('ownership');
 }
 async function authorizeHead(){
  requirePublicationMode(config);
  const record=await connection.current.signPeerHead(headReview.challenge,headReview.expected,{approved:true}),result=await session.current.request('headAuthorize',{record});
  const head=verifyResolvedHead(result,{rootManifestId:record.body.rootManifestId,author:wallet.publicKey});
  if(head.manifestId!==publication.id||head.proof!==proofHash(record))throw Error('VERSION_CONSISTENCY_ERROR');
  remember({application:{rootManifestId:head.rootManifestId,author:head.author_pubkey,revision:head.revision,proof:head.proof}});setStage('done');setHeadReview(null);
 }
 async function startUpdate(record,justAuthenticated=false){
  if(!(authenticated||justAuthenticated)||session.current?.hello?.nodeId!==record.nodeId){await openRecord({...record,action:'UPDATE'});setNotice(t('Autoriza este nó para escolher o ficheiro da atualização.','Authorise this node to choose the update file.'));return;}
  const result=await session.current.request('resolve',{rootManifestId:record.application.rootManifestId}),head=verifyResolvedHead(result,record.application,{minimum:record.application});
  if(head.author_pubkey!==wallet.publicKey)throw Error('ORIGINAL_AUTHOR_REQUIRED');
  startNew(recordKind(record)==='app'?'apps':'files');setName(head.name);setUpdateTarget(head);
 }
 async function inspect(){const result=await session.current.request('manifest',{manifestId:openId.trim()});validateManifest(result.manifest,openId.trim());setListing(result);}
 async function download(entry,index){
  let target;
  // Open the native save picker directly from the click before any network wait.
  if(entry.length>64*1024**2){if(!window.showSaveFilePicker)throw Error(t('Para descarregar mais de 64 MiB neste percurso usa um navegador com gravação direta em disco (Chrome/Edge).','For downloads over 64 MiB on this path use a browser with direct disk saving (Chrome/Edge).'));target=await window.showSaveFilePicker({suggestedName:entry.name.split('/').at(-1)});}
  const stream=target?await target.createWritable():null,parts=[];
  try{
   await retrieveFile({peers:[session.current],worker:coder(),id:listing.id,fileIndex:index,write:bytes=>stream?stream.write(bytes):parts.push(bytes),progress:setProgress});
   if(stream)await stream.close();else{const objectUrl=URL.createObjectURL(new Blob(parts,{type:'application/octet-stream'})),anchor=document.createElement('a');anchor.href=objectUrl;anchor.download=entry.name.split('/').at(-1);anchor.click();setTimeout(()=>URL.revokeObjectURL(objectUrl),30000);}
   setNotice(t('Ficheiro reconstruído e SHA-256 verificado.','File reconstructed and SHA-256 verified.'));
  }catch(error){await stream?.abort().catch(()=>{});throw error;}finally{setProgress(null);}
 }
 const disabled=busy||network!=='testnet-10',summary=publication&&validateManifest(publication.manifest,publication.id);
 let websiteLink='',listingLink='',viewerError='';
 function viewerFor(item){return viewerLink({base:config?.viewerBase,privateLocalTestnetPreview:privatePreview,appOrigin:location.origin,network,id:item.id,application:item.application,name:item.name,peers:publicationPeers({url:session.current.url,nodeId:hello.nodeId},hello,{secureContext:location.protocol==='https:'&&!privatePreview}),language});}
 try{if(receipt?.state==='CONFIRMED'&&publication)websiteLink=viewerFor({id:publication.id,name,application:journal.current?.application});if(listing)listingLink=viewerFor(listing);}catch(error){viewerError=error.message;}
 const nodeSettings=<section className="surface peer-panel" aria-labelledby="peer-heading">
  <div className="page-heading"><div><span className="status-badge">P2P · WebSocket</span><h2 id="peer-heading">{t('Ligação direta ao nó','Direct node connection')}</h2><p>{t('Este percurso envia células pelo browser, sem usar a API do laboratório. Os pagamentos continuam apenas em Testnet-10.','This path sends cells from your browser, without the lab API. Payments remain Testnet-10 only.')}</p></div></div>
  {privatePreview&&<div className="access-note"><div><strong>{t('Preview privado · este computador · Testnet-10','Private preview · this computer · Testnet-10')}</strong><p>{t('Mantém os nós locais ligados. O Chrome pode pedir autorização para aceder ao loopback. Esta ligação não disponibiliza o nó noutros dispositivos.','Keep the local nodes running. Chrome may request loopback access. This connection does not make the node available on other devices.')}</p><label className="wallet-confirm"><input type="checkbox" checked={localApproved} disabled={busy} onChange={event=>{resetConnection();setLocalApproved(event.target.checked);}}/>{t('Autorizo esta sessão a ligar aos meus nós locais.','I allow this session to connect to my local nodes.')}</label><label>{t('Identidade esperada do nó','Expected node identity')}<input value={nodePin} autoComplete="off" spellCheck={false} disabled={busy||Boolean(hello)} onChange={event=>setNodePin(event.target.value)} placeholder="64 hexadecimal characters"/></label></div></div>}
  <div className="peer-fields"><label>{t('Rede','Network')}<select value={network} disabled={busy} onChange={event=>selectNetwork(event.target.value)}><option value="testnet-10">Testnet-10</option><option hidden={publicMode} value="mainnet" disabled={privatePreview}>Mainnet · {t('só leitura','read only')}</option></select></label><label>{t('Endereço WebSocket do nó','Node WebSocket address')}<input type="url" value={url} placeholder="wss://node.example/peer" disabled={busy||Boolean(hello)} onChange={event=>setUrl(event.target.value)}/></label></div>
  {known.length>0&&!hello&&<label>{t('Nós aprovados neste browser','Nodes approved in this browser')}<select value="" disabled={busy} onChange={event=>setUrl(event.target.value)}><option value="">{t('Escolher nó guardado…','Choose saved node…')}</option>{known.map(peer=><option key={peer.url} value={peer.url}>{peer.url}</option>)}</select></label>}
  <div className="peer-actions"><button type="button" disabled={busy} onClick={()=>hello?resetConnection():run(connect)}>{hello?t('Desligar nó','Disconnect node'):t('Ligar nó','Connect node')}</button><button type="button" disabled={busy} onClick={()=>run(async()=>setRpcStatus(await rpc('status')))}>{t('Verificar RPC Kaspa direto','Check direct Kaspa RPC')}</button></div>
  {trusted&&<button type="button" disabled={busy} onClick={()=>run(async()=>setReplication(await session.current.request('replicaStatus')))}>{t('Verificar sincronização dos peers','Check peer synchronization')}</button>}
  {replication&&<div role="status"><h3>{t('Sincronização P2P','P2P synchronization')}</h3>{!replication.enabled?<p>{t('Este nó ainda não tem vizinhos de replicação configurados.','This node has no replication neighbours configured yet.')}</p>:replication.peers.map(peer=><div key={peer.nodeId}><p>{peer.url} · {peer.online===true?(peer.pending?t('Ligado · sincronização pendente','Connected · synchronization pending'):t('Versões alinhadas na última verificação','Versions aligned at last check')):t('A aguardar ligação','Waiting for connection')}</p><details><summary>{t('Detalhes da sincronização','Synchronization details')}</summary><pre>{JSON.stringify({nodeId:peer.nodeId,checkedAt:peer.checkedAt,cells:peer.cells,publications:peer.publications,heads:peer.heads,remoteBehind:peer.remoteBehind,outgoingMissing:peer.outgoingMissing,errors:peer.errors},null,2)}</pre></details></div>)}{replication.conflicts?.length>0&&<p className="operation-error">{t('Foi detetado um conflito entre versões assinadas. A resolução do endereço afetado está bloqueada.','A conflict between signed versions was detected. Resolution of the affected address is blocked.')}</p>}</div>}
  <details><summary>{t('Diagnóstico do browser','Browser diagnostic')}</summary><p>{t('Verifica o worker com bytes de diagnóstico, sem ficheiros pessoais, carteira, uploads ou pagamentos.','Checks the worker with diagnostic bytes, without personal files, a wallet, uploads or payments.')}</p><button type="button" disabled={busy} onClick={()=>run(async()=>{await checkBrowserCodec(coder());setNotice(t('Motor do browser verificado: fatiamento, hashes e reconstrução por paridade passaram.','Browser engine verified: slicing, hashing and parity reconstruction passed.'));})}>{t('Verificar motor do browser','Check browser engine')}</button></details>
  <details><summary>{t('RPC personalizado (opcional)','Custom RPC (optional)')}</summary><label>{t('URL wRPC seguro','Secure wRPC URL')}<input type="url" value={rpcUrl} placeholder="wss://…" disabled={busy} onChange={event=>{setRpcUrl(event.target.value);setRpcStatus(null);}}/></label><p>{t('Em branco, usa a descoberta oficial e um endpoint público de reserva em Testnet-10. A rede e a sincronização são verificadas antes de aceitar a ligação.','When empty, uses official discovery and a public fallback endpoint on Testnet-10. Network and sync are checked before accepting the connection.')}</p></details>
  {location.protocol==='https:'&&!privatePreview&&<p>{t('Este site HTTPS exige um nó acessível por WSS com certificado válido. Um nó apenas em localhost não fica público por estar listado aqui.','This HTTPS site requires a node reachable over WSS with a valid certificate. Listing a localhost node here does not make it publicly reachable.')}</p>}
  {network==='mainnet'&&<p role="note">{t('Mainnet preparada para leitura e identificação da rede. Pagamentos e uploads permanecem desativados.','Mainnet is prepared for reads and network identification. Payments and uploads remain disabled.')}</p>}
  {rpcStatus&&<p role="status">{rpcStatus.networkId} · RPC {rpcStatus.isSynced?'✓':'—'} · {rpcStatus.url}</p>}
  {hello&&<p>{t('Armazenamento usado no nó','Node storage used')}: {(hello.usedBytes/1024**2).toFixed(1)} / {(hello.quotaBytes/1024**2).toFixed(0)} MiB · {t('A codificação pode ocupar até 3× o tamanho do ficheiro.','Encoding can use up to 3× the file size.')}</p>}
  {hello&&<div className="peer-identity"><strong>{t('Identidade do nó','Node identity')}</strong><code>{hello.nodeId}</code><p>{t('Confere esta identidade com o operador antes da primeira aprovação. Uma identidade já guardada tem de corresponder nas próximas ligações.','Check this identity with the operator before the first approval. A saved identity must match on later connections.')}</p>{!trusted?<button type="button" disabled={busy} onClick={trust}>{t('Aprovar esta identidade','Approve this identity')}</button>:<span className="status-badge">{t('Identidade verificada','Identity verified')}</span>}</div>}
  {trusted&&!authenticated&&network==='testnet-10'&&<UploadAccess policy={hello?.publicUploads} wallet={wallet} busy={busy} onAuthorize={()=>run(authenticateWallet)} token={token} setToken={setToken} onPrivate={()=>run(authenticate)}/>}
  {authenticated&&<p role="status">{t('Nó autorizado. Podes publicar em Deploy ou retomar os registos na Biblioteca.','Node authorised. Publish in Deploy or resume records in Library.')}</p>}
 </section>;
 const nodeTools=<section className="surface peer-panel">
  <div className="peer-actions"><button type="button" disabled={busy} onClick={onDeploy}>{t('Ir para Deploy','Go to Deploy')}</button><button type="button" disabled={busy} onClick={onLibrary}>{t('Ver Biblioteca','View Library')}</button></div>
  {trusted&&<div className="peer-retrieve"><h3>{t('Reconstruir do nó','Reconstruct from node')}</h3><label>Manifest hash<input value={openId} disabled={busy} onChange={event=>setOpenId(event.target.value)}/></label><button type="button" disabled={busy||!isDigest(openId.trim())} onClick={()=>run(inspect)}>{t('Abrir explorador','Open explorer')}</button>{listing&&<div><h4>{listing.name}</h4>{listingLink&&<p><a className="app-link" href={listingLink} target="_blank" rel="noopener noreferrer">{t('Abrir conteúdo no visualizador P2P →','Open content in P2P viewer →')}</a></p>}{viewerError&&<p role="note">{t('Para abrir sites, configura a origem separada do visualizador. O download continua disponível.','Configure the separate viewer origin to open websites. Downloads remain available.')} ({viewerError})</p>}{listing.manifest.files.map((entry,index)=><div className="peer-file" key={entry.name}><span>{entry.name} · {entry.length.toLocaleString(language)} bytes</span><button type="button" disabled={busy} onClick={()=>run(()=>download(entry,index))}>{t('Descarregar','Download')}</button></div>)}</div>}</div>}
  {listing&&hello&&<PeerCopyStatus report={copyReports[hello.nodeId+listing.id]} now={copyClock} busy={busy} onCheck={()=>run(()=>checkCopies({id:listing.id,nodeId:hello.nodeId,url:session.current.url,network,transactionId:listing.transactionId}))}/>}
 </section>;
 const scopedRecords=walletRecords(wallet?.network&&wallet.network!==network?readJournal(localStorage,wallet.network):records,wallet).filter(record=>!publicMode||publicPeerRecord(record));
 const latest=latestRecords(scopedRecords),appRecords=latest.filter(record=>recordKind(record)==='app'),fileRecords=latest.filter(record=>recordKind(record)!=='app');
 useEffect(()=>{window.dispatchEvent(new CustomEvent('cellcloud:peer-count',{detail:{apps:appRecords.length,files:fileRecords.length,stable:latest.filter(record=>Boolean(record.application)).length}}));},[appRecords.length,fileRecords.length,wallet?.address,wallet?.network]);
 const selectedPlan=file?recommendedTier(file.size):null;
 const feedback=<>{message&&<p role="alert" className="operation-error">{message}</p>}{notice&&<p role="status">{notice}</p>}{busy&&!progress&&<p role="status">{t('A concluir este passo…','Completing this step…')}</p>}</>;
 const deploy=<div className="peer-deploy">
  <div className="deploy-storage-status" role="status"><div><strong>{authenticated?t('Armazenamento pronto','Storage ready'):t('Configura o armazenamento antes de publicar','Set up storage before publishing')}</strong><p>{authenticated?t('Nó ligado e upload autorizado nesta sessão.','Node connected and uploads authorized in this session.'):t('Na página Nós, liga e autoriza o nó. Depois volta aqui para escolher o ficheiro.','On the Nodes page, connect and authorize the node. Then return here to choose your file.')}</p></div><button type="button" disabled={busy} onClick={()=>window.dispatchEvent(new CustomEvent('cellcloud:go',{detail:{page:'nodes'}}))}>{authenticated?t('Gerir ligação em Nós','Manage connection in Nodes'):t('Configurar em Nós','Set up in Nodes')} →</button></div>
  <section className="surface peer-panel"><span className="status-badge">Testnet-10 · P2P</span><h2>{t('Do ficheiro ao teu link.','From your file to your link.')}</h2><p>{t('O browser prepara as células e envia-as diretamente ao nó. Revês, assinas e confirmas o pagamento aqui; depois abres o conteúdo.','Your browser prepares cells and sends them directly to the node. Review, sign and confirm payment here, then open the content.')}</p>
  <div className="access-note"><p>{t('Público: todo o ficheiro ou ZIP pode ser descarregado. A inspeção bloqueia padrões conhecidos, mas não garante ausência de segredos nem os remove automaticamente.','Public: the entire file or ZIP can be downloaded. Inspection blocks known patterns but does not guarantee absence of secrets or automatically remove them.')}</p></div>
  {updateTarget&&<div className="surface"><h3>UPDATE · {updateTarget.name}</h3><p>{t('O link mantém-se. A nova versão só fica ativa depois do pagamento confirmado e da autorização do autor.','The link stays the same. The new version becomes active only after confirmed payment and author authorization.')}</p><button type="button" disabled={busy} onClick={()=>startNew(destination)}>{t('Sair do UPDATE','Leave UPDATE')}</button></div>}
  <div className="peer-upload"><label>{t('Nome da publicação','Publication name')}<input value={name} maxLength={80} disabled={disabled||Boolean(updateTarget)} onChange={event=>setName(event.target.value)}/></label><label>{t('Ficheiro ou ZIP','File or ZIP')}<input type="file" disabled={disabled} onChange={event=>{const selected=event.target.files?.[0]||null;event.target.value='';setFile(selected);setPublication(null);setPayment(null);setReceipt(null);setStage('idle');setProgress(null);setMessage('');setNotice('');signed.current=null;if(!name)setName(selected?.name||'');}}/></label>
  {file&&<><p>{file.name}</p><PackageInspection inspection={inspected} error={inspectionError} destination={destination} accepted={inspectionAccepted} onAccept={setInspectionAccepted} onApps={()=>onDeploy('apps')}/></>}
  {!updateTarget&&<div className="peer-plan-grid">{['MICRO','STANDARD','HEAVY'].map(tier=><article key={tier} className={selectedPlan===tier?'peer-plan selected':'peer-plan'}><strong>{tier}</strong><span>≤ {TIER_LIMITS[tier]/1048576} MiB</span><b>{deploymentPrice(tier)} tKAS</b></article>)}</div>}
  {file&&<p role="status">{selectedPlan?`${updateTarget?'UPDATE':selectedPlan} · ${(file.size/1048576).toFixed(2)} MiB · ${updateTarget?updatePrice(file.size):deploymentPrice(selectedPlan,file.size)} tKAS`:t('O ficheiro ultrapassa o máximo de 5 GiB.','The file exceeds the 5 GiB maximum.')}</p>}
  {updateTarget&&<p>{t('UPDATE: 10 tKAS até 100 MiB; 50 até 500 MiB; 100 até 1 GiB; 150 até 2 GiB; +50 por GiB adicional até 5 GiB. Taxa de rede à parte.','UPDATE: 10 tKAS up to 100 MiB; 50 up to 500 MiB; 100 up to 1 GiB; 150 up to 2 GiB; +50 per additional GiB up to 5 GiB. Network fee is separate.')}</p>}
  {!updateTarget&&<p className="muted">{t('O plano é automático pelo tamanho do ficheiro enviado. Acima de 500 MiB: 500 tKAS até 1 GiB; 800 até 2 GiB; +200 por GiB adicional até 5 GiB. Taxa de rede à parte. Divisão: 95% pool / 5% tesouraria.','The tier is automatic from the uploaded file size. Above 500 MiB: 500 tKAS up to 1 GiB; 800 up to 2 GiB; +200 per additional GiB up to 5 GiB. Network fee is separate. Split: 95% pool / 5% treasury.')}</p>}
  {!wallet&&<button type="button" onClick={()=>window.dispatchEvent(new Event('cellcloud:open-wallet'))}>{t('Ligar carteira','Connect wallet')}</button>}
  <button type="button" disabled={disabled||!authenticated||!file||!selectedPlan||!name.trim()||!packageCanPublish(inspected,destination,inspectionAccepted)||wallet?.network!=='testnet-10'||!wallet?.signingSupported} onClick={()=>run(prepare)}>{updateTarget?t('Preparar UPDATE e rever pagamento','Prepare UPDATE and review payment'):destination==='apps'?t('Preparar app e rever pagamento','Prepare app and review payment'):t('Preparar deploy e rever pagamento','Prepare deploy and review payment')}</button>
  {progress&&<div role="status"><progress value={progress.done} max={Math.max(1,progress.total)}/><span>{Math.floor(100*progress.done/Math.max(1,progress.total))}% · {progress.phase}</span></div>}
  {accountMatches&&CHECKOUT_STAGES.includes(stage)&&<button type="button" disabled={busy} onClick={()=>{checkoutWanted.current=true;modal.current.showModal();}}>{t('Continuar este deploy','Continue this deploy')}</button>}
  </div><details><summary>{t('Sites, versões e limites','Websites, versions and limits')}</summary><p>{t('ZIP com index.html na raiz abre como site; outros ficheiros abrem no explorador. Visualização: até 1.000 entradas, 500 MiB descomprimidos e 64 MiB por recurso. O backend não é executado. Depois do pagamento, autoriza o link estável para gerir UPDATEs na lista. Os endereços antigos e Cofres mantêm o percurso anterior.','A ZIP with a root index.html opens as a website; other files open in the explorer. Viewing: up to 1,000 entries, 500 MiB expanded and 64 MiB per resource. Backends are not executed. After payment, authorize the stable link to manage UPDATEs from the list. Legacy addresses and Vaults keep their existing path.')}</p></details>{feedback}
  {(destination==='apps'?appRecords:fileRecords).some(publicationIncomplete)&&<button type="button" disabled={busy} onClick={()=>onLibrary(destination)}>{destination==='apps'?t('Retomar pendentes em Apps','Resume pending items in Apps'):t('Retomar pendentes na Biblioteca','Resume pending items in Library')}</button>}
  </section></div>;
 const checkout=<div className="operations"><PeerCheckout dialogRef={modal} stage={stage} busy={busy} name={name} publication={publication} summary={summary} payment={payment} receipt={receipt} record={journal.current} headReview={headReview} wallet={wallet} sendApproved={sendApproved} tracking={tracking} websiteLink={websiteLink} link={link} viewerError={viewerError} copyReport={journal.current&&copyReports[journal.current.nodeId+journal.current.id]} now={copyClock} message={message}
  onClose={()=>{checkoutWanted.current=false;modal.current.close();}} onLater={()=>{checkoutWanted.current=false;modal.current.close();onLibrary(recordKind(journal.current||{})==='app'?'apps':'files');}}
  onSignaturePage={()=>{setMessage('');setStage('signature');}} onReview={()=>{setMessage('');setStage('review');}} onSign={()=>run(sign)} onRefresh={()=>run(()=>reviewPublication())} onSendApproved={setSendApproved} onSend={()=>run(send)} onCheck={()=>run(check)} onReconnect={()=>run(()=>openRecord(journal.current))}
  onPrepareOwnership={()=>run(prepareOwnership)} onAuthorize={()=>run(authorizeHead)} onBackToPayment={()=>{setMessage('');setHeadReview(null);setStage('paid');}}
  onCopy={value=>run(()=>navigator.clipboard.writeText(typeof value==='string'?value:JSON.stringify({name,manifestId:publication.id,merkleRoot:summary.merkleRoot,transactionId:receipt?.transactionId,treasury:payment.plan.treasuryAddress,pool:payment.plan.poolAddress},null,2)))} onCopies={()=>run(()=>checkCopies(journal.current))}/></div>;
 const libraryProps={wallet,busy:busy||Boolean(tracking.checking),copyReports,now:copyClock,onResume:record=>run(()=>openRecord(record)),onUpdate:record=>run(()=>startUpdate(record)),onVersions:record=>run(()=>openVersions(record)),onCopies:record=>run(()=>checkCopies(record))};
 return <>{createPortal(<div className="operations">{!publicMode&&nodeSettings}{feedback}<PeerNetworkStatus hello={hello} url={session.current?.url||url} config={config} approved={localApproved} busy={busy} onSelect={profile=>{selectNetwork('testnet-10');setUrl(profile.url);setNodePin(profile.nodeId);}}/><CommunityNodes busy={busy} onSelect={profile=>{selectNetwork('testnet-10');setUrl(profile.url);setNodePin(profile.nodeId);void run(()=>connect({url:profile.url,nodeId:profile.nodeId,network:'testnet-10'}));}}/>{publicMode&&hello&&nodeSettings}<details className="surface node-advanced"><summary>{t('Operar um nó · ferramentas avançadas','Operate a node · advanced tools')}</summary><PeerOperatorTools hello={hello} url={session.current?.url||url} busy={busy}/>{!publicMode&&nodeTools}</details>{publicMode&&!hello&&<details className="surface"><summary>{t('Ligar um endereço conhecido','Connect a known address')}</summary>{nodeSettings}</details>}</div>,document.getElementById('operations-peer-nodes'))}{createPortal(page==='receipts'?<div className="operations"><PeerHistory records={scopedRecords} wallet={wallet} busy={busy||Boolean(tracking.checking)} onResume={record=>run(()=>openRecord(record))}/></div>:null,document.getElementById('operations-peer-history'))}{createPortal(deployVisible?<div className="operations">{deploy}</div>:null,document.getElementById('operations-peer-deploy'))}{createPortal(<div className="operations"><PeerLibrary {...libraryProps} records={fileRecords} onNew={()=>startNew('files')}/></div>,document.getElementById('operations-peer-library'))}{createPortal(<div className="operations"><PeerLibrary {...libraryProps} kind="app" records={appRecords} onNew={()=>startNew('apps')}/></div>,document.getElementById('operations-peer-apps'))}{createPortal(<>{checkout}<PeerVersions value={versions} busy={busy} message={message} onClose={()=>setVersions(null)} onBack={()=>setVersions({...versions,review:null})} onPrepare={target=>run(()=>prepareRollback(target))} onSign={()=>run(signRollback)}/></>,document.getElementById('operations-peer-dialog'))}</>;
}
