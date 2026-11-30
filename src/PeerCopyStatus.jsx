import {useContext} from 'react';
import {uiReact as React,LanguageContext} from './ui-language.jsx';
import {STORAGE_RECEIPT_AGE} from '../protocol/storage-receipt.js';

export function PeerCopyStatus({report,busy,onCheck,now=Date.now()}){
 const language=useContext(LanguageContext),t=(pt,en)=>language==='en'?en:pt;
 const count=report?.peers.filter(p=>p.verified&&p.checkedAt<=now+1000&&now-p.checkedAt<=STORAGE_RECEIPT_AGE).length||0;
 const latestRead=report?.peers.reduce((latest,p)=>p.verified&&p.checkedAt<=now+1000&&now-p.checkedAt<=STORAGE_RECEIPT_AGE?Math.max(latest,p.checkedAt):latest,0)||0;
 return <section aria-label={t('Cópias da publicação','Publication copies')} className="access-note peer-copy-status">
  <p role="status">{!report?t('Replicação ainda não verificada.','Replication has not been checked yet.'):!report.configured?t('Sem nó adicional configurado.','No additional node configured.'):count===1?t('Cópia verificada em 1 nó adicional.','Copy verified on 1 additional node.'):count?t('Cópia verificada em','Copy verified on')+' '+count+' '+t('nós adicionais.','additional nodes.'):t('Cópia adicional pendente ou sem verificação recente.','Additional copy pending or without a recent verification.')}</p>
  {latestRead>0&&<p className="muted peer-read-time">{t('Última leitura integral confirmada por um nó às','Last complete read confirmed by a node at')} {new Date(latestRead).toLocaleTimeString(language==='en'?'en-GB':'pt-PT',{hour:'2-digit',minute:'2-digit'})}</p>}
  <p className="muted">{t('Confirmações assinadas da última leitura integral das células. Não garantem disponibilidade futura nem máquinas independentes.','Signed acknowledgements of the last complete cell read. They do not guarantee future availability or independent machines.')}</p>
  <button type="button" disabled={busy} onClick={onCheck}>{t('Verificar cópias','Check copies')}</button>
  {report&&<details><summary>{t('Detalhes das cópias','Copy details')}</summary>{report.peers.map(p=><p key={p.nodeId}>{p.url} · {p.checkedAt?new Date(p.checkedAt).toLocaleString(language):t('Sem confirmação recente','No recent acknowledgement')}{!p.online?' · '+t('Sem ligação','Offline'):''}{p.error?' · '+p.error:''}</p>)}</details>}
 </section>;
}
