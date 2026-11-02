import {useEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {uiReact as React} from './ui-language.jsx';
import {WalletConnection,detectWallets} from './wallets.js';
import {prepareLinkedPayment} from './payment-navigation.js';
import {request} from './service.js';
import {TestnetPayments} from './TestnetPayments.jsx';
import {WalletPicker} from './WalletPicker.jsx';
const kas=value=>{const n=BigInt(value);return (n/100000000n)+'.'+(n%100000000n).toString().padStart(8,'0')+' KAS';};
export function WalletPanel({visible,paymentVisible=false,openRequest=0,service,tier,onWallet,sharedConnection,paymentRequest}){
  const [signedReview,setSignedReview]=useState(null);

  const picker=useRef(null),pickerTrigger=useRef(null);
  const connection=useRef(null),[wallet,setWallet]=useState(null),[detected,setDetected]=useState([]),[config,setConfig]=useState(null),[message,setMessage]=useState(''),[configError,setConfigError]=useState(''),[busy,setBusy]=useState(false),[manifestId,setManifestId]=useState(''),[review,setReview]=useState(null),[approved,setApproved]=useState(false),[clock,setClock]=useState(Date.now());
  const publication=service?.deployments.find(d=>d.id===manifestId),paymentTier=publication?.recommendedTier,updateRequested=tier==='UPDATE';
  useEffect(()=>{let live=true;const c=new WalletConnection(window,value=>{if(!live)return;setWallet(value);onWallet(value);setReview(null);setSignedReview(null);setApproved(false);});connection.current=c;
    const detect=()=>{const next=detectWallets(window).map(({id,name})=>({id,name}));setDetected(previous=>previous.map(w=>w.id).join()===next.map(w=>w.id).join()?previous:next);};
    if(sharedConnection)sharedConnection.current=c;
    detect();let count=0;const timer=setInterval(()=>{detect();if(++count>=20)clearInterval(timer);},500);
    window.addEventListener('focus',detect);window.addEventListener('kasware#initialized',detect);window.addEventListener('kastle#initialized',detect);
    return()=>{live=false;if(sharedConnection?.current===c)sharedConnection.current=null;clearInterval(timer);window.removeEventListener('focus',detect);window.removeEventListener('kasware#initialized',detect);window.removeEventListener('kastle#initialized',detect);c.dispose();};
  },[onWallet,sharedConnection]);
  useEffect(()=>{if(!visible&&!paymentVisible)return;const controller=new AbortController();request('kaspa/config',null,controller.signal).then(value=>{setConfig(value);setConfigError('');}).catch(e=>{if(e.name!=='AbortError')setConfigError(e.message);});return()=>controller.abort();},[visible,paymentVisible,service]);
  function openPicker(){setDetected(detectWallets(window).map(({id,name})=>({id,name})));if(picker.current&&!picker.current.open){setMessage('');pickerTrigger.current=document.activeElement;picker.current.showModal();}}
  useEffect(()=>{if(openRequest>0)openPicker();},[openRequest]);
  useEffect(()=>{setReview(null);setSignedReview(null);setApproved(false);},[manifestId,tier,paymentTier,publication?.sizeBytes]);
  useEffect(()=>{if(!review)return;const timer=setInterval(()=>setClock(Date.now()),1000);return()=>clearInterval(timer);},[review]);
  async function run(action){if(busy)return;setBusy(true);setMessage('');try{await action();}catch(e){setMessage(e.code===4001?'Pedido recusado na carteira.':e.source==='wallet'?'Falha na carteira: '+e.message:e.source==='storage'?'Falha no laboratório: '+e.message:e.message||'Falha na carteira.');setReview(null);setSignedReview(null);setApproved(false);}finally{setBusy(false);}}
  async function preparePayment(){
    setReview(null);setSignedReview(null);setApproved(false);const result=await prepareLinkedPayment({connection:connection.current,request,publication,config});setClock(Date.now());setReview(result);setMessage('Plano verificado neste navegador. Revê os valores e os destinos.');
  }
  const preparedRequest=useRef(null);
  useEffect(()=>{if(paymentRequest?.manifestId)setManifestId(paymentRequest.manifestId);},[paymentRequest]);
  useEffect(()=>{
    if(!paymentVisible||!paymentRequest||paymentRequest.manifestId!==manifestId||preparedRequest.current===paymentRequest.nonce||busy||updateRequested||!publication||wallet?.network!=='testnet-10'||!config?.rpcConfigured||!config?.destinationsConfigured)return;
    preparedRequest.current=paymentRequest.nonce;run(preparePayment);
  },[paymentVisible,paymentRequest,manifestId,busy,updateRequested,publication,wallet?.network,config?.rpcConfigured,config?.destinationsConfigured]);
  function connectWallet(id){run(async()=>{await connection.current.connect(id);setMessage((id==='kastle'?'Kastle':'KasWare')+' ligada.');picker.current?.close();});}
  return <><section className="wallet-panel max-w-3xl mx-auto p-6 bg-slate-900 border border-slate-800 rounded-2xl space-y-4">
    {createPortal(<div className="operations"><WalletPicker dialogRef={picker} detected={detected} wallet={wallet} busy={busy} message={message} onConnect={connectWallet} onDisconnect={()=>{connection.current.clear();setMessage('Sessão desligada nesta app. Escolhe uma carteira para voltar a ligar.');}} onClose={()=>picker.current?.close()} onClosed={()=>{if(pickerTrigger.current?.isConnected)pickerTrigger.current.focus();}}/></div>,document.body)}
    <div className="account-heading"><div><span className="eyebrow">TESTNET-10</span><h2 className="text-white text-xl font-bold">{wallet?'Conta ligada':'A tua conta e os teus ficheiros'}</h2></div><span className="current-badge">{wallet?wallet.name:'Sem ligação'}</span></div>
    <p className="text-sm text-slate-400">Usa o botão no topo para ligar, trocar ou desligar a carteira. Gere os teus carregamentos e versões na Biblioteca.</p>
    <details className="account-details"><summary>Conta, saldo e rede</summary>
    {!detected.length&&<p className="text-sm text-slate-400">KasWare e Kastle não foram detetadas. Abre esta app no navegador onde tens a extensão instalada; o preview integrado pode não ter acesso às extensões.</p>}
    {wallet&&<div className="publication-entry"><strong>{wallet.name} · {wallet.network}</strong><code>{wallet.address}</code></div>}
    <div className="publication-actions"><button disabled={busy||!config?.rpcConfigured} onClick={()=>run(async()=>{const result=await request('kaspa/status',{});setMessage('RPC testnet-10 sincronizado. DAA '+result.virtualDaaScore+'. Apenas leitura.');})}>Verificar rede testnet</button><button disabled={busy||wallet?.network!=='testnet-10'||!config?.rpcConfigured} onClick={()=>run(async()=>{const current=await connection.current.current();const result=await request('kaspa/snapshot',{address:current.address});await connection.current.current();setMessage('Saldo elegível confirmado: '+kas(result.balanceSompi)+' · '+result.utxoCount+' UTXO(s).');})}>Consultar saldo testnet</button></div>
    {config&&!config.rpcConfigured&&<p className="text-sm text-slate-400">RPC testnet ainda por configurar. A ligação à extensão pode ser testada localmente.</p>}
    {wallet&&wallet.network!=='testnet-10'&&<p className="text-sm text-slate-400">Seleciona testnet-10 na carteira e volta a ligá-la para rever transações de teste.</p>}
    </details>
    <p role="status" aria-live="polite" className="text-sm text-slate-400">{configError||message}</p>
  </section>{createPortal(<div className="operations"><section className="wallet-panel space-y-4"><p>Seleciona a publicação, revê os valores e assina. O envio exige uma confirmação separada.</p>
    {!wallet&&<button type="button" onClick={()=>window.dispatchEvent(new Event('cellcloud:open-wallet'))}>Ligar carteira</button>}
    {config&&!config.destinationsConfigured&&<p className="text-sm text-slate-400">Faltam os endereços testnet de tesouraria e pool para preparar uma transação. A carteira mainnet do protocolo não é usada nesta revisão.</p>}
    <div className="version-form"><label>Conteúdo para o pagamento de teste<select value={manifestId} disabled={busy} onChange={e=>setManifestId(e.target.value)}><option value="">Selecionar publicação</option>{service?.deployments.map(d=><option key={d.id} value={d.id}>{service.apps?.find(app=>app.history.some(version=>version.deploymentId===d.id))?.name||d.files.map(file=>file.name).join(', ')} · {d.id.slice(0,8)}…</option>)}</select></label><p className="text-sm text-slate-400">Plano calculado pela publicação: {paymentTier||'seleciona uma publicação'} {publication?.sizeBytes!==undefined?'· '+(publication.sizeBytes/1048576).toFixed(2)+' MiB':''}</p>
    {updateRequested&&<p role="alert">O pagamento UPDATE permanece desativado neste piloto. A autorização de autoria é separada e não ativa cobranças.</p>}
    <button disabled={busy||wallet?.network!=='testnet-10'||!manifestId||!paymentTier||updateRequested||!config?.rpcConfigured||!config?.destinationsConfigured} onClick={()=>run(preparePayment)}>Preparar revisão testnet</button></div>
    {review&&<div className="publication-entry space-y-3"><strong>Revisão antes de assinar</strong><p>Preço: {kas(review.plan.totalSompi)} · taxa de rede: {kas(review.plan.feeSompi)}</p><p>Tesouraria (5%): {kas(review.plan.treasurySompi)}</p><code>{review.expected.treasuryAddress}</code><p>Pool (95%): {kas(review.plan.poolSompi)}</p><code>{review.expected.poolAddress}</code><p>Troco: {kas(review.plan.changeSompi)}</p><code>Manifesto: {review.expected.manifestId}</code>
      <label className="wallet-confirm"><input type="checkbox" checked={approved} onChange={e=>setApproved(e.target.checked)} disabled={busy}/> Confirmei os valores, os destinos e o manifesto. Assinar não confirma nem envia um pagamento.</label>
      <button disabled={busy||!approved||clock>=review.plan.expiresAt||!wallet?.signingSupported} onClick={()=>run(async()=>{setMessage('Pedido de assinatura enviado à carteira. Se a janela ficar a carregar, a espera termina ao fim de 60 segundos. Não cliques novamente.');const signed=await connection.current.signReview(review.plan,review.expected,{approved});const result=await request('kaspa/validate',{draftId:review.plan.draftId,signedJson:signed.signedJson});if(result.cryptographicSignaturesVerified!==true||result.shapeVerified!==true||result.utxosRechecked!==true||result.broadcastEnabled!==false||result.paymentConfirmed!==false)throw Error('Verificação criptográfica incompleta.');if(!/^[a-f0-9]{64}$/.test(result.transactionId))throw Error('ID de transação inválido.');setSignedReview({plan:review.plan,transactionId:result.transactionId});setMessage('Assinaturas verificadas criptograficamente e UTXOs revistos. Sem envio ou pagamento confirmado.');setReview(null);setApproved(false);})}>Assinar e verificar (sem envio)</button>
      {clock>=review.plan.expiresAt&&<p>A revisão expirou. Prepara uma nova transação.</p>}
    </div>}
    <TestnetPayments visible={paymentVisible} publications={service?.deployments||[]} enabled={config?.testnetBroadcastEnabled===true} signedReview={signedReview} currentWallet={()=>connection.current.current()} onConsumed={()=>{setSignedReview(null);setMessage('Tentativa de envio registada. Consulta o recibo para ver o resultado e a confirmação.');}}/>
    <p role="status" aria-live="polite" className="text-sm text-slate-400">{configError||message}</p>
  </section></div>,document.getElementById('operations-payments'))}</>;
}
