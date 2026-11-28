import {WalletAction} from './WalletAction.jsx';
import {useContext,useState} from 'react';
import {CheckCircle2,Clock3,ReceiptText,Wallet} from 'lucide-react';
import {uiReact as React,LanguageContext} from './ui-language.jsx';
import {publicationIncomplete} from './checkout-flow.js';
import {WorkspaceCard} from './WorkspaceCard.jsx';

export function PeerHistory({records,wallet,busy,onResume}){
 const language=useContext(LanguageContext),t=(pt,en)=>language==='en'?en:pt,[query,setQuery]=useState('');
 const receipts=records.filter(record=>record.transactionId);
 const search=query.trim().toLowerCase();
 const matches=receipts.filter(record=>[record.name,record.fileName,record.transactionId,record.id].join(' ').toLowerCase().includes(search));
 const pending=matches.filter(publicationIncomplete);
 const complete=matches.filter(record=>!publicationIncomplete(record));

 function receipt(record){
  const status=record.state==='CONFIRMED'?
   publicationIncomplete(record)?t('Pagamento confirmado · falta autorização','Payment confirmed · authorization pending'):t('Confirmação observada','Confirmation observed'):
   record.submitted?t('Enviado · a confirmar','Submitted · confirming'):t('Assinado · por enviar','Signed · not submitted');
  return <article className="peer-library-card workspace-record" key={record.nodeId+record.id}>
   <div className="workspace-record-heading">
    <div className="workspace-title"><span className="node-setup-symbol"><ReceiptText size={18} aria-hidden="true"/></span><div>
     <h3>{record.name}</h3><p>{record.update?'UPDATE':'Deploy'}{record.fileName?' · '+record.fileName:''}</p>
    </div></div>
    <span className="status-badge">{status}</span>
   </div>
   <div className="publication-actions"><button type="button" disabled={busy} onClick={()=>onResume(record)}>{publicationIncomplete(record)?t('Continuar','Continue'):t('Ver recibo','View receipt')}</button></div>
   <WorkspaceCard icon={ReceiptText} title={t('Dados técnicos do recibo','Technical receipt data')}>
    <dl className="receipt-data"><dt>{t('Transação','Transaction')}</dt><dd><code>{record.transactionId}</code></dd>
     <dt>{t('Manifesto','Manifest')}</dt><dd><code>{record.id}</code></dd></dl>
   </WorkspaceCard>
  </article>;
 }
 return <section className="workspace-layout" aria-labelledby="peer-history-title">
  <div className="surface workspace-toolbar"><div className="workspace-title">
   <span className="node-setup-symbol"><ReceiptText size={20} aria-hidden="true"/></span>
   <div><h2 id="peer-history-title">{t('Pagamentos das tuas publicações','Your publication payments')}</h2>
    <p>{t('Consulta os recibos desta carteira ou retoma uma publicação por concluir.','View receipts for this wallet or resume a publication that needs attention.')}</p></div>
  </div></div>
  {wallet?<>{receipts.length>0&&<label className="surface workspace-search">{t('Pesquisar no histórico','Search history')}
   <input type="search" placeholder={t('Nome, ficheiro ou transação…','Name, file or transaction…')} value={query} onChange={event=>setQuery(event.target.value)}/></label>}
   {!matches.length&&<p className="surface workspace-empty">{search?t('Sem resultados.','No results.'):t('Ainda não há transações P2P guardadas para esta conta neste navegador.','No P2P transactions are saved for this account in this browser yet.')}</p>}
   {pending.length>0&&<WorkspaceCard icon={Clock3} title={t('Por concluir','Needs attention')} description={t('Retoma o processo existente.','Resume the existing process.')+' · '+pending.length} open>
    <div className="workspace-grid">{pending.map(receipt)}</div>
   </WorkspaceCard>}
   {complete.length>0&&<WorkspaceCard icon={CheckCircle2} title={t('Concluídos','Completed')} description={String(complete.length)} open>
    <div className="workspace-grid">{complete.map(receipt)}</div>
   </WorkspaceCard>}
  </>:<div className="surface workspace-panel">
   <div className="workspace-title"><span className="node-setup-symbol"><Wallet size={20} aria-hidden="true"/></span><h3>{t('A tua carteira','Your wallet')}</h3></div>
   <p>{t('Liga a carteira para consultar os recibos guardados neste navegador.','Connect your wallet to see the receipts saved in this browser.')}</p>
   <WalletAction/>
  </div>}
 </section>;
}
