import {useEffect,useRef,useState} from 'react';
import {uiReact as React} from './ui-language.jsx';
import {WalletConnection,detectWallets} from './wallets.js';
import {verifyPaymentReview} from './wallet-verifier.js';
import {request} from './service.js';
import {TestnetPayments} from './TestnetPayments.jsx';
const kas=value=>{const n=BigInt(value);return (n/100000000n)+'.'+(n%100000000n).toString().padStart(8,'0')+' KAS';};
export function WalletPanel({visible,openRequest=0,service,tier,onWallet}){
  const [signedReview,setSignedReview]=useState(null);

  const picker=useRef(null),pickerTrigger=useRef(null);
  const connection=useRef(null),[wallet,setWallet]=useState(null),[detected,setDetected]=useState([]),[config,setConfig]=useState(null),[message,setMessage]=useState(''),[busy,setBusy]=useState(false),[manifestId,setManifestId]=useState(''),[review,setReview]=useState(null),[approved,setApproved]=useState(false),[clock,setClock]=useState(Date.now());
  const publication=service?.deployments.find(d=>d.id===manifestId),paymentTier=publication?.recommendedTier,updateRequested=tier==='UPDATE';
  useEffect(()=>{let live=true;const c=new WalletConnection(window,value=>{if(!live)return;setWallet(value);onWallet(value);setReview(null);setSignedReview(null);setApproved(false);});connection.current=c;
    const detect=()=>{const next=detectWallets(window).map(({id,name})=>({id,name}));setDetected(previous=>previous.map(w=>w.id).join()===next.map(w=>w.id).join()?previous:next);};
    detect();let count=0;const timer=setInterval(()=>{detect();if(++count>=20)clearInterval(timer);},500);
    window.addEventListener('focus',detect);window.addEventListener('kasware#initialized',detect);window.addEventListener('kastle#initialized',detect);
    return()=>{live=false;clearInterval(timer);window.removeEventListener('focus',detect);window.removeEventListener('kasware#initialized',detect);window.removeEventListener('kastle#initialized',detect);c.dispose();};
  },[onWallet]);
  useEffect(()=>{if(!visible)return;const controller=new AbortController();request('kaspa/config',null,controller.signal).then(setConfig).catch(e=>{if(e.name!=='AbortError')setMessage(e.message);});return()=>controller.abort();},[visible,service]);
  function openPicker(){setDetected(detectWallets(window).map(({id,name})=>({id,name})));if(picker.current&&!picker.current.open){pickerTrigger.current=document.activeElement;picker.current.showModal();}}
  useEffect(()=>{if(visible&&openRequest>0)openPicker();},[openRequest,visible]);
  useEffect(()=>{setReview(null);setSignedReview(null);setApproved(false);},[manifestId,tier,paymentTier,publication?.sizeBytes]);
  useEffect(()=>{if(!review)return;const timer=setInterval(()=>setClock(Date.now()),1000);return()=>clearInterval(timer);},[review]);
  async function run(action){if(busy)return;setBusy(true);setMessage('');try{await action();}catch(e){setMessage(e.code===4001?'Pedido recusado na carteira.':e.message||'Falha na carteira.');setReview(null);setSignedReview(null);setApproved(false);}finally{setBusy(false);}}
  function connectWallet(id){picker.current?.close();run(async()=>{await connection.current.connect(id);setMessage((id==='kastle'?'Kastle':'KasWare')+' ligada.');});}
  return <section className="wallet-panel max-w-3xl mx-auto p-6 bg-slate-900 border border-slate-800 rounded-2xl space-y-4">
    <dialog ref={picker} className="wallet-picker" aria-labelledby="wallet-picker-title" onClose={()=>{if(pickerTrigger.current?.isConnected)pickerTrigger.current.focus();}}>
      <h3 id="wallet-picker-title">Escolher carteira</h3><p>Seleciona a extensão para ligar ou voltar a ligar. Só a carteira escolhida vai pedir autorização.</p>
      <div className="publication-actions">{detected.map(w=><button key={w.id} type="button" disabled={busy} onClick={()=>connectWallet(w.id)}>Ligar {w.name}</button>)}</div>
      {!detected.length&&<p>Não foram detetadas KasWare ou Kastle neste navegador. Usa o navegador onde instalaste a extensão.</p>}
      {busy&&<p role="status">Há um pedido pendente. Conclui ou cancela o pedido na extensão.</p>}
      <button type="button" onClick={()=>picker.current.close()}>Fechar seletor</button>
    </dialog>
    <h2 className="text-white text-xl font-bold">Carteira e revisão testnet</h2>
    <p className="text-sm text-slate-400">Liga a KasWare ou a Kastle instalada neste navegador. Assinar e verificar não envia fundos. Quando ativado, o envio de KAS de teste exige uma confirmação separada abaixo.</p>
    <div className="publication-actions">{detected.map(w=><button key={w.id} disabled={busy} onClick={()=>connectWallet(w.id)}>Ligar {w.name}</button>)}<button disabled={busy} onClick={openPicker}>Escolher carteira</button></div>
    {!detected.length&&<p className="text-sm text-slate-400">KasWare e Kastle não foram detetadas. Abre esta app no navegador onde tens a extensão instalada; o preview integrado pode não ter acesso às extensões.</p>}
    {wallet&&<div className="publication-entry"><strong>{wallet.name} · {wallet.network}</strong><code>{wallet.address}</code><button onClick={()=>{connection.current.clear();setMessage('Sessão desligada nesta app. Escolhe uma carteira para voltar a ligar.');openPicker();}} disabled={busy}>Desligar nesta app</button></div>}
    <div className="publication-actions"><button disabled={busy||!config?.rpcConfigured} onClick={()=>run(async()=>{const result=await request('kaspa/status',{});setMessage('RPC testnet-10 sincronizado. DAA '+result.virtualDaaScore+'. Apenas leitura.');})}>Verificar rede testnet</button><button disabled={busy||wallet?.network!=='testnet-10'||!config?.rpcConfigured} onClick={()=>run(async()=>{const current=await connection.current.current();const result=await request('kaspa/snapshot',{address:current.address});await connection.current.current();setMessage('Saldo elegível confirmado: '+kas(result.balanceSompi)+' · '+result.utxoCount+' UTXO(s).');})}>Consultar saldo testnet</button></div>
    {config&&!config.rpcConfigured&&<p className="text-sm text-slate-400">RPC testnet ainda por configurar. A ligação à extensão pode ser testada localmente.</p>}
    {config&&!config.destinationsConfigured&&<p className="text-sm text-slate-400">Faltam os endereços testnet de tesouraria e pool para preparar uma transação. A carteira mainnet do protocolo não é usada nesta revisão.</p>}
    {wallet&&wallet.network!=='testnet-10'&&<p className="text-sm text-slate-400">Seleciona testnet-10 na carteira e volta a ligá-la para rever transações de teste.</p>}
    <div className="version-form"><label>Publicação a registar<select value={manifestId} disabled={busy} onChange={e=>setManifestId(e.target.value)}><option value="">Selecionar publicação</option>{service?.deployments.map(d=><option key={d.id} value={d.id}>{d.id.slice(0,20)}…</option>)}</select></label><p className="text-sm text-slate-400">Plano calculado pela publicação: {paymentTier||'seleciona uma publicação'} {publication?.sizeBytes!==undefined?'· '+(publication.sizeBytes/1048576).toFixed(2)+' MiB':''}</p>
    {updateRequested&&<p role="alert">O pagamento UPDATE está indisponível até existir autorização de propriedade da aplicação. Seleciona um plano de publicação para continuar.</p>}
    <button disabled={busy||wallet?.network!=='testnet-10'||!manifestId||!paymentTier||updateRequested||!config?.rpcConfigured||!config?.destinationsConfigured} onClick={()=>run(async()=>{
      setReview(null);setSignedReview(null);setApproved(false);const current=await connection.current.current(),expected={address:current.address,manifestId,tier:paymentTier,sizeBytes:publication.sizeBytes,treasuryAddress:config.treasuryAddress,poolAddress:config.poolAddress};
      const plan=await request('kaspa/prepare',expected);const fresh=await connection.current.current();if(fresh.address!==current.address||fresh.network!=='testnet-10')throw Error('A carteira mudou.');verifyPaymentReview(plan,expected);setClock(Date.now());setReview({plan,expected});setMessage('Plano verificado neste navegador. Revê os valores e os destinos.');
    })}>Preparar revisão testnet</button></div>
    {review&&<div className="publication-entry space-y-3"><strong>Revisão antes de assinar</strong><p>Preço: {kas(review.plan.totalSompi)} · taxa de rede: {kas(review.plan.feeSompi)}</p><p>Tesouraria (5%): {kas(review.plan.treasurySompi)}</p><code>{review.expected.treasuryAddress}</code><p>Pool (95%): {kas(review.plan.poolSompi)}</p><code>{review.expected.poolAddress}</code><p>Troco: {kas(review.plan.changeSompi)}</p><code>Manifesto: {review.expected.manifestId}</code>
      <label className="wallet-confirm"><input type="checkbox" checked={approved} onChange={e=>setApproved(e.target.checked)} disabled={busy}/> Confirmei os valores, os destinos e o manifesto. Assinar não confirma nem envia um pagamento.</label>
      <button disabled={busy||!approved||clock>=review.plan.expiresAt||!wallet?.signingSupported} onClick={()=>run(async()=>{const signed=await connection.current.signReview(review.plan,review.expected,{approved});const result=await request('kaspa/validate',{draftId:review.plan.draftId,signedJson:signed.signedJson});if(result.cryptographicSignaturesVerified!==true||result.shapeVerified!==true||result.utxosRechecked!==true||result.broadcastEnabled!==false||result.paymentConfirmed!==false)throw Error('Verificação criptográfica incompleta.');if(!/^[a-f0-9]{64}$/.test(result.transactionId))throw Error('ID de transação inválido.');setSignedReview({plan:review.plan,transactionId:result.transactionId});setMessage('Assinaturas verificadas criptograficamente e UTXOs revistos. Sem envio ou pagamento confirmado.');setReview(null);setApproved(false);})}>Assinar e verificar (sem envio)</button>
      {clock>=review.plan.expiresAt&&<p>A revisão expirou. Prepara uma nova transação.</p>}
    </div>}
    <TestnetPayments visible={visible} enabled={config?.testnetBroadcastEnabled===true} signedReview={signedReview} currentWallet={()=>connection.current.current()} onConsumed={()=>{setSignedReview(null);setMessage('Tentativa de envio registada. Consulta o recibo para ver o resultado e a confirmação.');}}/>
    <p role="status" aria-live="polite" className="text-sm text-slate-400">{message}</p>
  </section>;
}
