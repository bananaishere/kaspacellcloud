import {useContext,useEffect,useRef,useState} from 'react';
import {uiReact as React,LanguageContext} from './ui-language.jsx';
import {request} from './service.js';
import {confirmedGatewayUrl} from './payment-navigation.js';
const kas=value=>{const n=BigInt(value);return (n/100000000n)+'.'+(n%100000000n).toString().padStart(8,'0')+' KAS';};
const labels={SUBMITTED:'Enviada ao nó; aguarda aceitação.',SUBMISSION_UNKNOWN:'Resultado do envio incerto. Consulta o estado; não repitas o pagamento.',PENDING:'A aguardar aceitação na cadeia.',ACCEPTED:'Aceite na cadeia; aguarda profundidade suficiente.',CONFIRMED:'Pagamento de teste confirmado no RPC.',REORGED:'A aceitação anterior deixou de ser observada. Aguarda nova verificação.',CHECK_UNAVAILABLE:'Não foi possível verificar a confirmação agora.',TRACKING_EXPIRED:'Terminou a janela de acompanhamento automático. O resultado exige verificação externa; não repitas o pagamento.',RECHECK_REQUIRED:'Recibo guardado; falta voltar a verificar a rede.'};
export function TestnetPayments({visible,enabled,signedReview,currentWallet,onConsumed,publications=[]}){
  const language=useContext(LanguageContext),formatDate=value=>new Date(value).toLocaleString(language==='en'?'en-GB':'pt-PT');
  const [approved,setApproved]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[receipts,setReceipts]=useState([]),[activeId,setActiveId]=useState(''),[clock,setClock]=useState(Date.now()),[retry,setRetry]=useState(0),[checking,setChecking]=useState(false);
  const sending=useRef(false),active=receipts.find(r=>r.transactionId===activeId);
  const activeState=active?.state==='CONFIRMED'&&(active.paymentConfirmed!==true||Date.now()-active.checkedAt>30000)?'RECHECK_REQUIRED':active?.state;
  const gatewayUrl=confirmedGatewayUrl(active,publications);
  function update(receipt){setReceipts(previous=>[receipt,...previous.filter(r=>r.transactionId!==receipt.transactionId)].slice(0,100));}
  useEffect(()=>{setApproved(false);setClock(Date.now());if(!signedReview)return;const timer=setInterval(()=>setClock(Date.now()),1000);return()=>clearInterval(timer);},[signedReview]);
  useEffect(()=>{if(!visible)return;const controller=new AbortController();request('kaspa/receipts',{},controller.signal).then(data=>{setReceipts(data.receipts);setActiveId(previous=>previous||data.receipts[0]?.transactionId||'');}).catch(e=>{if(e.name!=='AbortError')setMessage(e.message);});return()=>controller.abort();},[visible]);
  useEffect(()=>{
    if(!visible||!activeId)return;const controller=new AbortController();let timer,failures=0;
    async function check(first=false){let delay=5000;setChecking(true);try{const receipt=await request('kaspa/payment-status',{transactionId:activeId,force:first&&retry>0},controller.signal);if(controller.signal.aborted)return;update(receipt);failures=0;delay=Math.max(1000,Math.min(30000,(receipt.nextCheckAt||Date.now()+5000)-Date.now()));setMessage('');}catch(e){if(controller.signal.aborted)return;failures++;delay=Math.min(60000,5000*2**Math.min(failures-1,4));setReceipts(previous=>previous.map(r=>r.transactionId===activeId?{...r,paymentConfirmed:false,verificationFresh:false,state:'CHECK_UNAVAILABLE'}:r));setMessage('Estado indisponível. A verificação será retomada sem reenviar o pagamento.');}finally{if(!controller.signal.aborted)setChecking(false);}
      if(!controller.signal.aborted)timer=setTimeout(()=>check(),delay);
    }
    check(true);return()=>{controller.abort();clearTimeout(timer);};
  },[visible,activeId,retry]);
  async function send(){
    if(sending.current||!approved||!signedReview)return;sending.current=true;setBusy(true);setMessage('');
    try{
      const current=await currentWallet();if(current.network!=='testnet-10'||current.address!==signedReview.plan.address)throw Error('A conta ou rede mudou. Prepara e assina uma nova revisão.');
      if(Date.now()>=signedReview.plan.expiresAt)throw Error('A revisão expirou. Prepara e assina novamente.');
      const receipt=await request('kaspa/broadcast',{draftId:signedReview.plan.draftId,transactionId:signedReview.transactionId,confirmTestnetBroadcast:true});
      update(receipt);setActiveId(receipt.transactionId);setApproved(false);onConsumed();setMessage('Recibo guardado. O estado da rede será atualizado abaixo.');
    }catch(e){setMessage(e.message+' Se o pedido chegou ao servidor, consulta os recibos antes de tentar outra transação.');
      try{const data=await request('kaspa/receipts',{});setReceipts(data.receipts);if(data.receipts[0])setActiveId(data.receipts[0].transactionId);}catch{}
    }finally{sending.current=false;setBusy(false);}
  }
  return <section className="publication-entry space-y-3" aria-labelledby="testnet-send-title">
    <h3 id="testnet-send-title" className="font-bold">Envio controlado · testnet-10</h3>
    {!enabled&&<p>O envio testnet está desativado neste backend.</p>}
    {enabled&&!signedReview&&<p>Prepara uma revisão e usa “Assinar e verificar (sem envio)” para disponibilizar o envio explícito.</p>}
    {enabled&&signedReview&&<div className="space-y-3">
      <p>Assinatura verificada. Enviar esta transação transfere {kas(signedReview.plan.totalSompi)} de teste, mais {kas(signedReview.plan.feeSompi)} de taxa.</p>
      <p>Tesouraria (5%): {kas(signedReview.plan.treasurySompi)}</p><code>{signedReview.plan.treasuryAddress}</code>
      <p>Pool (95%): {kas(signedReview.plan.poolSompi)}</p><code>{signedReview.plan.poolAddress}</code>
      <p>Troco para a tua carteira: {kas(signedReview.plan.changeSompi)}</p><code>Manifesto: {signedReview.plan.manifestId}</code><code>Transação: {signedReview.transactionId}</code>
      <label className="wallet-confirm"><input type="checkbox" checked={approved} disabled={busy} onChange={e=>setApproved(e.target.checked)}/>Confirmo enviar estes KAS de teste na testnet-10, para os destinos acima, com a taxa apresentada.</label>
      <button type="button" disabled={busy||!approved||clock>=signedReview.plan.expiresAt} onClick={send}>{busy?'A enviar…':'Enviar na testnet-10'}</button>
      {clock>=signedReview.plan.expiresAt&&<p>A revisão expirou. Prepara e assina uma nova revisão.</p>}
    </div>}
    {receipts.length>0&&<><label>Recibos<select value={activeId} onChange={e=>setActiveId(e.target.value)}><option value="">Selecionar recibo</option>{receipts.map(r=><option key={r.transactionId} value={r.transactionId}>{r.transactionId.slice(0,20)}… · {r.tier}</option>)}</select></label>
      {active&&<div role="status" className="space-y-2"><strong>{labels[activeState]||'Estado por verificar.'}</strong><code>{active.transactionId}</code><p>{active.confirmations} / {active.requiredConfirmations} blocos de profundidade após o bloco aceitante.</p><code>Manifesto: {active.manifestId}</code><p>Preço: {kas(active.totalSompi)} · taxa: {kas(active.feeSompi)}</p>{active.checkedAt&&<p>Última verificação: {formatDate(active.checkedAt)}</p>}
        {active.lastConfirmed&&<p className="receipt-history-note">Confirmação observada anteriormente: {formatDate(active.lastConfirmed.at)} · {active.lastConfirmed.confirmations} <span>blocos. Este histórico não substitui a verificação atual.</span></p>}
        {gatewayUrl&&<div className="publication-entry"><strong>Pagamento confirmado para este manifesto.</strong><p>O gateway local verifica as Merkle roots e reconstrói o conteúdo a partir das células.</p><a className="app-link" href={gatewayUrl} target="_blank" rel="noopener noreferrer">Abrir conteúdo no gateway local →</a></div>}
        <button type="button" disabled={checking} onClick={()=>setRetry(value=>value+1)}>{checking?'A verificar na rede…':'Voltar a verificar na rede'}</button>
        {active.history?.length>0&&<details className="technical-details"><summary>Histórico do recibo</summary><p>O registo é preservado após falhas e reinícios. Esta ação não reenvia a transação.</p><ol className="receipt-events">{[...active.history].reverse().map(event=><li key={event.sequence}><span>{formatDate(event.at)}</span><span>{labels[event.state]||event.state}</span></li>)}</ol>{active.historyTruncated>0&&<p>São apresentadas as últimas 64 alterações; a última confirmação observada é conservada separadamente.</p>}</details>}
      </div>}
    </>}
    <p role="status" aria-live="polite">{message}</p>
  </section>;
}
