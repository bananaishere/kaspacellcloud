import {useContext} from 'react';
import {uiReact as React,LanguageContext} from './ui-language.jsx';
import {porEvidence} from './por-status.js';

export function PorStatus({report,busy,onCheck}) {
  const language=useContext(LanguageContext),t=(pt,en)=>language==='en'?en:pt;
  const latest=report?.nodes?.reduce((value,node)=>node.verified&&node.checkedAt>value?node.checkedAt:value,0)||0;
  function downloadEvidence(){
    if(!report?.verified)return;
    const evidence=porEvidence(report,{network:report.network,manifestId:report.manifestId,transactionId:report.transactionId,merkleRoot:report.merkleRoot});
    const blob=new Blob([JSON.stringify(evidence,null,2)+'\n'],{type:'application/json'});
    const url=URL.createObjectURL(blob),link=document.createElement('a');
    link.href=url;link.download='cellcloud-por-'+String(report.manifestId).slice(0,12)+'.json';
    document.body.appendChild(link);link.click();link.remove();
    setTimeout(()=>URL.revokeObjectURL(url),0);
  }
  return <section aria-label={t('Prova de recuperação por amostragem','Sampled retrievability proof')} className="access-note peer-copy-status peer-retention-status">
    <p role="status">{!report?t('PoR ainda não verificado.','PoR has not been checked yet.'):report.verified?t('Amostra PoR verificada em','PoR sample verified on')+' '+report.verified+' / '+report.configured+' '+t('nós.','nodes.'):t('Sem amostra PoR recente.','No recent PoR sample.')}</p>
    {report?.verified>0&&<p className="muted">{report.samples} {t('células por nó','cells per node')} · {report.cells} {t('células na publicação','cells in the publication')}{latest>0?' · '+new Date(latest).toLocaleTimeString(language==='en'?'en-GB':'pt-PT',{hour:'2-digit',minute:'2-digit'}):''}</p>}
    <p className="muted">{t('O nó lê células escolhidas pelo nonce e devolve os bytes com os caminhos Merkle. A app verifica os bytes e a assinatura. Prova a leitura dessas células no momento indicado, não o ficheiro inteiro, a disponibilidade futura ou o pagamento.','The node reads cells chosen by the nonce and returns the bytes with Merkle paths. The app checks the bytes and the signature. It proves the read of those cells at the indicated time, not the whole file, future availability or payment.')}</p>
    <button type="button" disabled={busy} onClick={onCheck}>{t('Verificar amostra PoR','Check PoR sample')}</button>
    {report?.verified>0&&<button type="button" className="secondary" onClick={downloadEvidence}>{t('Exportar evidência PoR','Export PoR evidence')}</button>}
    {report?.verified>0&&<p className="muted">{t('A exportação contém os recibos assinados da amostra. É evidência local para uma futura fase de recompensas; não é um pagamento nem um escrow.','The export contains the signed sample receipts. It is local evidence for a future rewards phase; it is not a payment or an escrow.')}</p>}
    {report&&<details><summary>{t('Detalhes do PoR','PoR details')}</summary>{report.nodes.map(node=><p key={node.nodeId+node.url}>{node.url} · {node.verified?t('amostra verificada','sample verified'):t('sem amostra recente','no recent sample')}{node.samples!==undefined?' · '+node.samples+' '+t('células','cells'):''}{node.error?' · '+(node.error==='UPLOAD_AUTHORIZATION_REQUIRED'?t('o nó precisa de atualização para PoR','the node needs a PoR update'):node.error):''}</p>)}</details>}
  </section>;
}
