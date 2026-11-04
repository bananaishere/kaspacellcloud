import {useContext,useEffect,useRef,useState} from 'react';
import {uiReact as React,LanguageContext} from './ui-language.jsx';
import {PeerClient,WorkerClient,savedPeers,rememberPeer} from './peer-client.js';
import {BrowserKaspaClient} from './peer-kaspa.js';
import {transferFile,retrieveFile,checkBrowserCodec} from './peer-transfer.js';
import {validateManifest} from '../protocol/manifest.js';
import {verifyPaymentReview} from './wallet-verifier.js';
import {isDigest} from '../protocol/integrity.js';
import {viewerLink} from '../viewer/policy.js';

const money=value=>{const n=BigInt(value),fraction=(n%100000000n).toString().padStart(8,'0').replace(/0+$/,'');return String(n/100000000n)+(fraction?'.'+fraction:'')+' tKAS';};
const journalKey=network=>'cellcloud-peer-receipts-v1:'+network;
function readJournal(network){try{const data=JSON.parse(localStorage.getItem(journalKey(network))||'[]');return Array.isArray(data)?data.filter(r=>isDigest(r.id)&&isDigest(r.nodeId)&&typeof r.name==='string'&&typeof r.address==='string').slice(0,8):[];}catch{return [];}}
function writeJournal(network,item){const list=readJournal(network).filter(r=>r.id!==item.id||r.nodeId!==item.nodeId);localStorage.setItem(journalKey(network),JSON.stringify([item,...list].slice(0,8)));return [item,...list].slice(0,8);}
function contentLink({id,name,url,nodeId,network}){
 const link=new URL(location.pathname,location.origin);link.hash='nodes';link.search=new URLSearchParams({peer:url,pin:nodeId,manifest:id,name,network}).toString();return link.href;
}
const initialLink=()=>{const args=new URLSearchParams(location.search);return {url:args.get('peer')||'ws://127.0.0.1:6091/peer',pin:args.get('pin')||'',manifest:args.get('manifest')||'',network:args.get('network')==='mainnet'?'mainnet':'testnet-10'};};

export function PeerPanel({wallet,connection}){
 const language=useContext(LanguageContext),t=(pt,en)=>language==='en'?en:pt;
 const [notice,setNotice]=useState('');
 const [initial]=useState(initialLink),[network,setNetwork]=useState(initial.network),[url,setUrl]=useState(initial.url),[hello,setHello]=useState(null),[trusted,setTrusted]=useState(false),[authenticated,setAuthenticated]=useState(false),[token,setToken]=useState(''),[known,setKnown]=useState(()=>savedPeers(localStorage,initial.network));
 const [busy,setBusy]=useState(false),[message,setMessage]=useState(''),[rpcStatus,setRpcStatus]=useState(null),[rpcUrl,setRpcUrl]=useState(''),[progress,setProgress]=useState(null),[name,setName]=useState(''),[file,setFile]=useState(null),[publication,setPublication]=useState(null),[payment,setPayment]=useState(null),[stage,setStage]=useState('idle'),[sendApproved,setSendApproved]=useState(false),[receipt,setReceipt]=useState(null),[records,setRecords]=useState(()=>readJournal(initial.network)),[openId,setOpenId]=useState(initial.manifest),[listing,setListing]=useState(null),[link,setLink]=useState('');
 const session=useRef(null),codec=useRef(null),kaspa=useRef(null),operation=useRef(false),signed=useRef(null),journal=useRef(null),modal=useRef(null),mounted=useRef(true);
 const coder=()=>{if(!codec.current||codec.current.closed)codec.current=new WorkerClient('/peer-worker.js');return codec.current;};
 const rpc=(operation,args=[])=>{if(!kaspa.current||kaspa.current.closed)kaspa.current=new BrowserKaspaClient();return kaspa.current.call(operation,{network,url:rpcUrl,args});};
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;session.current?.close();codec.current?.close();kaspa.current?.close();};},[]);
 useEffect(()=>{if(modal.current){if(['review','signed','pending','done'].includes(stage)){if(!modal.current.open)modal.current.showModal();}else if(modal.current.open)modal.current.close();}},[stage]);
 async function run(action){if(operation.current)return;operation.current=true;setBusy(true);setMessage('');setNotice('');try{await action();}catch(error){if(mounted.current)setMessage(error.code===4001?t('Pedido recusado. Nenhum envio foi iniciado.','Request declined. Nothing was submitted.'):error.message||String(error));}finally{operation.current=false;if(mounted.current)setBusy(false);}}
 function resetConnection(){session.current?.close();session.current=null;setHello(null);setTrusted(false);setAuthenticated(false);setToken('');setPublication(null);setPayment(null);setReceipt(null);setListing(null);setLink('');setStage('idle');signed.current=null;journal.current=null;}
 function selectNetwork(value){resetConnection();kaspa.current?.close();kaspa.current=null;setRpcStatus(null);setNetwork(value);setKnown(savedPeers(localStorage,value));setRecords(readJournal(value));setProgress(null);}
 async function connect(){
  resetConnection();
  const saved=known.find(p=>p.url===url),pin=saved?.nodeId||(url===initial.url?initial.pin:'');
  const peer=new PeerClient({url,network,pin,secureContext:location.protocol==='https:',timeoutMs:120000});
  try{const info=await peer.connect();session.current=peer;setHello(info);setTrusted(peer.trusted);}catch(error){peer.close();throw error;}
 }
 function trust(){session.current.trust(hello.nodeId);rememberPeer(localStorage,network,{url:session.current.url,nodeId:hello.nodeId});setKnown(savedPeers(localStorage,network));setTrusted(true);}
 async function authenticate(){await session.current.request('auth',{token});setToken('');setAuthenticated(true);}
 function remember(update={}){
  const item={...journal.current,...update};journal.current=item;setRecords(writeJournal(network,item));return item;
 }
 async function prepare(){
  if(!file||!name.trim()||!authenticated||!session.current?.trusted)throw Error(t('Escolhe o ficheiro e liga um nó autorizado.','Choose a file and connect an authorised node.'));
  const account=await connection.current?.current();if(account?.network!=='testnet-10'||!account.publicKey)throw Error(t('Liga a carteira em Testnet-10 no botão do topo.','Connect your Testnet-10 wallet using the top button.'));
  setPayment(null);setReceipt(null);setSendApproved(false);signed.current=null;setStage('analyse');
  const result=await coder().call('analyse',{files:[file],author:account.publicKey},setProgress);setPublication(result);
  const record={id:result.id,name:name.trim(),address:account.address,url:session.current.url,nodeId:hello.nodeId,network,submitted:false,createdAt:Date.now()};journal.current=record;remember();
  setStage('transfer');await transferFile({peer:session.current,worker:coder(),file,publication:result,name:record.name,address:account.address,progress:setProgress});
  // Prepare only after durable cell acknowledgements, so a large transfer cannot
  // exhaust the wallet review's two-minute validity window.
  const current=await connection.current.current();if(current.address!==account.address||current.network!==network)throw Error('WALLET_CHANGED');
  const review=await rpc('prepare',[{address:account.address,manifestId:result.id,sizeBytes:result.sizeBytes}]);verifyPaymentReview(review.plan,review.expected);
  await session.current.request('review',{id:result.id,...review});setPayment(review);setStage('review');setProgress(null);
 }
 async function sign(){
  verifyPaymentReview(payment.plan,payment.expected);
  const result=signed.current?{signedJson:signed.current}:await connection.current.signReview(payment.plan,payment.expected,{approved:true});signed.current=result.signedJson;
  await rpc('validate',[payment.plan,payment.expected,result.signedJson]);
  const authorization=await session.current.request('authorize',{id:publication.id,...payment,signedJson:result.signedJson});
  remember({transactionId:authorization.transactionId});setReceipt(authorization);setSendApproved(false);setStage('signed');
 }
 async function send(){
  if(!sendApproved||!signed.current)throw Error('EXPLICIT_TESTNET_SEND_REQUIRED');
  const account=await connection.current.current();if(account.address!==journal.current.address||account.network!==network)throw Error('WALLET_CHANGED');
  // Persist the send intent BEFORE calling wRPC. A timeout/reload must only
  // resume tracking, never automatically submit a second transaction.
  await rpc('validate',[payment.plan,payment.expected,signed.current]);
  await session.current.request('beginSend',{manifestId:publication.id});
  remember({submitted:true,submittedAt:Date.now()});setStage('pending');
  await rpc('submit',[signed.current,{approved:true}]);await check();
 }
 async function check(){
  const id=journal.current?.id;if(!id)throw Error('RECEIPT_REQUIRED');
  const result=await session.current.request('confirm',{manifestId:id});setReceipt(result);remember({state:result.state,transactionId:result.transactionId});
  if(result.state==='CONFIRMED'){
   const opened=contentLink(journal.current);setLink(opened);setOpenId(id);setStage('done');
  }else setStage('pending');
 }
 async function resume(record){
  if(!authenticated||session.current?.hello?.nodeId!==record.nodeId||session.current.network!==record.network)throw Error(t('Liga primeiro o nó deste registo e autoriza o acesso.','Connect this record’s node and authorise access first.'));
  const restored=await session.current.request('resume',{manifestId:record.id});validateManifest(restored.manifest,record.id);journal.current=record;
  setName(restored.name);setPublication({id:record.id,manifest:restored.manifest,...validateManifest(restored.manifest,record.id)});setReceipt(restored);setPayment(restored.plan?{plan:restored.plan,expected:restored.expected}:null);signed.current=restored.signedJson;
  if(restored.state==='STAGED'){setStage('idle');setNotice(t('O upload pode ser retomado: seleciona o mesmo ficheiro e usa “Preparar deploy P2P”. Não houve pagamento.','Resume the upload by selecting the same file and choosing “Prepare P2P deploy”. No payment was made.'));}
  else if(restored.state==='SIGNED'&&!restored.submissionIntentAt){setSendApproved(false);setStage('signed');}
  else {setStage('pending');await check();}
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
 let websiteLink='',viewerError='';
 const viewerPublication=listing||(receipt?.state==='CONFIRMED'&&publication?{id:publication.id,name}:null);
 if(viewerPublication){try{websiteLink=viewerLink({base:window.CELLCLOUD_CONFIG?.viewerBase,appOrigin:location.origin,network,id:viewerPublication.id,name:viewerPublication.name,peers:[{url:session.current.url,nodeId:hello.nodeId}],language});}catch(error){viewerError=error.message;}}
 return <section className="surface peer-panel" aria-labelledby="peer-heading">
  <div className="page-heading"><div><span className="status-badge">P2P · WebSocket</span><h2 id="peer-heading">{t('Ligação direta ao nó','Direct node connection')}</h2><p>{t('Este percurso envia células pelo browser, sem usar a API do laboratório. Os pagamentos continuam apenas em Testnet-10.','This path sends cells from your browser, without the lab API. Payments remain Testnet-10 only.')}</p></div></div>
  <div className="peer-fields"><label>{t('Rede','Network')}<select value={network} disabled={busy} onChange={event=>selectNetwork(event.target.value)}><option value="testnet-10">Testnet-10</option><option value="mainnet">Mainnet · {t('só leitura','read only')}</option></select></label><label>{t('Endereço WebSocket do nó','Node WebSocket address')}<input type="url" value={url} placeholder="wss://node.example/peer" disabled={busy||Boolean(hello)} onChange={event=>setUrl(event.target.value)}/></label></div>
  {known.length>0&&!hello&&<label>{t('Nós aprovados neste browser','Nodes approved in this browser')}<select value="" disabled={busy} onChange={event=>setUrl(event.target.value)}><option value="">{t('Escolher nó guardado…','Choose saved node…')}</option>{known.map(peer=><option key={peer.url} value={peer.url}>{peer.url}</option>)}</select></label>}
  <div className="peer-actions"><button type="button" disabled={busy} onClick={()=>hello?resetConnection():run(connect)}>{hello?t('Desligar nó','Disconnect node'):t('Ligar nó','Connect node')}</button><button type="button" disabled={busy} onClick={()=>run(async()=>setRpcStatus(await rpc('status')))}>{t('Verificar RPC Kaspa direto','Check direct Kaspa RPC')}</button></div>
  <details><summary>{t('Diagnóstico do browser','Browser diagnostic')}</summary><p>{t('Verifica o worker com bytes de diagnóstico, sem ficheiros pessoais, carteira, uploads ou pagamentos.','Checks the worker with diagnostic bytes, without personal files, a wallet, uploads or payments.')}</p><button type="button" disabled={busy} onClick={()=>run(async()=>{await checkBrowserCodec(coder());setNotice(t('Motor do browser verificado: fatiamento, hashes e reconstrução por paridade passaram.','Browser engine verified: slicing, hashing and parity reconstruction passed.'));})}>{t('Verificar motor do browser','Check browser engine')}</button></details>
  <details><summary>{t('RPC personalizado (opcional)','Custom RPC (optional)')}</summary><label>{t('URL wRPC seguro','Secure wRPC URL')}<input type="url" value={rpcUrl} placeholder="wss://…" disabled={busy} onChange={event=>{setRpcUrl(event.target.value);setRpcStatus(null);}}/></label><p>{t('Em branco, usa a descoberta oficial e um endpoint público de reserva em Testnet-10. A rede e a sincronização são verificadas antes de aceitar a ligação.','When empty, uses official discovery and a public fallback endpoint on Testnet-10. Network and sync are checked before accepting the connection.')}</p></details>
  {location.protocol==='https:'&&<p>{t('Este site HTTPS exige um nó acessível por WSS com certificado válido. Um nó apenas em localhost não fica público por estar listado aqui.','This HTTPS site requires a node reachable over WSS with a valid certificate. Listing a localhost node here does not make it publicly reachable.')}</p>}
  {network==='mainnet'&&<p role="note">{t('Mainnet preparada para leitura e identificação da rede. Pagamentos e uploads permanecem desativados.','Mainnet is prepared for reads and network identification. Payments and uploads remain disabled.')}</p>}
  {rpcStatus&&<p role="status">{rpcStatus.networkId} · RPC {rpcStatus.isSynced?'✓':'—'} · {rpcStatus.url}</p>}
  {hello&&<p>{t('Armazenamento usado no nó','Node storage used')}: {(hello.usedBytes/1024**2).toFixed(1)} / {(hello.quotaBytes/1024**2).toFixed(0)} MiB · {t('A codificação pode ocupar até 3× o tamanho do ficheiro.','Encoding can use up to 3× the file size.')}</p>}
  {hello&&<div className="peer-identity"><strong>{t('Identidade do nó','Node identity')}</strong><code>{hello.nodeId}</code><p>{t('Confere esta identidade com o operador antes da primeira aprovação. Uma identidade já guardada tem de corresponder nas próximas ligações.','Check this identity with the operator before the first approval. A saved identity must match on later connections.')}</p>{!trusted?<button type="button" disabled={busy} onClick={trust}>{t('Aprovar esta identidade','Approve this identity')}</button>:<span className="status-badge">{t('Identidade verificada','Identity verified')}</span>}</div>}
  {trusted&&!authenticated&&network==='testnet-10'&&<form className="peer-fields" onSubmit={event=>{event.preventDefault();run(authenticate);}}><label>{t('Token privado de upload do operador','Operator’s private upload token')}<input type="password" autoComplete="off" value={token} onChange={event=>setToken(event.target.value)} disabled={busy}/></label><button disabled={busy||!token}>{t('Autorizar upload','Authorise upload')}</button><p>{t('O token não é guardado neste browser nem incluído nos links. Este primeiro nó é privado; a adesão pública sem token ainda não está implementada.','The token is not saved in this browser or included in links. This first node is private; token-free public admission is not implemented yet.')}</p></form>}
  {authenticated&&<div className="peer-upload"><h3>{t('Deploy público direto','Direct public deploy')}</h3><p>{t('Ficheiros ou ZIPs até 5 GiB. O arquivo é preservado byte a byte. ZIPs com index.html podem abrir como site no visualizador isolado; sem index.html abrem no explorador. Cofres e UPDATEs mantêm o fluxo atual de Deploy.','Files or ZIPs up to 5 GiB. Archives are preserved byte for byte. ZIPs with index.html can open as websites in the isolated viewer; other ZIPs open in the explorer. Vaults and UPDATEs retain the existing Deploy flow.')}</p><label>{t('Nome','Name')}<input value={name} maxLength={80} disabled={disabled} onChange={event=>setName(event.target.value)}/></label><label>{t('Ficheiro','File')}<input type="file" disabled={disabled} onChange={event=>{setFile(event.target.files?.[0]||null);if(!name)setName(event.target.files?.[0]?.name||'');}}/></label><button type="button" disabled={disabled||!file||!name.trim()||wallet?.network!=='testnet-10'} onClick={()=>run(prepare)}>{t('Preparar deploy P2P','Prepare P2P deploy')}</button></div>}
  {authenticated&&<p>{t('Visualização de sites: até 1.000 entradas por ZIP, 500 MiB descomprimidos e 64 MiB por recurso. O backend não é executado pelo visualizador; a app pode usar APIs HTTPS e RPCs WSS já configurados. Arquivos maiores podem continuar a ser guardados e descarregados.','Website viewing: up to 1,000 ZIP entries, 500 MiB expanded and 64 MiB per resource. The viewer does not execute a backend; apps may use configured HTTPS APIs and WSS RPCs. Larger archives can still be stored and downloaded.')}</p>}
  {progress&&<div role="status"><progress value={progress.done} max={Math.max(1,progress.total)}/><span>{t('Progresso','Progress')}: {Math.floor(100*progress.done/Math.max(1,progress.total))}% · {progress.phase}</span></div>}
  {records.length>0&&authenticated&&<details><summary>{t('Retomar registos deste browser','Resume records from this browser')}</summary>{records.map(record=><article key={record.nodeId+record.id}><strong>{record.name}</strong><code>{record.id}</code><button type="button" disabled={busy} onClick={()=>run(()=>resume(record))}>{t('Retomar verificação existente','Resume existing verification')}</button></article>)}</details>}
  {trusted&&<div className="peer-retrieve"><h3>{t('Reconstruir do nó','Reconstruct from node')}</h3><label>Manifest hash<input value={openId} disabled={busy} onChange={event=>setOpenId(event.target.value)}/></label><button type="button" disabled={busy||!isDigest(openId.trim())} onClick={()=>run(inspect)}>{t('Abrir explorador','Open explorer')}</button>{listing&&<div><h4>{listing.name}</h4>{websiteLink&&<p><a className="app-link" href={websiteLink} target="_blank" rel="noopener noreferrer">{t('Abrir conteúdo no visualizador P2P →','Open content in P2P viewer →')}</a></p>}{viewerError&&<p role="note">{t('Para abrir sites, configura a origem separada do visualizador. O download continua disponível.','Configure the separate viewer origin to open websites. Downloads remain available.')} ({viewerError})</p>}{listing.manifest.files.map((entry,index)=><div className="peer-file" key={entry.name}><span>{entry.name} · {entry.length.toLocaleString(language)} bytes</span><button type="button" disabled={busy} onClick={()=>run(()=>download(entry,index))}>{t('Descarregar','Download')}</button></div>)}</div>}</div>}
  {message&&<p role="alert" className="operation-error">{message}</p>}
  {notice&&<p role="status">✓ {notice}</p>}
  {busy&&!progress&&<p role="status">{t('A concluir este passo…','Completing this step…')}</p>}
  <details><summary>{t('Iniciar um nó direto neste computador','Start a direct node on this computer')}</summary><p>{t('Na pasta do repositório, com Node.js 24 e dependências instaladas:','From the repository folder, with Node.js 24 and dependencies installed:')}</p><pre>pnpm peer-node --network testnet-10 --port 6091 --data .local/browser-peer-node --quota 1073741824</pre><p>{t('O processo mostra a identidade pública e o caminho do ficheiro privado do token. Usa esse token apenas no campo de autorização acima; não o publiques. Para um peer na Internet, configura TLS/WSS e a origem exata da tua aplicação.','The process shows its public identity and private token file path. Use that token only in the authorisation field above; do not publish it. For an Internet peer, configure TLS/WSS and your exact app origin.')}</p></details>
  <dialog ref={modal} className="peer-checkout" onCancel={event=>{if(busy)event.preventDefault();}}><button type="button" className="peer-close" disabled={busy} onClick={()=>modal.current.close()} aria-label={t('Fechar revisão','Close review')}>×</button><p className="status-badge">Testnet-10</p><h2>{stage==='done'?t('Deploy confirmado','Deploy confirmed'):stage==='pending'?t('A acompanhar o pagamento','Tracking payment'):stage==='signed'?t('Confirmar envio','Confirm submission'):t('Rever e assinar','Review and sign')}</h2><h3>{name}</h3>
   {payment&&<div><p>{payment.plan.tier} · {money(payment.plan.totalSompi)} · {t('Taxa de rede','Network fee')}: {money(payment.plan.feeSompi)}</p><p>{t('Tesouraria (5%)','Treasury (5%)')}: {money(payment.plan.treasurySompi)}</p><p>Pool (95%): {money(payment.plan.poolSompi)}</p><details><summary>{t('Destinos e dados verificáveis','Recipients and verifiable data')}</summary><p>{payment.plan.treasuryAddress}</p><p>{payment.plan.poolAddress}</p><p>Manifest: <code>{publication?.id}</code></p><p>Merkle root: <code>{summary?.merkleRoot}</code></p>{receipt?.transactionId&&<p>Transaction: <code>{receipt.transactionId}</code></p>}<button type="button" onClick={()=>run(()=>navigator.clipboard.writeText(JSON.stringify({name,manifestId:publication.id,merkleRoot:summary.merkleRoot,transactionId:receipt?.transactionId,treasury:payment.plan.treasuryAddress,pool:payment.plan.poolAddress},null,2)))}>{t('Copiar dados','Copy data')}</button></details></div>}
   {stage==='review'&&<><p>{t('O próximo botão abre a extensão para assinar. O envio exige uma confirmação separada.','The next button opens the extension to sign. Submission requires a separate confirmation.')}</p><button type="button" disabled={busy||wallet?.address!==payment?.expected.address} onClick={()=>run(sign)}>{t('Assinar na carteira','Sign in wallet')}</button></>}
   {stage==='signed'&&<><label className="wallet-confirm"><input type="checkbox" checked={sendApproved} disabled={busy} onChange={event=>setSendApproved(event.target.checked)}/>{t('Confirmo o envio destes tKAS na Testnet-10 para os destinos apresentados.','I confirm submitting these tKAS on Testnet-10 to the displayed recipients.')}</label><button type="button" disabled={busy||!sendApproved} onClick={()=>run(send)}>{t('Enviar pagamento de teste','Submit test payment')}</button></>}
   {stage==='pending'&&<><p>{t('Retoma apenas a confirmação desta transação. Não repitas o deploy nem o pagamento.','Resume confirmation of this transaction only. Do not repeat the deploy or payment.')}</p><p>{receipt?.confirmation?.confirmations||0} / 10 {t('blocos','blocks')}</p><button type="button" disabled={busy} onClick={()=>run(check)}>{t('Verificar confirmação','Check confirmation')}</button></>}
   {stage==='done'&&<><p>{t('Pagamento confirmado pelo nó e conteúdo disponível para reconstrução.','Payment confirmed by the node and content available for reconstruction.')}</p><a className="app-link" href={websiteLink||link} target="_blank" rel="noopener noreferrer">{t('Abrir conteúdo P2P','Open P2P content')}</a><button type="button" onClick={()=>run(()=>navigator.clipboard.writeText(websiteLink||link))}>{t('Copiar link','Copy link')}</button></>}
   {busy&&<p role="status">{t('A concluir este passo…','Completing this step…')}</p>}{message&&<p role="alert" className="operation-error">{message}</p>}
  </dialog>
 </section>;
}
