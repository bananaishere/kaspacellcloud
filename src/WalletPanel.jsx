import {BrowserKaspaClient} from './peer-kaspa.js';
import {X} from 'lucide-react';
import {useEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {uiReact as React} from './ui-language.jsx';
import {WalletConnection,detectWallets} from './wallets.js';
import {prepareLinkedPayment,paymentAddressConflict,DISTINCT_PAYMENT_MESSAGE} from './payment-navigation.js';
import {request} from './service.js';
import {CheckoutStep} from './CheckoutStep.jsx';
import {checkoutStage} from './checkout-stage.js';
import {TestnetPayments} from './TestnetPayments.jsx';
import {WalletPicker} from './WalletPicker.jsx';
import {publicationName,receiptMatchesPublication} from './publication-progress.js';
import {verifyOwnershipManifest} from './ownership-client.js';
import {updatePaymentAccess,ORIGINAL_PAYMENT_REQUIRED} from './update-payment-access.js';
const kas=value=>{const n=BigInt(value),fraction=(n%100000000n).toString().padStart(8,'0').replace(/0+$/,'');return (n/100000000n)+(fraction?'.'+fraction:'')+' tKAS';};
export function WalletPanel({browserOnly=false,visible,paymentVisible=false,deployVisible=false,flowLocation='deploy',openRequest=0,service,tier,onWallet,sharedConnection,paymentRequest,receipts=[],names=[],completion,checkoutProgress,onPause,onReceipt,onBusyChange,onOriginalPayment}){
  const [signedReview,setSignedReview]=useState(null);
  const [manifestProof,setManifestProof]=useState(null);

  const publicRpc=useRef(null);
  const picker=useRef(null),pickerTrigger=useRef(null),checkout=useRef(null);
  const connection=useRef(null),[wallet,setWallet]=useState(null),[detected,setDetected]=useState([]),[config,setConfig]=useState(null),[message,setMessage]=useState(''),[configError,setConfigError]=useState(''),[busy,setBusy]=useState(false),[manifestId,setManifestId]=useState(''),[review,setReview]=useState(null),[approved,setApproved]=useState(false),[clock,setClock]=useState(Date.now());
  const publication=service?.deployments.find(d=>d.id===manifestId),paymentTier=paymentRequest?.updateIntent?'UPDATE':publication?.recommendedTier,updateRequested=Boolean(paymentRequest?.updateIntent)||tier==='UPDATE';
  const knownReceipt=receipts.find(receipt=>receiptMatchesPublication(receipt,manifestId,paymentRequest?.updateIntent)),[sending,setSending]=useState(false),operation=useRef(false);
  const originalAccess=paymentRequest?.updateIntent?updatePaymentAccess(service?.apps.find(app=>app.id===paymentRequest.updateIntent.appId),wallet,receipts):null;
  const originalBlocked=!knownReceipt&&originalAccess?.blocked;
  const addressConflict=paymentAddressConflict(wallet?.address,config);
  useEffect(()=>{onBusyChange?.(busy||sending);},[busy,sending,onBusyChange]);
  useEffect(()=>{const dialog=checkout.current;if(!dialog)return;if(deployVisible&&!dialog.open)dialog.showModal();else if(!deployVisible&&dialog.open)dialog.close();},[deployVisible,paymentRequest?.nonce]);
  useEffect(()=>{let live=true;const c=new WalletConnection(window,value=>{if(!live)return;setWallet(value);onWallet(value);setReview(null);setSignedReview(null);setApproved(false);});connection.current=c;
    const detect=()=>{const next=detectWallets(window).map(({id,name})=>({id,name}));setDetected(previous=>previous.map(w=>w.id).join()===next.map(w=>w.id).join()?previous:next);};
    if(sharedConnection)sharedConnection.current=c;
    detect();let count=0;const timer=setInterval(()=>{detect();if(++count>=20)clearInterval(timer);},500);
    window.addEventListener('focus',detect);window.addEventListener('kasware#initialized',detect);window.addEventListener('kastle#initialized',detect);
    return()=>{live=false;if(sharedConnection?.current===c)sharedConnection.current=null;clearInterval(timer);window.removeEventListener('focus',detect);window.removeEventListener('kasware#initialized',detect);window.removeEventListener('kastle#initialized',detect);c.dispose();};
  },[onWallet,sharedConnection]);
  useEffect(()=>{if(browserOnly||!visible&&!paymentVisible&&!deployVisible)return;const controller=new AbortController();request('kaspa/config',null,controller.signal).then(value=>{setConfig(value);setConfigError('');}).catch(e=>{if(e.name!=='AbortError')setConfigError(e.message);});return()=>controller.abort();},[visible,paymentVisible,deployVisible,service,browserOnly]);
  useEffect(()=>()=>publicRpc.current?.close(),[]);
  async function publicRead(operation,args=[]){publicRpc.current||=new BrowserKaspaClient();return publicRpc.current.call(operation,{network:'testnet-10',args});}
  function openPicker(){setDetected(detectWallets(window).map(({id,name})=>({id,name})));if(picker.current&&!picker.current.open){setMessage('');pickerTrigger.current=document.activeElement;picker.current.showModal();}}
  useEffect(()=>{if(openRequest>0)openPicker();},[openRequest]);
  useEffect(()=>{setReview(null);setSignedReview(null);setManifestProof(null);setApproved(false);},[manifestId,tier,paymentTier,publication?.sizeBytes]);
  useEffect(()=>{if(!review)return;const timer=setInterval(()=>setClock(Date.now()),1000);return()=>clearInterval(timer);},[review]);
  async function run(action){if(operation.current)return;operation.current=true;setBusy(true);setMessage('');try{await action();}catch(e){setMessage(e.message==='DISTINCT_PAYMENT_ADDRESSES_REQUIRED'?(addressConflict||DISTINCT_PAYMENT_MESSAGE):e.message==='CONFIRMED_ORIGINAL_PAYMENT_REQUIRED'?ORIGINAL_PAYMENT_REQUIRED:e.code===4001?'Pedido recusado na carteira.':e.source==='wallet'?'Falha na carteira: '+e.message:e.source==='storage'?'Falha no laboratório: '+e.message:e.message||'Falha na carteira.');setReview(null);setSignedReview(null);setApproved(false);}finally{operation.current=false;setBusy(false);}}
  async function signPayment(result){
    setMessage('Pedido de assinatura enviado à carteira. Confirma os valores na extensão. Não cliques novamente.');
    const signed=await connection.current.signReview(result.plan,result.expected,{approved:true});
    const checked=await request('kaspa/validate',{draftId:result.plan.draftId,signedJson:signed.signedJson});
    if(checked.cryptographicSignaturesVerified!==true||checked.shapeVerified!==true||checked.utxosRechecked!==true||checked.broadcastEnabled!==false||checked.paymentConfirmed!==false)throw Error('Verificação criptográfica incompleta.');
    if(!/^[a-f0-9]{64}$/.test(checked.transactionId))throw Error('ID de transação inválido.');
    setSignedReview({plan:result.plan,transactionId:checked.transactionId});setReview(null);setApproved(false);setMessage('Assinatura verificada. Confirma o envio abaixo para concluir o pagamento testnet.');
  }
  async function preparePayment(){
    if(originalBlocked)throw Error(originalAccess.reason);
    setReview(null);setSignedReview(null);setApproved(false);const result=await prepareLinkedPayment({connection:connection.current,request,publication,config,updateIntent:paymentRequest?.updateIntent});
    if(publication.author_pubkey){const manifest=await request('ownership/publication?id='+publication.id);const merkleRoot=await verifyOwnershipManifest(manifest,publication.id,publication.author_pubkey);setManifestProof({manifestId:publication.id,merkleRoot});}
    setClock(Date.now());setReview(result);setMessage('Plano verificado neste navegador. Revê os valores e os destinos.');
    // Payment signatures are requested only after the user reviews this phase.
  }
  const phase=checkoutStage({complete:checkoutProgress?.complete,paymentDone:checkoutProgress?.paymentDone,receipt:knownReceipt,signed:signedReview});
  const preparedRequest=useRef(null);
  useEffect(()=>{if(paymentRequest?.manifestId)setManifestId(paymentRequest.manifestId);},[paymentRequest]);
  useEffect(()=>{
    if(addressConflict||originalBlocked||!deployVisible||!paymentRequest||knownReceipt||paymentRequest.manifestId!==manifestId||preparedRequest.current===paymentRequest.nonce||busy||updateRequested&&!config?.updatePaymentsEnabled||!publication||wallet?.network!=='testnet-10'||!config?.rpcConfigured||!config?.destinationsConfigured)return;
    preparedRequest.current=paymentRequest.nonce;run(preparePayment);
  },[deployVisible,paymentRequest,manifestId,knownReceipt,busy,addressConflict,originalBlocked,updateRequested,publication,wallet?.network,config?.rpcConfigured,config?.destinationsConfigured,config?.updatePaymentsEnabled]);
  function connectWallet(id){run(async()=>{await connection.current.connect(id);setMessage((id==='kastle'?'Kastle':'KasWare')+' ligada.');picker.current?.close();});}
  return <><section className="wallet-panel max-w-3xl mx-auto p-6 bg-slate-900 border border-slate-800 rounded-2xl space-y-4">
    {createPortal(<div className="operations"><WalletPicker dialogRef={picker} detected={detected} wallet={wallet} busy={busy} message={message} onConnect={connectWallet} onDisconnect={()=>{connection.current.clear();setMessage('Sessão desligada nesta app. Escolhe uma carteira para voltar a ligar.');}} onClose={()=>picker.current?.close()} onClosed={()=>{if(pickerTrigger.current?.isConnected)pickerTrigger.current.focus();}}/></div>,document.body)}
    <div className="account-heading"><div><span className="eyebrow">TESTNET-10</span><h2 className="text-white text-xl font-bold">{wallet?'Conta ligada':'A tua conta e os teus ficheiros'}</h2></div><span className="current-badge">{wallet?wallet.name:'Sem ligação'}</span></div>
    <p className="text-sm text-slate-400">Usa o botão no topo para ligar, trocar ou desligar a carteira. Gere os teus carregamentos e versões na Biblioteca.</p>
    <details className="account-details"><summary>Conta, saldo e rede</summary>
    {!detected.length&&<p className="text-sm text-slate-400">KasWare e Kastle não foram detetadas. Abre esta app no navegador onde tens a extensão instalada; o preview integrado pode não ter acesso às extensões.</p>}
    {wallet&&<div className="publication-entry"><strong>{wallet.name} · {wallet.network}</strong><code>{wallet.address}</code></div>}
    <div className="publication-actions"><button disabled={busy||!browserOnly&&!config?.rpcConfigured} onClick={()=>run(async()=>{const result=browserOnly?await publicRead('status'):await request('kaspa/status',{});setMessage('RPC testnet-10 sincronizado. DAA '+result.virtualDaaScore+'. Apenas leitura.');})}>Verificar rede testnet</button><button disabled={busy||wallet?.network!=='testnet-10'||!browserOnly&&!config?.rpcConfigured} onClick={()=>run(async()=>{const current=await connection.current.current();const result=browserOnly?await publicRead('snapshot',[current.address]):await request('kaspa/snapshot',{address:current.address});await connection.current.current();setMessage('Saldo elegível confirmado: '+kas(result.balanceSompi)+' · '+(result.utxoCount??result.utxos?.length??0)+' UTXO(s).');})}>Consultar saldo testnet</button></div>
    {config&&!config.rpcConfigured&&<p className="text-sm text-slate-400">RPC testnet ainda por configurar. A ligação à extensão pode ser testada localmente.</p>}
    {wallet&&wallet.network!=='testnet-10'&&<p className="text-sm text-slate-400">Seleciona testnet-10 na carteira e volta a ligá-la para rever transações de teste.</p>}
    </details>
    <p role="status" aria-live="polite" className="text-sm text-slate-400">{configError||message}</p>
  </section>{paymentRequest&&createPortal(<div className="operations"><div className="checkout-launch"><strong>{publicationName(paymentRequest.manifestId,service,names)}</strong><p>O ficheiro está guardado. Conclui a revisão e os passos em falta no mesmo resumo.</p><button type="button" onClick={()=>checkout.current?.showModal()}>Rever e concluir</button></div><dialog ref={checkout} className="checkout-dialog" onCancel={event=>{if(busy||sending)event.preventDefault();else onPause?.();}}><section className="wallet-panel space-y-4"><div className="checkout-heading"><span className="checkout-context">Concluir Deploy</span><button type="button" disabled={busy||sending} onClick={()=>{checkout.current.close();onPause?.();}} aria-label="Fechar resumo"><X size={18}/></button></div><CheckoutStep phase={phase}/><div className="checkout-file">{publicationName(paymentRequest.manifestId,service,names)}</div>
    {!wallet&&<button type="button" onClick={()=>window.dispatchEvent(new Event('cellcloud:open-wallet'))}>Ligar carteira</button>}
    {config&&!config.destinationsConfigured&&<p className="text-sm text-slate-400">Faltam os endereços testnet de tesouraria e pool para preparar uma transação. A carteira mainnet do protocolo não é usada nesta revisão.</p>}
    {phase==='review'&&!knownReceipt&&(!review||clock>=review.plan.expiresAt)&&<div className="version-form"><p className="text-sm text-slate-400">Plano calculado pela publicação: {paymentTier||'seleciona uma publicação'} {publication?.sizeBytes!==undefined?'· '+(publication.sizeBytes/1048576).toFixed(2)+' MiB':''}</p>
    {updateRequested&&!config?.updatePaymentsEnabled&&<p role="alert">O pagamento UPDATE permanece desativado neste piloto. A autorização de autoria é separada e não ativa cobranças.</p>}
    {addressConflict&&<p role="alert">{addressConflict}</p>}
    {originalBlocked&&<div role="status"><p>{originalAccess.reason}</p>{originalAccess.action&&onOriginalPayment&&<><p>O pagamento inicial usa o preço do plano original. Se já guardaste a atualização, podes retomá-la nos Pendentes.</p><button type="button" disabled={busy||sending} onClick={()=>onOriginalPayment(paymentRequest.updateIntent.appId)}>{originalAccess.action==='track'?'Consultar recibo inicial':'Rever pagamento inicial'}</button></>}</div>}
    <button disabled={Boolean(addressConflict)||originalBlocked||busy||wallet?.network!=='testnet-10'||!manifestId||!paymentTier||updateRequested&&!config?.updatePaymentsEnabled||!config?.rpcConfigured||!config?.destinationsConfigured} onClick={()=>run(preparePayment)}>Rever pagamento</button></div>}
    {phase==='tracking'&&knownReceipt&&<p>Já existe um recibo para este conteúdo. Retomamos a verificação sem pedir outra assinatura nem enviar outro pagamento.</p>}
    {phase==='review'&&review&&clock<review.plan.expiresAt&&!knownReceipt&&<div className="publication-entry space-y-3"><div className="checkout-total"><span>Preço do Deploy</span><p>Preço: {kas(review.plan.totalSompi)} · taxa de rede: {kas(review.plan.feeSompi)}</p></div><details className="technical-details"><summary>Destinos, troco e manifesto</summary><p>Tesouraria (5%): {kas(review.plan.treasurySompi)}</p><code>{review.expected.treasuryAddress}</code><p>Pool (95%): {kas(review.plan.poolSompi)}</p><code>{review.expected.poolAddress}</code><p>Troco: {kas(review.plan.changeSompi)}</p><code>Manifesto: {review.expected.manifestId}</code></details>
      <button className="checkout-copy" type="button" onClick={async()=>{try{await navigator.clipboard.writeText(JSON.stringify({name:publicationName(manifestId,service,names),network:'testnet-10',price:kas(review.plan.totalSompi),fee:kas(review.plan.feeSompi),treasury:{address:review.expected.treasuryAddress,amount:kas(review.plan.treasurySompi)},pool:{address:review.expected.poolAddress,amount:kas(review.plan.poolSompi)},manifestId},null,2));setMessage('Resumo copiado.');}catch{setMessage('Não foi possível copiar neste navegador.');}}}>Copiar resumo</button>
      <label className="wallet-confirm"><input type="checkbox" checked={approved} onChange={e=>setApproved(e.target.checked)} disabled={busy}/> Confirmei os valores, os destinos e o manifesto. Assinar não confirma nem envia um pagamento.</label>
      <button disabled={busy||!approved||clock>=review.plan.expiresAt||!wallet?.signingSupported} onClick={()=>run(()=>signPayment(review))}>Assinar e verificar (sem envio)</button>
      {clock>=review.plan.expiresAt&&<p>A revisão expirou. Prepara uma nova transação.</p>}
    </div>}
    <div hidden={!['send','tracking'].includes(phase)}><TestnetPayments onReviewAgain={()=>run(preparePayment)} visible={deployVisible} manifestId={paymentRequest.manifestId} updateIntent={paymentRequest.updateIntent} publications={service?.deployments||[]} service={service} names={names} onReceipt={onReceipt} onBusyChange={setSending} enabled={config?.testnetBroadcastEnabled===true} signedReview={knownReceipt?null:signedReview} currentWallet={()=>connection.current.current()} onConsumed={()=>{setSignedReview(null);setMessage('Envio registado. Acompanha a confirmação abaixo, sem sair desta página.');}}/></div>
    <p role="status" aria-live="polite" className="text-sm text-slate-400">{configError||(['review','send','tracking'].includes(phase)?message:'')}</p>
    {['ownership','complete'].includes(phase)&&completion}
    {phase!=='complete'&&<button type="button" disabled={busy||sending} onClick={()=>{checkout.current.close();onPause?.();}}>Guardar e continuar mais tarde</button>}
  </section></dialog></div>,document.getElementById(flowLocation==='vaults'?'operations-vault-payment':flowLocation==='apps'?'operations-library-payment':'operations-deploy-payment'))}
  {createPortal(<div className="operations"><TestnetPayments key={wallet?.address||'disconnected'} scopeAddress={wallet?.network==='testnet-10'?wallet.address:null} historyOnly visible={paymentVisible} publications={service?.deployments||[]} service={service} names={names} onReceipt={onReceipt} enabled={config?.testnetBroadcastEnabled===true}/></div>,document.getElementById('operations-payments'))}</>;
}
