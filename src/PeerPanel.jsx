import {WalletAction} from './WalletAction.jsx';
import {UploadAccess} from './UploadAccess.jsx';
import {createUploadAccess} from './upload-access-client.js';
import {connectDeployNode} from './deploy-node.js';
import {browserKind,splitDeployNodes} from './deploy-node-list.js';
import {checkPlacementResult,createDistributedDeploy,placementEvidence,recoverPlacementPayment} from './distributed-deploy.js';
import {publicPeerRecord} from './public-testnet.js';
import {useContext,useEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {FileArchive, FileCode, FileLock2, HardDrive, Info, ReceiptText} from 'lucide-react';
import {uiReact as React,LanguageContext} from './ui-language.jsx';
import {PeerClient,WorkerClient,savedPeers,rememberPeer} from './peer-client.js';
import {BrowserKaspaClient} from './peer-kaspa.js';
import {transferFile,retrieveFile,checkBrowserCodec} from './peer-transfer.js';
import {validateManifest} from '../protocol/manifest.js';
import {verifyPaymentReview} from './wallet-verifier.js';
import {paymentContext} from '../protocol/network.js';
import {isDigest} from '../protocol/integrity.js';
import {publicationLink as viewerLink} from '../viewer/file-policy.js';
import {copyPublicationLink} from './copy-publication-link.js';
import {showcaseEntry,showcaseIssueUrl} from './showcase-submit.js';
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
import {checkRetention} from './retention-status.js';
import {checkPor} from './por-status.js';
import {PeerVersions} from './PeerVersions.jsx';
import {PeerOperatorTools} from './PeerOperatorTools.jsx';
import {browserPeerPolicy} from './local-preview-policy.js';
import {NodeCard,PrivateNodeCard} from './NodeCard.jsx';
import {CommunityNodes} from './CommunityNodes.jsx';
import {PeerNetworkStatus} from './PeerNetworkStatus.jsx';
import {requirePublicationMode} from './community-mode.js';
import {PeerCheckout} from './PeerCheckout.jsx';
import {CHECKOUT_STAGES,publicationIncomplete} from './checkout-flow.js';
import {startReceiptTracker} from './receipt-tracker.js';
import {PeerHistory} from './PeerHistory.jsx';
import {VaultPanel} from './VaultPanel.jsx';
import {rememberVaultName} from './vault-names.js';
import {VAULT_FILE} from '../lab/lib/vault-format.mjs';
import {WorkspaceCard} from './WorkspaceCard.jsx';
import {formatBytes} from './storage-usage.js';
import {DeployFilePicker} from './DeployFilePicker.jsx';

const recordDestination=record=>record.kind==='vault'?'vaults':recordKind(record)==='app'?'apps':'files';
const peerError=(code,t)=>({NO_VAULT_UPLOAD_NODE:t('Ainda não há um nó público compatível com Cofres.','No public node currently supports Vaults.'),NO_PUBLIC_UPLOAD_NODE:t('Ainda não há um nó público disponível para upload. Consulta Nós para verificar a disponibilidade.','No public upload node is available yet. View Nodes to check availability.'),UPLOAD_NODE_CONNECTION_REQUIRED:t('Volta a ligar o nó deste registo para continuar, sem repetir o pagamento.','Reconnect this record’s node to continue without paying again.'),INVALID_UPLOAD_SESSION:t('O nó devolveu uma autorização inválida. Nenhum upload foi iniciado.','The node returned an invalid authorization. No upload was started.'),UPLOAD_CHALLENGE_EXPIRED:t('A autorização expirou antes de a carteira assinar. Tenta novamente e aprova o pedido na carteira sem demora.','The authorization expired before the wallet signed. Try again and approve the wallet request promptly.'),UPLOAD_CHALLENGE_WALLET_MISMATCH:t('Esta carteira não corresponde ao endereço de upload. Usa KasWare numa conta Testnet-10 ou uma carteira com chave pública compatível.','This wallet does not match the upload address. Use KasWare on a Testnet-10 account or a wallet with a compatible public key.'),INVALID_UPLOAD_CHALLENGE:t('O pedido de autorização não corresponde a este nó. Volta a ligar o nó e tenta outra vez.','The authorization request does not match this node. Reconnect the node and try again.'),UPLOAD_CHALLENGE_CONTEXT_CHANGED:t('O nó mudou a política ou a origem durante a autorização. Volta a ligar e tenta outra vez.','The node changed its policy or origin during authorization. Reconnect and try again.'),PAYMENT_FEE_CHANGED:t('A taxa de rede mudou desde a revisão. Volta atrás e inicia uma nova revisão; não envies a transação antiga.','The network fee changed since review. Go back and start a new review; do not send the old transaction.'),FEE_CAP_EXCEEDED:t('A taxa de rede ultrapassou o limite de 0,1 KAS. Tenta mais tarde ou reduz o tamanho da publicação.','The network fee exceeded the 0.1 KAS cap. Try later or reduce the publication size.'),MORE_CONFIRMED_TEST_KAS_REQUIRED:t('A carteira não tem tKAS confirmado suficiente para este pagamento. Confirma o saldo Testnet-10 e tenta outra vez.','The wallet does not have enough confirmed tKAS for this payment. Check the Testnet-10 balance and try again.'),RPC_INVALID_FEE_RATE:t('O RPC devolveu uma taxa de rede inválida. Tenta novamente dentro de instantes.','The RPC returned an invalid network fee rate. Try again shortly.'),PEER_CONNECTION_FAILED:t('Não foi possível ligar ao nó escolhido. Usa a seleção automática ou escolhe outro nó.','Could not connect to the chosen node. Use automatic selection or choose another node.'),PEER_REQUEST_REJECTED:t('O nó recusou o pedido. Vê o detalhe request-rejected no log do nó ou escolhe outro nó.','The node rejected the request. Check the request-rejected detail in the node log or choose another node.'),PUBLIC_UPLOADS_DISABLED:t('O operador ainda não ativou uploads públicos neste nó.','The operator has not enabled public uploads on this node yet.'),UPLOAD_SESSION_EXPIRED:t('A sessão expirou. Usa Continuar ou Voltar a ligar para autorizar e retomar o recibo, sem repetir o pagamento.','Your session expired. Use Continue or Reconnect to authorize and resume the receipt without paying again.'),UPLOAD_AUTHORIZATION_REQUIRED:t('O acesso ao armazenamento precisa de autorização. Tenta continuar; se o nó for privado, o operador precisa de ativar uploads públicos.','Storage access needs authorization. Try continuing; if the node is private, its operator must enable public uploads.'),UPLOAD_WALLET_BLOCKED:t('O operador deste nó bloqueou esta carteira para novos uploads. Podes tentar outro nó ou contactar o operador.','This node operator blocked this wallet from new uploads. You can try another node or contact the operator.'),UPLOAD_AUTH_RATE_LIMIT:t('Demasiados pedidos de autorização. Aguarda um minuto e tenta novamente.','Too many authorization requests. Wait a minute and try again.'),PUBLICATION_REMOVED:t('Esta publicação foi removida pelo operador. O conteúdo pode já não estar disponível.','This publication was removed by the operator. The content may no longer be available.'),RETENTION_RECEIPT_REQUIRED:t('A publicação ainda não tem os dados necessários para uma prova de retenção.','The publication does not yet have the data needed for a retention proof.'),INVALID_RETENTION_RECEIPT:t('O nó devolveu uma prova de retenção inválida.','The node returned an invalid retention proof.'),RETENTION_RECEIPT_EXPIRED:t('A prova de retenção expirou. Verifica novamente.','The retention proof expired. Check again.'),RETENTION_RATE_LIMIT:t('Demasiados pedidos de prova de retenção. Aguarda um pouco e tenta novamente.','Too many retention proof requests. Wait a moment and try again.'),POR_RECEIPT_REQUIRED:t('A publicação ainda não tem os dados necessários para uma amostra PoR.','The publication does not yet have the data needed for a PoR sample.'),INVALID_POR_RESPONSE:t('O nó devolveu uma resposta PoR inválida.','The node returned an invalid PoR response.'),INVALID_POR_RECEIPT:t('O nó devolveu uma prova PoR inválida.','The node returned an invalid PoR proof.'),POR_RECEIPT_EXPIRED:t('A prova PoR expirou. Verifica novamente.','The PoR proof expired. Check again.'),POR_RATE_LIMIT:t('Demasiados pedidos PoR. Aguarda um pouco e tenta novamente.','Too many PoR requests. Wait a moment and try again.'),POR_PARTIAL_STORAGE:t('Este nó guarda apenas parte da publicação e não responde à amostra completa.','This node stores only part of the publication and does not answer the full sample.'),UNKNOWN_PEER_OPERATION:t('Este nó ainda não suporta provas PoR. Atualiza para a versão atual.','This node does not support PoR proofs yet. Update to the current release.'),PUBLIC_UPLOAD_PENDING_LIMIT:t('O limite de publicações pendentes foi atingido. Conclui os registos existentes ou tenta mais tarde.','The pending publication limit was reached. Complete existing records or try later.'),PUBLIC_UPLOAD_PENDING_BYTES_LIMIT:t('O espaço reservado para uploads pendentes está cheio neste nó. Tenta novamente mais tarde.','This node’s pending upload allowance is full. Try again later.'),PUBLIC_UPLOAD_SIZE_LIMIT:t('O ficheiro ultrapassa o limite público deste nó, mostrado em Nós. Experimenta um ficheiro mais pequeno.','This file exceeds the node’s public limit shown in Nodes. Try a smaller file.'),UPDATE_ALREADY_STAGED:t('Já existe um UPDATE reservado para esta revisão. Retoma o registo pendente; não repitas o pagamento.','An UPDATE is already reserved for this revision. Resume the pending record; do not repeat payment.'),VERSION_CONSISTENCY_ERROR:t('A versão assinada mudou ou o nó devolveu uma versão antiga. Atualiza o cartão e revê novamente.','The signed version changed or the node returned an older version. Refresh the record and review again.'),HEAD_REVIEW_EXPIRED:t('A revisão de autoria expirou. Volta ao recibo e prepara outra autorização, sem repetir o pagamento.','The authorship review expired. Return to the receipt and prepare another authorization without repeating payment.'),HEAD_ALREADY_EXISTS:t('O link estável já foi criado. Volta à lista e verifica o recibo para recuperar a prova.','The stable link already exists. Return to the list and verify the receipt to recover its proof.'),HEAD_NOT_FOUND:t('Este nó ainda não tem o índice assinado desta publicação.','This node does not have this publication’s signed index yet.'),HEAD_CONFIRMED_PAYMENT_REQUIRED:t('Confirma o recibo existente antes de autorizar a versão.','Confirm the existing receipt before authorizing the version.')})[code]||code;
function contentLink({id,name,url,nodeId,network}){
 const link=new URL(location.pathname,location.origin);link.hash='nodes';link.search=new URLSearchParams({peer:url,pin:nodeId,manifest:id,name,network}).toString();return link.href;
}
const initialLink=()=>{const args=new URLSearchParams(location.search);return {url:args.get('peer')||'ws://127.0.0.1:6091/peer',pin:args.get('pin')||'',manifest:args.get('manifest')||'',network:'testnet-10',mainnetRequested:args.get('network')==='mainnet'};};
const previewError=(code,t)=>({LOCAL_PREVIEW_TESTNET_ONLY:t('Este preview só permite Testnet-10.','This preview only allows Testnet-10.'),LOCAL_PREVIEW_CONSENT_REQUIRED:t('Autoriza o acesso aos teus nós locais na configuração da ligação.','Allow access to your local nodes in the connection settings.'),LOCAL_PREVIEW_PIN_REQUIRED:t('Introduz a identidade esperada do nó antes de ligar.','Enter the expected node identity before connecting.')})[code];

function peerUptime(ms){const m=Math.max(0,Math.floor(ms/60000)),h=Math.floor(m/60),d=Math.floor(h/24);if(d>0)return d+'d '+(h%24)+'h';if(h>0)return h+'h '+(m%60)+'min';return m+' min';}
export function PeerPanel({wallet,connection,page,destination='files',deployVisible,onDeploy,onLibrary,onBusyChange}){
 const language=useContext(LanguageContext),t=(pt,en)=>language==='en'?en:pt;
 const config=window.CELLCLOUD_CONFIG,privatePreview=config?.privateLocalTestnetPreview===true,communityMode=config?.communityTestnet===true,publicMode=config?.publicTestnet===true;
 const [localApproved,setLocalApproved]=useState(false),[nodePin,setNodePin]=useState(()=>initialLink().pin);
 const [notice,setNotice]=useState('');
 const [vaultFile,setVaultFile]=useState(null),[vaultName,setVaultName]=useState(''),[vaultPreparing,setVaultPreparing]=useState(false);
 const [uploadWallet,setUploadWallet]=useState(null);
 const [deployNodes,setDeployNodes]=useState([]);
 const [nodeNetwork,setNodeNetwork]=useState(()=>{try{return window.CELLCLOUD_NETWORK_STATUS||null;}catch{return null;}});
 const [browser]=useState(()=>{try{return browserKind({userAgent:navigator.userAgent,brave:Boolean(navigator.brave)});}catch{return 'other';}});
 const [deploySelection,setDeploySelection]=useState(()=>{try{const value=JSON.parse(localStorage.getItem('cellcloud-deploy-nodes')||'[]');return Array.isArray(value)?value.filter(id=>typeof id==='string').slice(0,3):[];}catch{return [];}});
 const [preferredNode,setPreferredNode]=useState(null),[privateOwner,setPrivateOwner]=useState(null);
 const [tracking,setTracking]=useState({});
 const [replication,setReplication]=useState(null);
 const [copyReports,setCopyReports]=useState({}),[copyClock,setCopyClock]=useState(Date.now()),[retentionReports,setRetentionReports]=useState({}),[porReports,setPorReports]=useState({}),[versions,setVersions]=useState(null);
 const [updateTarget,setUpdateTarget]=useState(null),[headReview,setHeadReview]=useState(null);
 const [initial]=useState(()=>({...initialLink(),...(privatePreview||communityMode||publicMode?{network:'testnet-10'}:{}),...(communityMode||publicMode?{url:'',pin:'',manifest:''}:{})})),[network,setNetwork]=useState(initial.network),[url,setUrl]=useState(initial.url),[hello,setHello]=useState(null),[trusted,setTrusted]=useState(false),[authenticated,setAuthenticated]=useState(false),[token,setToken]=useState(''),[known,setKnown]=useState(()=>savedPeers(localStorage,initial.network).filter(peer=>!publicMode||publicPeerRecord({...peer,network:initial.network})));
 const [busy,setBusy]=useState(false),[message,setMessage]=useState(''),[rpcStatus,setRpcStatus]=useState(null),[rpcUrl,setRpcUrl]=useState(''),[progress,setProgress]=useState(null),[name,setName]=useState(''),[file,setFile]=useState(null),[publication,setPublication]=useState(null),[payment,setPayment]=useState(null),[stage,setStage]=useState('idle'),[sendApproved,setSendApproved]=useState(false),[receipt,setReceipt]=useState(null),[records,setRecords]=useState(()=>readJournal(localStorage,initial.network)),[openId,setOpenId]=useState(initial.manifest),[listing,setListing]=useState(null),[link,setLink]=useState(''),[pendingResume,setPendingResume]=useState(null);
 const session=useRef(null),codec=useRef(null),kaspa=useRef(null),operation=useRef(false),signed=useRef(null),journal=useRef(null),headName=useRef(''),headTransaction=useRef(null),modal=useRef(null),mounted=useRef(true),trackingCheck=useRef(null),walletRef=useRef(wallet),checkoutWanted=useRef(true),updateNode=useRef(null);
 const uploadAccess=useRef(null);if(!uploadAccess.current)uploadAccess.current=createUploadAccess({connectionRef:connection,origin:location.origin,isCurrent:peer=>session.current===peer&&mounted.current});
 const distributed=useRef(null);if(!distributed.current)distributed.current=createDistributedDeploy({connectionRef:connection,origin:location.origin,primary:()=>session.current});
 const walletAddress=wallet?.network==='testnet-10'?wallet.address:null;
 walletRef.current=wallet;
 useEffect(()=>{
  if(privateOwner&&privateOwner!==walletAddress){
   resetConnection(true);
   setPreferredNode(null);
   setUrl(initial.url);
   setNodePin(initial.pin);
   setListing(null);
   setOpenId(initial.manifest);
   setPendingResume(null);
  }
 },[walletAddress,privateOwner]);
 useEffect(()=>{if(uploadWallet&&(uploadWallet.address!==wallet?.address||wallet?.network!=='testnet-10')){uploadAccess.current.invalidate(session.current);setAuthenticated(false);setUploadWallet(null);}},[wallet?.address,wallet?.network,uploadWallet]);
 const {result:inspected,error:inspectionError,accepted:inspectionAccepted,setAccepted:setInspectionAccepted}=usePublicPackage(file);
 const coder=()=>{if(!codec.current||codec.current.closed)codec.current=new WorkerClient('/peer-worker.js');return codec.current;};
 const rpc=(operation,args=[])=>{if(!kaspa.current||kaspa.current.closed)kaspa.current=new BrowserKaspaClient();return kaspa.current.call(operation,{network,url:rpcUrl,args});};
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;session.current?.close();distributed.current.close();codec.current?.close();kaspa.current?.close();};},[]);
 useEffect(()=>{const update=event=>setNodeNetwork(event.detail||null);window.addEventListener('cellcloud:network',update);return()=>window.removeEventListener('cellcloud:network',update);},[]);
 const accountMatches=Boolean(journal.current&&journal.current.address===wallet?.address&&journal.current.network===wallet?.network);
 useEffect(()=>{if(modal.current){if(accountMatches&&CHECKOUT_STAGES.includes(stage)&&checkoutWanted.current){if(!modal.current.open)modal.current.showModal();}else if(modal.current.open)modal.current.close();}},[stage,accountMatches]);
 useEffect(()=>{setMessage('');setNotice('');},[page,destination]);
 useEffect(()=>{onBusyChange?.(busy||vaultPreparing||Boolean(tracking.checking));},[busy,vaultPreparing,tracking.checking,onBusyChange]);
 useEffect(()=>{setVaultFile(null);setVaultName('');},[page,destination,wallet?.publicKey]);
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
    if(error.message==='UPLOAD_SESSION_EXPIRED'){setAuthenticated(false);setNotice(t('Usa Continuar ou Voltar a ligar para retomar com a mesma carteira, sem repetir o pagamento.','Use Continue or Reconnect to resume with the same wallet without paying again.'));}
    const needsConnection=!session.current?.socket;
    if(needsConnection){setAuthenticated(false);setHello(null);setTrusted(false);setToken('');}
    setTracking(previous=>({...previous,checking:false,error:error.message||String(error),needsConnection:needsConnection||['UPLOAD_SESSION_EXPIRED','PLACEMENT_RECONNECT_REQUIRED'].includes(error.message),fatal:['TRANSACTION_ID_CHANGED','WALLET_CHANGED'].includes(error.message)}));
   }
  });
  const wake=()=>{if(document.visibilityState!=='hidden')tracker.wake();};
  document.addEventListener('visibilitychange',wake);window.addEventListener('online',wake);window.addEventListener('focus',wake);
  return()=>{tracker.stop();document.removeEventListener('visibilitychange',wake);window.removeEventListener('online',wake);window.removeEventListener('focus',wake);};
 },[stage,accountMatches,authenticated,activeReceipt,activeTransaction]);
 async function run(action){if(operation.current)return;operation.current=true;setBusy(true);setMessage('');setNotice('');try{await action();}catch(error){if(mounted.current){setNotice('');if(error.message==='UPLOAD_SESSION_EXPIRED')setAuthenticated(false);if(session.current&&!session.current.socket){setAuthenticated(false);setHello(null);setTrusted(false);setToken('');}setMessage(error.code===4001?t('Pedido recusado. Nenhum envio foi iniciado.','Request declined. Nothing was submitted.'):(previewError(error.message,t)||peerError(error.message||String(error),t)));}}finally{operation.current=false;if(mounted.current)setBusy(false);}}
 function resetConnection(preservePublication=false){setPrivateOwner(null);setUploadWallet(null);uploadAccess.current.invalidate(session.current);session.current?.close();distributed.current.close();session.current=null;setHello(null);setTrusted(false);setAuthenticated(false);setToken('');setReplication(null);if(preservePublication)return;setPublication(null);setPayment(null);setReceipt(null);setTracking({});setListing(null);setLink('');setStage('idle');setPendingResume(null);setUpdateTarget(null);updateNode.current=null;setHeadReview(null);signed.current=null;journal.current=null;}
 function selectNetwork(value){if((privatePreview||communityMode||publicMode)&&value!=='testnet-10')return;resetConnection();kaspa.current?.close();kaspa.current=null;setRpcStatus(null);setNetwork(value);setKnown(savedPeers(localStorage,value));setRecords(readJournal(localStorage,value));setProgress(null);}
 async function connect(record,preservePublication=false,timeoutMs=privatePreview?20000:120000){
  const endpoint=record?.url||url,saved=known.find(p=>p.url===endpoint),pin=record?.nodeId||saved?.nodeId||nodePin.trim();
  const policy=browserPeerPolicy({config,origin:location.origin,url:endpoint,network:record?.network||network,pin,approved:localApproved});
  const local=new URL(endpoint).protocol==='ws:';
  const owner=local?walletAddress:null;
  if(local&&!owner)throw Error(t('Liga a tua carteira em Testnet-10 para aceder ao nó privado.','Connect your Testnet-10 wallet to access the private node.'));
  resetConnection(preservePublication);
  const peer=new PeerClient({url:endpoint,network:record?.network||network,pin,...policy,timeoutMs});
  try{
   const info=await peer.connect();
   if(owner&&(walletRef.current?.network!=='testnet-10'||walletRef.current.address!==owner))throw Error('WALLET_CHANGED');
   session.current=peer;setHello(info);setTrusted(peer.trusted);setPrivateOwner(owner);
   return peer;
  }catch(error){peer.close();throw error;}
 }
 function selectLocalDestination(peer){
  if(peer.trusted&&peer.network==='testnet-10'&&new URL(peer.url).protocol==='ws:'){
   setPreferredNode({url:peer.url,nodeId:peer.hello.nodeId,owner:walletAddress,name:t('O meu nó local','My local node')});
  }
 }
 async function connectChosenNode(){
  if(new URL(url).protocol!=='ws:')throw Error(t('Usa o endereço local do teu nó, por exemplo ws://127.0.0.1:8080/peer.','Use your node’s local endpoint, for example ws://127.0.0.1:8080/peer.'));
  selectLocalDestination(await connect());
 }
 function trust(){session.current.trust(hello.nodeId);selectLocalDestination(session.current);rememberPeer(localStorage,network,{url:session.current.url,nodeId:hello.nodeId});setKnown(savedPeers(localStorage,network));setTrusted(true);}
 async function authenticate(){
  const peer=session.current;
  const provider=connection.current;
  const account=await provider?.current();
  if(account?.network!=='testnet-10'||account.address!==privateOwner||session.current!==peer)throw Error('WALLET_CHANGED');
  await peer.request('auth',{token});
  if(connection.current!==provider||walletRef.current?.network!=='testnet-10'||walletRef.current.address!==privateOwner||session.current!==peer)throw Error('WALLET_CHANGED');
  uploadAccess.current.privateGrant(peer,account);
  setToken('');setUploadWallet({address:account.address});setAuthenticated(true);
  if(pendingResume){
   onDeploy(recordDestination(pendingResume));
   await resume(pendingResume);
   setPendingResume(null);
  }
 }
 async function ensureUploadAccess(peer=session.current){
  if(peer&&!peer.socket&&peer.hello?.nodeId)peer=await connect({url:peer.url,nodeId:peer.hello.nodeId,network:peer.network},true);
  if(!uploadAccess.current.valid(peer,walletRef.current)){
   if(peer&&new URL(peer.url).protocol==='ws:'&&!peer.hello?.publicUploads?.enabled)throw Error(t('Em Nós de Armazenamento → O meu nó de armazenamento privado, autoriza o acesso com o token do teu nó.','In Storage Nodes → My private storage node, authorize access with your node token.'));
   setNotice(t('Autoriza o armazenamento na carteira. Esta mensagem não movimenta tKAS; o pagamento é revisto depois.','Authorize storage in your wallet. This message does not move tKAS; payment is reviewed afterwards.'));
  }
  const account=await uploadAccess.current.ensure(peer);setUploadWallet({address:account.address});setAuthenticated(true);setNotice('');return account;
 }
 const write=(operation,args,bytes)=>uploadAccess.current.request(session.current,operation,args,bytes);
 async function syncDistributedHead(record,result){
  if(!record.distributed)return;
  const head=verifyResolvedHead(result,{rootManifestId:result.records[0].body.rootManifestId,author:record.author});
  const signedHead=result.records.at(-1);
  if(head.manifestId!==record.id||!result.placementWitness)throw Error('VERSION_CONSISTENCY_ERROR');
  let targets;
  try{targets=await distributed.current.targets(record,write,{prompt:false});}catch{return;}
  for(const target of targets.slice(1)){
   try{
    const response=await target.request('headAuthorize',{record:signedHead,placementWitness:result.placementWitness});
    const other=verifyResolvedHead(response,{rootManifestId:head.rootManifestId,author:head.author_pubkey});
    if(other.proof!==head.proof)throw Error('VERSION_CONSISTENCY_ERROR');
   }catch(error){
    if(error.message==='VERSION_CONSISTENCY_ERROR')throw error;
   }
  }
 }
 async function recoverPayment(record,restored){
  if(!record.distributed||restored.state!=='STAGED')return restored;
  return recoverPlacementPayment(await distributed.current.targets(record,write),record,restored,walletRef.current);
 }
 async function deployPeer(sizeBytes,vault=false){
  const current=session.current;
  const preferred=!vault&&preferredNode?.owner===walletAddress?preferredNode:null;
  const target=vault?null:updateNode.current||preferred;
  const selected=!vault&&!updateNode.current&&publicMode?deployNodes.filter(node=>deploySelection.includes(node.nodeId)):[];
  if(selected.length){
   const primary=selected[0];
   if(current?.trusted&&current.socket&&current.hello.nodeId===primary.nodeId)return current;
   return connect({...primary,network:'testnet-10'},true);
  }
  if(current?.trusted&&current.socket){
   if(target&&current.url===target.url&&current.hello.nodeId===target.nodeId)return current;
   if(!target&&!privateOwner&&current.network==='testnet-10'&&current.hello.writesEnabled&&current.hello.publicUploads?.enabled&&sizeBytes<=current.hello.publicUploads.maxFileBytes&&(!vault||current.hello.vaultVersion===1))return current;
  }
  if(!vault&&updateNode.current)return connect(updateNode.current,true);
  if(preferred){
   try{return await connect({...preferred,network:'testnet-10'},true);}
   catch(error){
    if(!publicMode)throw error;
    setPreferredNode(null);
    setNotice(t('O nó preferido não respondeu. A usar seleção automática.','The preferred node did not respond. Using automatic selection.'));
   }
  }
  const candidates=[...deployNodes,...known.filter(peer=>!deployNodes.some(p=>p.nodeId===peer.nodeId))]
   .filter(peer=>publicPeerRecord({...peer,network:'testnet-10'}));
  const peer=await connectDeployNode({candidates,sizeBytes,vault,connect:record=>connect({...record,network:'testnet-10'},false,8000)});
  rememberPeer(localStorage,network,{url:peer.url,nodeId:peer.hello.nodeId});setKnown(savedPeers(localStorage,network));return peer;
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
  if(record.distributed)return;
  const report=await readPeerRecord(record,async(client,info)=>{
   const publication=await client.request('manifest',{manifestId:record.id}),metadata=validateManifest(publication.manifest,record.id);
   if(publication.transactionId!==record.transactionId||publication.state!=='CONFIRMED')throw Error('TRANSACTION_ID_CHANGED');
   return publicationCopies(await client.request('publicationStatus',{manifestId:record.id}),record,metadata,publicationPeers({url:record.url,nodeId:record.nodeId},info));
  });
  setCopyClock(Date.now());setCopyReports(prior=>({...prior,[record.nodeId+record.id]:report}));return report;
 }
 async function readRecordMetadata(record){
  const peers=[{url:record.url,nodeId:record.nodeId},...(record.peers||[])],seen=new Set();let last;
  for(const peer of peers){
   if(!peer.url||!peer.nodeId||seen.has(peer.url+peer.nodeId))continue;seen.add(peer.url+peer.nodeId);
   const client=new PeerClient({url:peer.url,pin:peer.nodeId,network:record.network,secureContext:peer.url.startsWith('wss:'),timeoutMs:8000});
   try{await client.connect();const publication=await client.request('manifest',{manifestId:record.id});if(publication.transactionId!==record.transactionId||publication.state!=='CONFIRMED')throw Error('TRANSACTION_ID_CHANGED');return validateManifest(publication.manifest,record.id);}
   catch(error){last=error;}
   finally{client.close();}
  }
  throw last||Error('PUBLICATION_METADATA_UNAVAILABLE');
 }
 async function checkRetentionFor(record){
  const metadata=await readRecordMetadata(record),report=await checkRetention(record,metadata),key=record.application?.rootManifestId||record.nodeId+':'+record.id;
  setRetentionReports(prior=>({...prior,[key]:report}));return report;
 }
 async function checkPorFor(record){
  const metadata=await readRecordMetadata(record),report=await checkPor(record,metadata),key=record.application?.rootManifestId||record.nodeId+':'+record.id;
  setPorReports(prior=>({...prior,[key]:report}));return report;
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
  if(!session.current?.trusted||!session.current.socket||session.current.hello.nodeId!==value.record.nodeId||session.current.url!==value.record.url)await connect(value.record);
  await ensureUploadAccess();
  const resolved=await session.current.request('resolve',{rootManifestId:value.head.rootManifestId}),head=verifyResolvedHead(resolved,value.record.application,{minimum:value.record.application});
  if(head.proof!==value.head.proof)throw Error('VERSION_CONSISTENCY_ERROR');
  if(!resolved.records.some(r=>r.body.manifestId===target.manifestId&&r.body.transactionId===target.transactionId&&r.body.merkleRoot===target.merkleRoot))throw Error('ROLLBACK_TARGET_NOT_IN_HISTORY');
  const challenge=await write('headChallenge',{manifestId:target.manifestId,rootManifestId:head.rootManifestId,operation:'ROLLBACK'});
  const expected=expectedHead(challenge,{id:target.manifestId,merkleRoot:target.merkleRoot,author:account.publicKey,name:head.name,transactionId:target.transactionId,prior:head,operation:'ROLLBACK'});
  setVersions({...value,review:{challenge,expected,targetRevision:target.revision},done:false});
 }
 async function signRollback(){
  requirePublicationMode(config);
  const value=versions,review=value.review;
  await ensureUploadAccess();
  const record=await connection.current.signPeerHead(review.challenge,review.expected,{approved:true}),resolved=await write('headAuthorize',{record}),head=verifyResolvedHead(resolved,value.record.application,{minimum:{rootManifestId:value.head.rootManifestId,author:value.head.author_pubkey,revision:value.head.revision,proof:value.head.proof}});
  if(head.proof!==proofHash(record))throw Error('VERSION_CONSISTENCY_ERROR');
  await syncDistributedHead({...value.record,id:head.manifestId},resolved);
  const restored=await write('resume',{manifestId:head.manifestId}),metadata=validateManifest(restored.manifest,head.manifestId);
  const item={...value.record,id:head.manifestId,transactionId:head.transactionId,state:restored.state,fileName:metadata.entries[0]?.name,sizeBytes:metadata.sizeBytes,update:restored.update||undefined,peers:value.record.distributed?value.record.peers:publicationPeers({url:session.current.url,nodeId:value.record.nodeId},session.current.hello),application:{rootManifestId:head.rootManifestId,author:head.author_pubkey,revision:head.revision,proof:head.proof}};
  verifyRecoveredReceipt(restored,item,wallet);setRecords(writeJournal(localStorage,item.network,item));
  setVersions({...value,record:item,resolved,head,review:null,done:true});
 }
 async function prepare(vault){
  requirePublicationMode(config);
  const selected=vault?.file||file;
  if(!selected||!vault&&!name.trim())throw Error(t('Escolhe o ficheiro e dá um nome à publicação.','Choose a file and name your publication.'));
  if(Boolean(vault)!==(destination==='vaults')||vault&&(!publicMode||selected.name!==VAULT_FILE))throw Error('INVALID_VAULT_DESTINATION');
  const packageResult=inspected;
  if(!vault&&!packageCanPublish(packageResult,destination,inspectionAccepted))throw Error(t('Conclui a inspeção e revê o destino antes de publicar.','Complete inspection and review the destination before publishing.'));
  const account=await connection.current?.current();if(account?.network!=='testnet-10'||!account.publicKey)throw Error(t('Liga a carteira em Testnet-10 no botão do topo.','Connect your Testnet-10 wallet using the top button.'));
  if(vault&&vault.owner!==account.publicKey)throw Error('VAULT_WALLET_CHANGED');
  const kind=vault?'vault':packageResult.kind==='app'?'app':'files';
  setNotice(t('A ligar ao armazenamento disponível…','Connecting to available storage…'));
  let peer=await deployPeer(selected.size,Boolean(vault));
  checkoutWanted.current=true;setTracking({});setPayment(null);setReceipt(null);setSendApproved(false);signed.current=null;setStage('analyse');
  const result=await coder().call('analyse',{files:[selected],author:account.publicKey,mode:vault?'vault':'drive'},setProgress);setPublication(result);
  const context=!vault&&updateTarget?updateIntent({...updateTarget,operation:'UPDATE',previousManifestId:updateTarget.manifestId,revision:updateTarget.revision+1}):null;
  const existing=readJournal(localStorage,network).find(item=>item.id===result.id&&item.address===account.address&&(item.distributed||item.nodeId===peer.hello.nodeId));
  const pinned=!vault&&(existing?.distributed?existing:updateNode.current?.distributed?updateNode.current:null);
  if(pinned&&peer.hello.nodeId!==pinned.nodeId)peer=await connect(pinned,true);
  if(existing&&(existing.transactionId||existing.submitted||existing.state==='CONFIRMED')){await resume({...existing,kind});return;}
  if(existing?.distributed){
   await ensureUploadAccess(peer);
   const previous=await write('resume',{manifestId:existing.id}).catch(error=>{
    if(error.message==='PUBLICATION_NOT_FOUND')return null;
    throw error;
   });
   if(previous&&(await recoverPayment(existing,previous)).state!=='STAGED'){await resume(existing);return;}
  }
  if(!vault&&updateTarget){const fresh=await session.current.request('resolve',{rootManifestId:updateTarget.rootManifestId}),current=verifyResolvedHead(fresh,{rootManifestId:updateTarget.rootManifestId,author:account.publicKey});if(current.proof!==updateTarget.proof)throw Error('VERSION_CONSISTENCY_ERROR');}
  const placement=pinned?.peers||(!vault&&!context&&!existing&&publicMode&&deploySelection.length>1?await distributed.current.choose(deployNodes,selected.size,{preferred:deploySelection.slice(1)}):null);
  if(placement&&peer.hello.nodeId!==placement[0].nodeId)peer=await connect(placement[0],true,8000);
  if(peer.hello.publicUploads?.enabled&&selected.size>peer.hello.publicUploads.maxFileBytes)throw Error('PUBLIC_UPLOAD_SIZE_LIMIT');
  await ensureUploadAccess(peer);
  if(vault)setName('Private vault');
  const record={id:result.id,name:vault?'Private vault':existing?.name||updateTarget?.name||name.trim(),address:account.address,author:account.publicKey,fileName:selected.name,sizeBytes:selected.size,kind,url:peer.url,nodeId:peer.hello.nodeId,peers:vault?[{url:peer.url,nodeId:peer.hello.nodeId}]:placement||publicationPeers({url:peer.url,nodeId:peer.hello.nodeId},peer.hello),network,state:'STAGED',submitted:false,createdAt:existing?.createdAt||Date.now(),...(placement?{distributed:true}:{}),...(context?{update:context}:{})};
  journal.current=record;remember();
  if(vault)rememberVaultName(localStorage,account.publicKey,record.id,vault.privateName);
  const placements=await distributed.current.targets(record,write);
  setStage('transfer');await transferFile({peer:{request:write},placements,worker:coder(),file:selected,publication:result,name:record.name,address:account.address,update:context,progress:setProgress});
  // Prepare only after durable cell acknowledgements, so a large transfer cannot
  // exhaust the wallet review's two-minute validity window.
  const current=await connection.current.current();if(current.address!==account.address||current.network!==network)throw Error('WALLET_CHANGED');
  await reviewPublication(result,account.address);setProgress(null);
 }
 async function reviewPublication(result=publication,address=journal.current?.address){
  requirePublicationMode(config);
  await ensureUploadAccess();
  const current=await connection.current.current();if(current.address!==address||current.network!==network)throw Error('WALLET_CHANGED');
  const review=await rpc('prepare',[{address,manifestId:result.id,sizeBytes:result.sizeBytes,update:journal.current?.update}]);verifyPaymentReview(review.plan,review.expected);
  const record=journal.current,targets=await distributed.current.targets(record,write);
  const evidence=await placementEvidence(targets,record);
  for(const target of targets.length?targets:[{request:write}])await target.request('review',{id:result.id,...review,...evidence});
  setPayment(review);setStage('review');
 }
 async function sign(){
  requirePublicationMode(config);
  await ensureUploadAccess();
  verifyPaymentReview(payment.plan,payment.expected);
  const result=signed.current?{signedJson:signed.current}:await connection.current.signReview(payment.plan,payment.expected,{approved:true});signed.current=result.signedJson;
  await rpc('validate',[payment.plan,payment.expected,result.signedJson]);
  const record=journal.current,targets=await distributed.current.targets(record,write),evidence=await placementEvidence(targets,record);
  let authorization;
  for(const target of targets.length?[...targets].reverse():[{request:write}]){
   authorization=checkPlacementResult(await target.request('authorize',{id:publication.id,...payment,signedJson:result.signedJson,...evidence}),record);
   if(authorization.id!==publication.id||authorization.transactionId!==payment.plan.transactionId)throw Error('TRANSACTION_ID_CHANGED');
  }
  remember({state:'SIGNED',transactionId:authorization.transactionId});setReceipt(authorization);setSendApproved(false);setStage('signed');
 }
 async function send(){
  requirePublicationMode(config);
  if(!sendApproved||!signed.current)throw Error('EXPLICIT_TESTNET_SEND_REQUIRED');
  await ensureUploadAccess();
  const account=await connection.current.current();if(account.address!==journal.current.address||account.network!==network)throw Error('WALLET_CHANGED');
  // Persist the send intent BEFORE calling wRPC. A timeout/reload must only
  // resume tracking, never automatically submit a second transaction.
  await rpc('validate',[payment.plan,payment.expected,signed.current]);
  await write('beginSend',{manifestId:publication.id});
  remember({state:'SUBMITTED',submitted:true,submittedAt:Date.now()});setStage('pending');
  await rpc('submit',[signed.current,{approved:true}]);await check();
 }
 async function check(plan=payment?.plan,isCurrent=()=>true){
  const record=journal.current,peer=session.current,id=record?.id;if(!id)throw Error('RECEIPT_REQUIRED');
  const current=()=>isCurrent()&&mounted.current&&journal.current===record&&session.current===peer&&walletRef.current?.address===record.address&&walletRef.current?.network===record.network;
  setTracking(previous=>({...previous,checking:true}));
  try{
   const result=checkPlacementResult(await peer.request('confirm',{manifestId:id}),record);
   if(!current())return;
   if(result.id!==id||result.transactionId!==plan?.transactionId)throw Error('TRANSACTION_ID_CHANGED');
   let confirmed=result.state==='CONFIRMED';
   const peerFailures=[];
   if(confirmed&&record.distributed){
    let targets=[];
    try{targets=await distributed.current.targets(record,write,{prompt:false});}catch(error){peerFailures.push({nodeId:'secondary',error:error.message||String(error)});}
    for(const target of targets.slice(1)){
     try{
      const other=checkPlacementResult(await target.request('confirm',{manifestId:id}),record);
      if(other.id!==id||other.transactionId!==result.transactionId)throw Error('TRANSACTION_ID_CHANGED');
      if(other.state!=='CONFIRMED')peerFailures.push({nodeId:target.nodeId,error:'NOT_CONFIRMED'});
     }catch(error){
      peerFailures.push({nodeId:target.nodeId,error:error.message||String(error)});
     }
    }
   }
   if(!current())return;
   const state=confirmed?'CONFIRMED':'SIGNED';
   setReceipt({...result,state});remember({state,transactionId:result.transactionId});
   setTracking({checking:false,lastCheckedAt:Date.now(),...(peerFailures.length?{peerFailures}:{})});
   if(confirmed){
    headTransaction.current=result.transactionId;headName.current=record.name||headName.current;
    let application=record.application;
    if(!application){
     try{
      const resolved=await peer.request('resolve',{rootManifestId:id});
      const head=verifyResolvedHead(resolved,{rootManifestId:id,author:record.author});
      if(head.manifestId===id){
       application={rootManifestId:head.rootManifestId,author:head.author_pubkey,revision:head.revision,proof:head.proof};
       journal.current={...record,application};remember({application});
      }
     }catch{}
    }
    if(record.kind!=='vault'){setLink(contentLink(record));setOpenId(id);}setHeadReview(null);setStage(record.kind==='vault'||application?'done':'paid');
   }else setStage('pending');
   return state;
  }catch(error){if(current())setTracking(previous=>({...previous,checking:false,error:error.message||String(error),needsConnection:!peer.socket||error.message==='PLACEMENT_RECONNECT_REQUIRED'}));throw error;}
  finally{if(mounted.current&&!current())setTracking(previous=>previous.checking?{...previous,checking:false}:previous);}
 }
 async function resume(record){
  if(record.address!==wallet?.address||record.network!==wallet?.network)throw Error('WALLET_CHANGED');
  if(session.current?.hello?.nodeId!==record.nodeId||session.current.network!==record.network||session.current.url!==record.url)throw Error('UPLOAD_NODE_CONNECTION_REQUIRED');
  await ensureUploadAccess();
  checkoutWanted.current=true;setTracking({});setStage('resuming');
  const restored=await recoverPayment(record,await write('resume',{manifestId:record.id})),{metadata,expected,application}=verifyRecoveredReceipt(restored,record,wallet);
  if(record.distributed&&restored.state!=='STAGED'){
   try{
    await distributed.current.targets(record,write,{prompt:false});
    if(application){
     const resolved=await session.current.request('resolve',{rootManifestId:application.rootManifestId});
     if(resolved.publication?.id===record.id)await syncDistributedHead(record,resolved);
    }
   }catch(error){
    setNotice(t('O nó secundário não respondeu. A continuar com o nó principal; o link mantém-se disponível.','The secondary node did not respond. Continuing with the primary node; the link remains available.'));
   }
  }
  headName.current=restored.name||record.name||headName.current;headTransaction.current=restored.transactionId||record.transactionId||headTransaction.current;
  journal.current=record;
  updateNode.current=restored.update||record.distributed?record:null;
  setHeadReview(null);setUpdateTarget(restored.update?verifyHeadChain(restored.updateChain):null);
  setName(restored.name);setPublication({id:record.id,manifest:restored.manifest,...metadata});setReceipt(restored);setPayment(restored.plan?{plan:restored.plan,expected}:null);signed.current=restored.signedJson;
  if(restored.recoveryReadOnly)setNotice(t('Este nó foi restaurado de um backup. Só verifica pagamentos existentes; não inicia novos envios.','This node was restored from a backup. It only checks existing payments; it cannot initiate new sends.'));
  remember({author:wallet.publicKey,fileName:metadata.entries[0]?.name,sizeBytes:metadata.sizeBytes,peers:record.kind==='vault'||record.distributed?record.peers:publicationPeers({url:session.current.url,nodeId:session.current.hello.nodeId},session.current.hello),...(application?{application}:{}),state:restored.submissionIntentAt&&restored.state!=='CONFIRMED'?'SUBMITTED':restored.state,...(restored.transactionId?{transactionId:restored.transactionId}:{}),submitted:Boolean(restored.submissionIntentAt)});
  if(restored.state==='STAGED'&&record.kind==='vault'){setStage('idle');await reviewPublication({id:record.id,...metadata},record.address);}
  else if(restored.state==='STAGED'){setStage('idle');setFile(null);setNotice(t('Seleciona o mesmo ficheiro para retomar o upload guardado. Não houve pagamento.','Select the same file to resume the saved upload. No payment was made.'));}
  else if(restored.state==='SIGNED'&&!restored.submissionIntentAt&&!restored.recoveryReadOnly){setSendApproved(false);setStage('signed');}
  else {setStage('pending');await check(restored.plan);}
 }
 async function openRecord(record){
  if(record.address!==wallet?.address||record.network!==wallet?.network)throw Error('WALLET_CHANGED');
  if(record.state==='STAGED'&&record.kind!=='vault')onDeploy(recordDestination(record));
  if(record.network!==network)selectNetwork(record.network);
  if(!session.current?.trusted||!session.current.socket||session.current.hello.nodeId!==record.nodeId||session.current.url!==record.url){setUrl(record.url);await connect(record);}
  if(new URL(record.url).protocol==='ws:'&&!session.current.hello.publicUploads?.enabled&&!uploadAccess.current.valid(session.current,wallet)){
   setPendingResume(record);
   window.dispatchEvent(new CustomEvent('cellcloud:go',{detail:{page:'nodes'}}));
   return;
  }
  await resume(record);setPendingResume(null);
 }
 function startNew(kind='files'){if(busy||tracking.checking)return;distributed.current.close();updateNode.current=null;setUpdateTarget(null);setHeadReview(null);setFile(null);setName('');setPublication(null);setPayment(null);setReceipt(null);setTracking({});setStage('idle');setProgress(null);setMessage('');setNotice('');setPendingResume(null);signed.current=null;journal.current=null;onDeploy(kind);}
 async function prepareOwnership(){
  requirePublicationMode(config);
  await ensureUploadAccess();
  const account=await connection.current.current();if(account.address!==journal.current.address||account.network!==network)throw Error('WALLET_CHANGED');
  const challenge=await write('headChallenge',{manifestId:publication.id,...(journal.current.update?{rootManifestId:journal.current.update.rootManifestId}:{})});
  const expected=expectedHead(challenge,{id:publication.id,merkleRoot:summary.merkleRoot,author:account.publicKey,name:headName.current||journal.current.name,transactionId:headTransaction.current||journal.current.transactionId||payment.plan.transactionId,prior:updateTarget});
  setHeadReview({challenge,expected});setStage('ownership');
 }
 async function authorizeHead(){
  requirePublicationMode(config);
  await ensureUploadAccess();
  let record=headReview.signedRecord;
  if(!record){
   record=await connection.current.signPeerHead(headReview.challenge,headReview.expected,{approved:true});
   setHeadReview({...headReview,signedRecord:record});
  }
  const result=await (async()=>{try{return await write('headAuthorize',{record});}catch(error){if(error.message!=='HEAD_ALREADY_EXISTS')throw error;return session.current.request('resolve',{rootManifestId:record.body.rootManifestId});}})();
  const head=verifyResolvedHead(result,{rootManifestId:record.body.rootManifestId,author:wallet.publicKey});
  if(head.manifestId!==publication.id||head.proof!==proofHash(record))throw Error('VERSION_CONSISTENCY_ERROR');
  await syncDistributedHead(journal.current,result);
  remember({application:{rootManifestId:head.rootManifestId,author:head.author_pubkey,revision:head.revision,proof:head.proof}});setStage('done');setHeadReview(null);
 }
 async function startUpdate(record){
  if(record.address!==wallet?.address||record.network!==wallet?.network)throw Error('WALLET_CHANGED');
  if(!session.current?.trusted||!session.current.socket||session.current.hello.nodeId!==record.nodeId||session.current.url!==record.url){setUrl(record.url);await connect(record);}
  const result=await session.current.request('resolve',{rootManifestId:record.application.rootManifestId}),head=verifyResolvedHead(result,record.application,{minimum:record.application});
  if(head.author_pubkey!==wallet.publicKey)throw Error('ORIGINAL_AUTHOR_REQUIRED');
  startNew(recordKind(record)==='app'?'apps':'files');updateNode.current=record;setName(head.name);setUpdateTarget(head);
 }
 async function inspect(){const result=await session.current.request('manifest',{manifestId:openId.trim()});validateManifest(result.manifest,openId.trim());if(result.manifest.mode==='vault')throw Error('PRIVATE_CONTENT_NOT_ALLOWED_IN_PUBLIC_VIEWER');setListing(result);}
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
 function viewerFor(item){return viewerLink({base:config?.viewerBase,kind:item.kind||journal.current?.kind||'files',privateLocalTestnetPreview:privatePreview,appOrigin:location.origin,network,id:item.id,application:item.application,name:item.name,peers:item.peers||publicationPeers({url:session.current.url,nodeId:hello.nodeId},hello,{secureContext:location.protocol==='https:'&&!privatePreview}),language});}
 try{if(receipt?.state==='CONFIRMED'&&publication&&publication.manifest.mode!=='vault')websiteLink=viewerFor({id:publication.id,name,application:journal.current?.application,peers:journal.current?.peers});if(listing)listingLink=viewerFor(listing);}catch(error){viewerError=error.message;}
 const canSubmitShowcase=Boolean(websiteLink&&journal.current&&showcaseEntry({...journal.current,kind:recordKind(journal.current)},websiteLink,language));
 async function submitShowcase(record,link){
  const publicRecord={...record,kind:recordKind(record)},entry=showcaseEntry(publicRecord,link,language);
  if(!entry||!connection.current)throw Error(t('Liga a carteira do autor para autorizar a entrada na Vitrine.','Connect the author wallet to authorize the Showcase listing.'));
  const tab=window.open('about:blank','_blank');
  let consent;
  try{
   consent=await connection.current.signShowcase(entry,publicRecord.application.author);
  }catch(error){
   tab?.close();throw error;
  }
  const url=showcaseIssueUrl(publicRecord,link,language,consent);
  if(tab&&!tab.closed){tab.opener=null;tab.location.replace(url);}else window.open(url,'_blank','noopener,noreferrer');
 }
 const privateLinked=Boolean(walletAddress&&privateOwner===walletAddress&&hello&&session.current?.socket);
 const nodeSettings=<section className="surface peer-panel" aria-label={t('Ligação ao nó privado','Private node connection')}>
  {privatePreview&&<div className="access-note"><div><strong>{t('Preview privado · este computador · Testnet-10','Private preview · this computer · Testnet-10')}</strong><p>{t('Mantém os nós locais ligados. O Chrome pode pedir autorização para aceder ao loopback. Esta ligação não disponibiliza o nó noutros dispositivos.','Keep the local nodes running. Chrome may request loopback access. This connection does not make the node available on other devices.')}</p><label className="wallet-confirm"><input type="checkbox" checked={localApproved} disabled={busy} onChange={event=>{resetConnection();setLocalApproved(event.target.checked);}}/>{t('Autorizo esta sessão a ligar aos meus nós locais.','I allow this session to connect to my local nodes.')}</label><label>{t('Identidade esperada do nó','Expected node identity')}<input value={nodePin} autoComplete="off" spellCheck={false} disabled={busy||privateLinked} onChange={event=>setNodePin(event.target.value)} placeholder="64 hexadecimal characters"/></label></div></div>}
  <div className="peer-fields"><label>{t('Endereço WebSocket do nó','Node WebSocket address')}<input type="url" value={url} placeholder="ws://127.0.0.1:8080/peer" disabled={busy||privateLinked} onChange={event=>setUrl(event.target.value)}/></label></div>
  <div className="peer-actions"><button type="button" disabled={busy} onClick={()=>{if(privateLinked){resetConnection(true);setPreferredNode(null);}else void run(connectChosenNode);}}>{privateLinked?t('Desligar nó','Disconnect node'):t('Ligar nó','Connect node')}</button></div>
  {privateLinked&&trusted&&<button type="button" disabled={busy} onClick={()=>run(async()=>setReplication(await session.current.request('replicaStatus')))}>{t('Verificar sincronização dos peers','Check peer synchronization')}</button>}
  {replication&&<div role="status"><h3>{t('Sincronização P2P','P2P synchronization')}</h3>{!replication.enabled?<p>{t('Este nó ainda não tem vizinhos de replicação configurados.','This node has no replication neighbours configured yet.')}</p>:replication.peers.map(peer=><div key={peer.nodeId}><p>{peer.url} · {peer.online===true?(peer.pending?t('Ligado · sincronização pendente','Connected · synchronization pending'):t('Versões alinhadas na última verificação','Versions aligned at last check')):t('A aguardar ligação','Waiting for connection')}</p><details><summary>{t('Detalhes da sincronização','Synchronization details')}</summary><pre>{JSON.stringify({nodeId:peer.nodeId,checkedAt:peer.checkedAt,cells:peer.cells,publications:peer.publications,heads:peer.heads,remoteBehind:peer.remoteBehind,outgoingMissing:peer.outgoingMissing,errors:peer.errors},null,2)}</pre></details></div>)}{replication.conflicts?.length>0&&<p className="operation-error">{t('Foi detetado um conflito entre versões assinadas. A resolução do endereço afetado está bloqueada.','A conflict between signed versions was detected. Resolution of the affected address is blocked.')}</p>}</div>}

  {privateLinked&&<p>{t('Armazenamento usado no nó','Node storage used')}: {(hello.usedBytes/1024**2).toFixed(1)} / {(hello.quotaBytes/1024**2).toFixed(0)} MiB · {t('A codificação pode ocupar até 3× o tamanho do ficheiro.','Encoding can use up to 3× the file size.')}</p>}
  {privateLinked&&<div className="peer-identity"><strong>{t('Identidade do nó','Node identity')}</strong><code>{hello.nodeId}</code><p>{t('Confere esta identidade com o operador antes da primeira aprovação. Uma identidade já guardada tem de corresponder nas próximas ligações.','Check this identity with the operator before the first approval. A saved identity must match on later connections.')}</p>{!trusted?<button type="button" disabled={busy} onClick={trust}>{t('Aprovar esta identidade','Approve this identity')}</button>:<span className="status-badge">{t('Identidade verificada','Identity verified')}</span>}</div>}
  {privateLinked&&trusted&&!authenticated&&network==='testnet-10'&&<UploadAccess privateOnly busy={busy} token={token} setToken={setToken} onPrivate={()=>run(authenticate)} relay={Boolean(session.current?.relay)}/>}
  {privateLinked&&authenticated&&<p role="status">{t('Nó autorizado. Podes publicar em Deploy ou retomar os registos em Ficheiros.','Node authorised. Publish in Deploy or resume records in Files.')}</p>}
 </section>;
 const diagnostics=<div className="node-diagnostics">
  <button type="button" disabled={busy} onClick={()=>run(async()=>setRpcStatus(await rpc('status')))}>{t('Verificar RPC Kaspa','Check Kaspa RPC')}</button>
  {rpcStatus&&<p role="status">{rpcStatus.networkId} · RPC {rpcStatus.isSynced?'✓':'—'} · {rpcStatus.url}</p>}
  <details><summary>{t('Diagnóstico do browser','Browser diagnostic')}</summary><p>{t('Verifica o worker com bytes de diagnóstico, sem ficheiros pessoais, carteira, uploads ou pagamentos.','Checks the worker with diagnostic bytes, without personal files, a wallet, uploads or payments.')}</p><button type="button" disabled={busy} onClick={()=>run(async()=>{await checkBrowserCodec(coder());setNotice(t('Motor do browser verificado: fatiamento, hashes e reconstrução por paridade passaram.','Browser engine verified: slicing, hashing and parity reconstruction passed.'));})}>{t('Verificar motor do browser','Check browser engine')}</button></details>
  <details><summary>{t('RPC personalizado (opcional)','Custom RPC (optional)')}</summary><label>{t('URL wRPC seguro','Secure wRPC URL')}<input type="url" value={rpcUrl} placeholder="wss://…" disabled={busy} onChange={event=>{setRpcUrl(event.target.value);setRpcStatus(null);}}/></label><p>{t('Em branco, usa o relay same-site em rpc.kaspacell.cloud e, como reserva, a descoberta oficial e um endpoint público de Testnet-10. A rede e a sincronização são verificadas antes de aceitar a ligação.','When empty, uses the same-site relay at rpc.kaspacell.cloud and, as fallback, official discovery and a public Testnet-10 endpoint. Network and sync are checked before accepting the connection.')}</p></details>

 </div>;
 const nodeTools=<section className="surface peer-panel">
  <div className="peer-actions"><button type="button" disabled={busy} onClick={onDeploy}>{t('Ir para Deploy','Go to Deploy')}</button><button type="button" disabled={busy} onClick={onLibrary}>{t('Ver Ficheiros','View Files')}</button></div>
  {trusted&&<div className="peer-retrieve"><h3>{t('Reconstruir do nó','Reconstruct from node')}</h3><label>Manifest hash<input value={openId} disabled={busy} onChange={event=>setOpenId(event.target.value)}/></label><button type="button" disabled={busy||!isDigest(openId.trim())} onClick={()=>run(inspect)}>{t('Abrir explorador','Open explorer')}</button>{listing&&<div><h4>{listing.name}</h4>{listingLink&&<p><a className="app-link" href={listingLink} target="_blank" rel="noopener noreferrer">{t('Abrir conteúdo no visualizador P2P →','Open content in P2P viewer →')}</a></p>}{viewerError&&<p role="note">{t('Para abrir sites, configura a origem separada do visualizador. O download continua disponível.','Configure the separate viewer origin to open websites. Downloads remain available.')} ({viewerError})</p>}{listing.manifest.files.map((entry,index)=><div className="peer-file" key={entry.name}><span>{entry.name} · {entry.length.toLocaleString(language)} bytes</span><button type="button" disabled={busy} onClick={()=>run(()=>download(entry,index))}>{t('Descarregar','Download')}</button></div>)}</div>}</div>}
  {listing&&hello&&<PeerCopyStatus report={copyReports[hello.nodeId+listing.id]} now={copyClock} busy={busy} onCheck={()=>run(()=>checkCopies({id:listing.id,nodeId:hello.nodeId,url:session.current.url,network,transactionId:listing.transactionId}))}/>}
 </section>;
 const scopedRecords=walletRecords(wallet?.network&&wallet.network!==network?readJournal(localStorage,wallet.network):records,wallet).filter(record=>!publicMode||publicPeerRecord(record));
 const latest=latestRecords(scopedRecords),appRecords=latest.filter(record=>recordKind(record)==='app'),fileRecords=latest.filter(record=>recordKind(record)==='files');
 const vaultRecords=scopedRecords.filter(record=>record.kind==='vault'&&record.author===wallet?.publicKey);
 async function fetchPeerVault(id,signal){
  const record=vaultRecords.find(item=>item.id===id&&item.state==='CONFIRMED');
  if(!record)throw Error('VAULT_RECORD_NOT_FOUND');
  return readPeerRecord(record,async peer=>{
   let bundle,offset=0;
   signal.throwIfAborted();
   const cancel=()=>peer.close();
   signal.addEventListener('abort',cancel,{once:true});
   try{
    await retrieveFile({peers:[peer],worker:coder(),id,signal,
     onManifest:manifest=>{
      if(manifest.mode!=='vault'||manifest.author_pubkey!==record.author)throw Error('INVALID_VAULT_MANIFEST');
      bundle=new Uint8Array(manifest.files[0].length);
     },
     write:bytes=>{bundle.set(bytes,offset);offset+=bytes.length;}});
    return bundle;
   }finally{signal.removeEventListener('abort',cancel);}
  });
 }
 async function prepareVault(file,owner,privateName){
  if(operation.current)throw Error('OPERATION_IN_PROGRESS');
  operation.current=true;setBusy(true);setMessage('');
  try{await prepare({file,owner,privateName});setVaultFile(null);}
  catch(error){throw Error(peerError(error.message,t));}
  finally{operation.current=false;setBusy(false);}
 }
 useEffect(()=>{window.dispatchEvent(new CustomEvent('cellcloud:peer-count',{detail:{apps:appRecords.length,files:fileRecords.length,stable:latest.filter(record=>Boolean(record.application)).length}}));},[appRecords.length,fileRecords.length,wallet?.address,wallet?.network]);
 const selectedPlan=file?recommendedTier(file.size):null;
 const feedback=<>{message&&<p role="alert" className="operation-error">{message}</p>}{notice&&<p role="status">{notice}</p>}{busy&&!progress&&<p role="status">{t('A concluir este passo…','Completing this step…')}</p>}</>;
 const preparingCheckout=accountMatches&&CHECKOUT_STAGES.includes(stage);
 const continueDeploy=preparingCheckout&&<button type="button" disabled={busy} onClick={()=>{checkoutWanted.current=true;modal.current.showModal();}}>{t('Continuar este deploy','Continue this deploy')}</button>;
 const DestinationIcon=destination==='apps'?FileCode:FileArchive;
 const deployPaymentContext=paymentContext('testnet-10');
 const {compatible:storageNodes,unavailable:unavailableStorageNodes}=splitDeployNodes(deployNodes,deployPaymentContext);
 const selectedStorageNodes=deploySelection.map(id=>storageNodes.find(node=>node.nodeId===id)).filter(Boolean);
 const storageHint={
  brave:[t('O Brave pode estar a bloquear os nós.','Brave may be blocking the nodes.'),t('Abre o ícone Shields na barra de endereço e escolhe Shields Down para kaspacell.cloud. Recarrega e verifica outra vez.','Open the Shields icon in the address bar and choose Shields Down for kaspacell.cloud. Reload and check again.')],
  firefox:[t('O Firefox pode estar a bloquear ligações entre sites.','Firefox may be blocking cross-site connections.'),t('Em Definições, Privacidade, usa a proteção padrão ou desativa a proteção melhorada para kaspacell.cloud. Extensões como uBlock Origin também podem bloquear o WSS.','In Settings, Privacy, use standard protection or turn off enhanced tracking protection for kaspacell.cloud. Extensions such as uBlock Origin can also block the WSS.')],
  safari:[t('O Safari pode estar a bloquear rastreio entre sites.','Safari may be blocking cross-site tracking.'),t('Desativa Impedir rastreio entre sites para kaspacell.cloud e recarrega. Bloqueadores de conteúdo também podem interferir.','Turn off Prevent Cross-Site Tracking for kaspacell.cloud and reload. Content blockers can also interfere.')],
  edge:[t('O Edge pode estar a bloquear a ligação.','Edge may be blocking the connection.'),t('Em Privacidade, pesquisa e serviços, usa o nível Equilibrado para kaspacell.cloud ou desativa a prevenção de rastreio neste site.','In Privacy, search and services, use Balanced for kaspacell.cloud or turn off tracking prevention for this site.')],
  opera:[t('O Opera pode estar a bloquear a ligação.','Opera may be blocking the connection.'),t('Desativa bloqueadores de conteúdo e VPN para kaspacell.cloud e recarrega.','Turn off content blockers and VPN for kaspacell.cloud and reload.')],
  samsung:[t('O browser Samsung pode estar a bloquear a ligação.','Samsung Internet may be blocking the connection.'),t('Desativa bloqueadores de conteúdo para kaspacell.cloud e recarrega.','Turn off content blockers for kaspacell.cloud and reload.')],
  chrome:[t('Não foi possível verificar os nós neste browser.','Could not verify the nodes in this browser.'),t('Desativa bloqueadores de conteúdo e VPN para kaspacell.cloud, confirma a rede e recarrega. Se continuar, tenta noutra rede ou browser.','Turn off content blockers and VPN for kaspacell.cloud, check the network and reload. If it persists, try another network or browser.')]
 }[browser]||[t('Não foi possível verificar os nós neste browser.','Could not verify the nodes in this browser.'),t('Desativa bloqueadores de conteúdo e VPN para kaspacell.cloud, confirma a rede e recarrega. Se continuar, tenta noutra rede ou browser.','Turn off content blockers and VPN for kaspacell.cloud, check the network and reload. If it persists, try another network or browser.')];
 function chooseAutomatic(){setDeploySelection([]);try{localStorage.setItem('cellcloud-deploy-nodes','[]');}catch{}}
 function checkStorageNodes(){setNodeNetwork(prior=>({...prior,checking:true}));window.dispatchEvent(new CustomEvent('cellcloud:check-nodes'));}
 const deploy=destination==='vaults'?<div className="workspace-layout">
  <div className="deploy-workspace-grid">
  <div className="deploy-file-column">
  <section className="surface workspace-panel deploy-form">
  <div className="workspace-title"><span className="node-setup-symbol"><FileLock2 size={20} aria-hidden="true"/></span><h2>{t('Guardar num cofre','Save to a vault')}</h2></div>
  <p>{t('Piloto Testnet-10. Usa um ficheiro de teste. O nó guarda apenas o envelope cifrado.','Testnet-10 pilot. Use a test file. The node stores only the encrypted envelope.')}</p>
  <label>{t('Nome privado','Private name')}<input value={vaultName} maxLength={80} disabled={disabled||vaultPreparing} onChange={event=>setVaultName(event.target.value)}/></label>
  <DeployFilePicker file={vaultFile} disabled={disabled||vaultPreparing} onFile={setVaultFile}/>
  </section>

  </div>
  <VaultPanel createOnly peerCreation wallet={wallet} connection={connection} creationFile={vaultFile} creationName={vaultName} canPublish={!disabled&&!tracking.checking} onPublish={prepareVault} onBusyChange={setVaultPreparing}/>
  </div>
  {continueDeploy&&<div className="surface workspace-panel">{continueDeploy}</div>}
  {feedback}
 </div>:<div className="workspace-layout">
  {preferredNode?.owner===walletAddress&&preferredNode&&!updateTarget&&<div className="access-note"><div><strong>{t('Destino nesta sessão','Destination for this session')} · {preferredNode.name}</strong><p>{t('Os novos deploys usam este nó. Se estiver indisponível, a app espera que escolhas outro.','New deployments use this node. If it is unavailable, choose another node to continue.')}</p></div><button type="button" disabled={busy||Boolean(journal.current)} onClick={()=>{setPreferredNode(null);resetConnection(true);}}>{t('Usar seleção automática','Use automatic selection')}</button></div>}
  <div className="deploy-workspace-grid">
  <div className="deploy-file-column">
  <section className="surface workspace-panel deploy-form">
  <div className="workspace-title"><span className="node-setup-symbol"><DestinationIcon size={20} aria-hidden="true"/></span><h2>{destination==='apps'?t('Pacote da app','App package'):t('Ficheiro para publicar','File to publish')}</h2></div>
  <p>{t('O ficheiro completo ficará acessível a quem tiver o link. Confirma que o pacote pode ser partilhado.','Anyone with the link can download the entire file. Check that the package can be shared.')}</p>
  {updateTarget&&<div className="surface"><h3>UPDATE · {updateTarget.name}</h3><p>{t('O link mantém-se. A nova versão só fica ativa depois do pagamento confirmado e da autorização do autor.','The link stays the same. The new version becomes active only after confirmed payment and author authorization.')}</p><button type="button" disabled={busy} onClick={()=>startNew(destination)}>{t('Sair do UPDATE','Leave UPDATE')}</button></div>}
  <label>{t('Nome da publicação','Publication name')}<input value={name} maxLength={80} disabled={disabled||Boolean(updateTarget)} onChange={event=>setName(event.target.value)}/></label>
  <DeployFilePicker file={file} disabled={disabled} onFile={selected=>{setFile(selected);setPublication(null);setPayment(null);setReceipt(null);setStage('idle');setProgress(null);setMessage('');setNotice('');signed.current=null;if(!name)setName(selected.name);}}/>
  {file&&<PackageInspection inspection={inspected} error={inspectionError} destination={destination} accepted={inspectionAccepted} onAccept={setInspectionAccepted} onApps={()=>onDeploy('apps')}/>}
  </section>
  <WorkspaceCard icon={Info} title={t('Sites e versões','Websites and versions')}>
   <p>{t('Um ZIP com index.html na raiz abre como site. A visualização suporta até 1.000 entradas, 500 MiB descomprimidos e 64 MiB por recurso. A autorização do autor ativa o link estável para gerir versões. O backend deve estar acessível separadamente.','A ZIP with a root index.html opens as a website. The viewer supports up to 1,000 entries, 500 MiB expanded and 64 MiB per resource. Author approval activates the stable link for version management. The backend must be accessible separately.')}</p>
  </WorkspaceCard>
  <WorkspaceCard icon={ReceiptText} title={t('Preços e limites','Prices and limits')}>
   {!updateTarget&&<div className="peer-plan-grid">{['MICRO','STANDARD','HEAVY'].map(tier=><article key={tier} className={selectedPlan===tier?'peer-plan selected':'peer-plan'}><strong>{tier}</strong><span>≤ {TIER_LIMITS[tier]/1048576} MiB</span><b>{deploymentPrice(tier)} tKAS</b></article>)}</div>}
   <p>{updateTarget?t('UPDATE: 10 tKAS até 100 MiB; 50 até 500 MiB; 100 até 1 GiB; 150 até 2 GiB; +50 por GiB adicional até 5 GiB. Taxa de rede à parte.','UPDATE: 10 tKAS up to 100 MiB; 50 up to 500 MiB; 100 up to 1 GiB; 150 up to 2 GiB; +50 per additional GiB up to 5 GiB. Network fee is separate.'):t('O plano é automático. Acima de 500 MiB: 500 tKAS até 1 GiB; 800 até 2 GiB; +200 por GiB adicional até 5 GiB. Taxa de rede à parte. Divisão: 90% pool / 10% plataforma.','The tier is automatic. Above 500 MiB: 500 tKAS up to 1 GiB; 800 up to 2 GiB; +200 per additional GiB up to 5 GiB. Network fee is separate. Split: 90% pool / 10% platform.')}</p>
  </WorkspaceCard>
  </div>
  <div className="deploy-review-column">
  <section className="surface workspace-panel deploy-form">
  <div className="workspace-title"><span className="node-setup-symbol"><ReceiptText size={20} aria-hidden="true"/></span><h2>{t('Rever publicação','Review publication')}</h2></div>
  {file?<p role="status">{selectedPlan?`${updateTarget?'UPDATE':selectedPlan} · ${formatBytes(file.size)} · ${updateTarget?updatePrice(file.size):deploymentPrice(selectedPlan,file.size)} tKAS`:t('O ficheiro ultrapassa o máximo de 5 GiB.','The file exceeds the 5 GiB maximum.')}</p>:<p>{t('Escolhe um ficheiro para calcular o preço. A taxa da rede é mostrada antes de assinares.','Choose a file to calculate the price. The network fee is shown before you sign.')}</p>}
  {!wallet&&<WalletAction/>}
  <button className="primary" type="button" disabled={disabled||!file||!selectedPlan||!name.trim()||!packageCanPublish(inspected,destination,inspectionAccepted)||wallet?.network!=='testnet-10'||!wallet?.signingSupported} onClick={()=>run(prepare)}>{updateTarget?t('Preparar UPDATE e rever pagamento','Prepare UPDATE and review payment'):destination==='apps'?t('Preparar app e rever pagamento','Prepare app and review payment'):t('Preparar deploy e rever pagamento','Prepare deploy and review payment')}</button>
  {progress&&<div role="status"><progress value={progress.done} max={Math.max(1,progress.total)}/><span>{Math.floor(100*progress.done/Math.max(1,progress.total))}% · {progress.phase}</span></div>}
  {continueDeploy}
  {feedback}
  </section>
  <WorkspaceCard icon={HardDrive} title={t('Armazenamento','Storage')} open className="deploy-storage-card" description={authenticated?t('Ligação pronta','Connection ready'):t('Ligação automática ao continuar','Connects automatically when you continue')}>
   <p>{authenticated?t('A sessão é reutilizada enquanto estiver válida.','Your session is reused while valid.'):t('A carteira só pede autorização de armazenamento se faltar. O pagamento é revisto numa etapa separada.','Your wallet requests storage authorization only when needed. Payment is reviewed in a separate step.')}</p>
   {publicMode&&<div className="node-picker">
    <div className="node-picker-mode">
     <div><strong>{selectedStorageNodes.length?t('Seleção manual','Manual selection'):t('Seleção automática','Automatic selection')}</strong><small>{selectedStorageNodes.length?t('O primeiro nó é o principal.','The first node is the primary.'):t('A app escolhe 1 a 3 nós compatíveis.','The app chooses 1 to 3 compatible nodes.')}</small></div>
     {selectedStorageNodes.length>0&&<button type="button" onClick={chooseAutomatic}>{t('Usar automático','Use automatic')}</button>}
    </div>
    <strong>{t('Nós de armazenamento','Storage nodes')}</strong>
    {storageNodes.map(node=>{const index=selectedStorageNodes.findIndex(item=>item.nodeId===node.nodeId);return <label className="wallet-confirm" key={node.nodeId}><input type="checkbox" checked={index>=0} onChange={event=>{const enabled=event.target.checked;setDeploySelection(previous=>{const next=(enabled?[...previous.filter(id=>id!==node.nodeId),node.nodeId]:previous.filter(id=>id!==node.nodeId)).slice(0,3);try{localStorage.setItem('cellcloud-deploy-nodes',JSON.stringify(next));}catch{}return next;});}}/>{index>=0?(index+1)+'. ':''}{node.name}{Number.isSafeInteger(node.uptimeMs)?' · '+peerUptime(node.uptimeMs):''}{node.nodeId===session.current?.hello?.nodeId?' · ligado':''}</label>;})}
    {!storageNodes.length&&<p className="node-picker-empty" role="status">{nodeNetwork?.checking||!nodeNetwork?t('A verificar os nós de armazenamento…','Checking storage nodes…'):t('Nenhum nó compatível verificado neste browser.','No compatible node verified in this browser.')}</p>}
    {!storageNodes.length&&nodeNetwork&&!nodeNetwork.checking&&<div className="access-note node-picker-hint" role="alert"><div><strong>{storageHint[0]}</strong><p>{storageHint[1]}</p></div><button type="button" className="secondary" onClick={checkStorageNodes}>{t('Verificar nós agora','Check nodes now')}</button></div>}
    {unavailableStorageNodes.length>0&&<details className="node-picker-more"><summary>{t('Outros nós conhecidos','Other known nodes')} ({unavailableStorageNodes.length})</summary><ul className="node-picker-unavailable">{unavailableStorageNodes.map(node=><li key={node.nodeId}><strong>{node.name}</strong><span>{t('não verificado ou incompatível','not verified or incompatible')}</span></li>)}</ul></details>}
    <small className="muted">{storageNodes.length?t('Escolhe 1 a 3 nós. O primeiro é o principal. Sem seleção, a app escolhe automaticamente.','Select 1 to 3 nodes. The first is the primary. With no selection, the app chooses automatically.'):t('O deploy precisa de pelo menos um nó verificado com o mesmo contexto de pagamento.','Deploy needs at least one verified node with the same payment context.')}</small>
   </div>}
   {publicMode&&<small className="muted">{t('Só são usados nós com o mesmo contexto de pagamento.','Only nodes with the same payment context are used.')}</small>}
   <button type="button" disabled={busy} onClick={()=>window.dispatchEvent(new CustomEvent('cellcloud:go',{detail:{page:'nodes'}}))}>{t('Ver nós','View nodes')} →</button>
  </WorkspaceCard>
  </div></div>

  {(destination==='apps'?appRecords:fileRecords).some(publicationIncomplete)&&<button type="button" disabled={busy} onClick={()=>onLibrary(destination)}>{destination==='apps'?t('Retomar pendentes em Apps','Resume pending items in Apps'):t('Retomar pendentes em Ficheiros','Resume pending items in Files')}</button>}
 </div>;
 const checkout=<div className="operations"><PeerCheckout dialogRef={modal} stage={stage} busy={busy} name={name} publication={publication} summary={summary} payment={payment} receipt={receipt} record={journal.current} headReview={headReview} wallet={wallet} sendApproved={sendApproved} tracking={tracking} websiteLink={websiteLink} canSubmitShowcase={canSubmitShowcase} onShowcase={()=>run(()=>submitShowcase(journal.current,websiteLink))} link={link} viewerError={viewerError} copyReport={journal.current&&copyReports[journal.current.nodeId+journal.current.id]} now={copyClock} message={message}
  onClose={()=>{checkoutWanted.current=false;modal.current.close();}} onLater={()=>{checkoutWanted.current=false;modal.current.close();onLibrary(recordDestination(journal.current||{}));}}
  onSignaturePage={()=>{setMessage('');setStage('signature');}} onReview={()=>{setMessage('');setStage('review');}} onSign={()=>run(sign)} onRefresh={()=>run(()=>reviewPublication())} onSendApproved={setSendApproved} onSend={()=>run(send)} onCheck={()=>run(async()=>{await ensureUploadAccess();await check();})} onReconnect={()=>run(()=>openRecord(journal.current))}
  onPrepareOwnership={()=>run(prepareOwnership)} onAuthorize={()=>run(authorizeHead)} onBackToPayment={()=>{setMessage('');setHeadReview(null);setStage('paid');}}
  onCopy={value=>run(()=>typeof value==='string'?copyPublicationLink(value,journal.current?.kind):navigator.clipboard.writeText(JSON.stringify({name,manifestId:publication.id,merkleRoot:summary.merkleRoot,transactionId:receipt?.transactionId,treasury:payment.plan.treasuryAddress,pool:payment.plan.poolAddress},null,2)))} onCopies={()=>run(()=>checkCopies(journal.current))}/></div>;
 const libraryProps={wallet,busy:busy||Boolean(tracking.checking),copyReports,retentionReports,porReports,now:copyClock,onResume:record=>run(()=>openRecord(record)),onUpdate:record=>run(()=>startUpdate(record)),onVersions:record=>run(()=>openVersions(record)),onCopies:record=>run(()=>checkCopies(record)),onRetention:record=>run(()=>checkRetentionFor(record)),onPor:record=>run(()=>checkPorFor(record)),onShowcase:submitShowcase};
 return <>{createPortal(<div className="operations">
  <CommunityNodes busy={busy} onProfiles={setDeployNodes} showMailAvailability={publicMode&&page==='nodes'}>
   <PrivateNodeCard local={!publicMode} wallet={wallet} connected={privateLinked&&trusted&&authenticated} resumePending={pendingResume?.address===walletAddress}>
    {initial.mainnetRequested&&<div className="access-note" role="status"><strong>{t('Mainnet não está ativada.','Mainnet is not enabled.')}</strong> {t('Esta app mantém a ligação em Testnet-10. Pagamentos e publicações mainnet continuam bloqueados.','This app keeps the connection on Testnet-10. Mainnet payments and publications remain blocked.')}</div>}
    {nodeSettings}
   </PrivateNodeCard>
  </CommunityNodes>
  {page==='nodes'&&feedback}
  <NodeCard title={t('Diagnóstico','Diagnostics')} description={t('Verifica a ligação, o navegador e a sincronização.','Check the connection, browser and synchronization.')}>
   {privateLinked&&<PeerNetworkStatus hello={hello} url={session.current.url} config={config} approved={localApproved} busy={busy}/>}
   <PeerOperatorTools hello={privateLinked?hello:null} url={privateLinked?session.current.url:undefined} busy={busy}/>
   {diagnostics}
   {privateLinked&&nodeTools}
  </NodeCard>
 </div>,document.getElementById('operations-peer-nodes'))}{createPortal(page==='receipts'?<div className="operations"><PeerHistory records={scopedRecords.filter(record=>record.kind!=='vault')} wallet={wallet} busy={busy||Boolean(tracking.checking)} onResume={record=>run(()=>openRecord(record))}/></div>:null,document.getElementById('operations-peer-history'))}{createPortal(deployVisible?<div className="operations">{deploy}</div>:null,document.getElementById('operations-peer-deploy'))}{createPortal(<div className="operations"><PeerLibrary {...libraryProps} records={fileRecords} onNew={()=>startNew('files')}/></div>,document.getElementById('operations-peer-library'))}{createPortal(<div className="operations"><PeerLibrary {...libraryProps} kind="app" records={appRecords} onNew={()=>startNew('apps')}/></div>,document.getElementById('operations-peer-apps'))}{publicMode&&page==='vaults'&&createPortal(<div className="operations"><VaultPanel onCreate={()=>startNew('vaults')} createDisabled={busy||Boolean(tracking.checking)} wallet={wallet} connection={connection} peerVaults={vaultRecords.filter(record=>record.state==='CONFIRMED').map(record=>({...record,mode:'vault',author_pubkey:record.author}))} pendingDrafts={vaultRecords.filter(publicationIncomplete)} onResume={record=>run(()=>openRecord(record))} fetchBytes={fetchPeerVault}/></div>,document.getElementById('operations-vaults'))}{createPortal(<>{checkout}<PeerVersions value={versions} busy={busy} message={message} onClose={()=>setVersions(null)} onBack={()=>setVersions({...versions,review:null})} onPrepare={target=>run(()=>prepareRollback(target))} onSign={()=>run(signRollback)}/></>,document.getElementById('operations-peer-dialog'))}</>;
}
