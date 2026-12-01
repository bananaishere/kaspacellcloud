import {useContext} from 'react';
import {uiReact as React,LanguageContext} from './ui-language.jsx';

export function RetentionStatus({report,busy,onCheck}) {
  const language=useContext(LanguageContext),t=(pt,en)=>language==='en'?en:pt;
  const latest=report?.nodes?.reduce((value,node)=>node.verified&&node.checkedAt>value?node.checkedAt:value,0)||0;
  return <section aria-label={t('Retenção da publicação','Publication retention')} className="access-note peer-copy-status peer-retention-status">
    <p role="status">{!report?t('Retenção ainda não verificada.','Retention has not been checked yet.'):report.verified?t('Prova recente em','Recent proof on')+' '+report.verified+' / '+report.configured+' '+t('nós.','nodes.'):t('Sem prova de retenção recente.','No recent retention proof.')}</p>
    {report?.verified>0&&<p className="muted">{t('Provas completas:','Complete proofs:')} {report.complete} · {t('parciais:','partial:')} {report.partial}{latest>0?' · '+new Date(latest).toLocaleTimeString(language==='en'?'en-GB':'pt-PT',{hour:'2-digit',minute:'2-digit'}):''}</p>}
    <p className="muted">{t('A prova confirma que o nó leu as células no momento indicado. Não garante disponibilidade futura, retenção permanente nem pagamento.','The proof confirms that the node read the cells at the indicated time. It does not guarantee future availability, permanent retention or payment.')}</p>
    <button type="button" disabled={busy} onClick={onCheck}>{t('Verificar retenção','Check retention')}</button>
    {report&&<details><summary>{t('Detalhes da retenção','Retention details')}</summary>{report.nodes.map(node=><p key={node.nodeId+node.url}>{node.url} · {node.verified?(node.complete?t('prova completa','complete proof'):t('prova parcial','partial proof')):t('sem prova recente','no recent proof')}{node.cells!==undefined?' · '+node.cells+' '+t('células','cells'):''}{node.error?' · '+node.error:''}</p>)}</details>}
  </section>;
}
