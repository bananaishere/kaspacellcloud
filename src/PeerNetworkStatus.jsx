import {useContext,useEffect,useRef,useState} from 'react';
import {uiReact as React,LanguageContext} from './ui-language.jsx';
import {scanNodeTopology,probeNode,sessionNodeProfile} from './node-topology.js';
import {browserPeerPolicy} from './local-preview-policy.js';

export function PeerNetworkStatus({hello,url,config,approved=false,onSelect,busy=false}){
 const language=useContext(LanguageContext),t=(pt,en)=>language==='en'?en:pt;
 const [result,setResult]=useState({profiles:[],reports:{}}),[checking,setChecking]=useState(false),[clock,setClock]=useState(Date.now());
 const work=useRef(null),run=useRef(null);
 const seedKey=hello?.networkId==='testnet-10'?hello.nodeId+' '+url+' '+approved:'';
 useEffect(()=>{
  if(!seedKey){setResult({profiles:[],reports:{}});return;}
  let live=true,running=false;
  const options={config,origin:location.origin,approved},normalize=input=>sessionNodeProfile(input,options);
  const seed=normalize({version:1,networkId:'testnet-10',nodeId:hello.nodeId,url,name:t('Nó de entrada','Entry node')});
  let known=[seed];setResult({profiles:[seed],reports:{}});
  async function check(){
   if(running||document.visibilityState==='hidden')return;
   running=true;setChecking(true);const controller=new AbortController();work.current=controller;
   try{
    const next=await scanNodeTopology(known,{normalize,signal:controller.signal,probe:(profile,{signal})=>probeNode(profile,{signal,...browserPeerPolicy({config,origin:location.origin,url:profile.url,network:'testnet-10',pin:profile.nodeId,approved})})});
    if(live&&!controller.signal.aborted){known=next.profiles;setResult(next);setClock(Date.now());}
   }finally{running=false;if(live)setChecking(false);}
  }
  run.current=check;void check();const timer=setInterval(check,30000),visibility=()=>{if(document.visibilityState==='hidden')work.current?.abort();else void check();};
  document.addEventListener('visibilitychange',visibility);window.addEventListener('online',check);
  return()=>{live=false;run.current=null;work.current?.abort();clearInterval(timer);document.removeEventListener('visibilitychange',visibility);window.removeEventListener('online',check);};
 },[seedKey]);
 useEffect(()=>{const timer=setInterval(()=>setClock(Date.now()),10000);return()=>clearInterval(timer);},[]);
 if(!seedKey)return null;
 const fresh=(report,profile)=>Boolean(report&&report.url===profile.url&&clock-report.checkedAt<=90000),online=result.profiles.filter(p=>fresh(result.reports[p.nodeId],p)&&result.reports[p.nodeId].online).length;
 return <section className="surface session-network" aria-labelledby="session-network-title"><div className="surface-title"><h2 id="session-network-title">{t('Disponibilidade dos nós de armazenamento ligados','Connected storage node availability')}</h2><span className="status-badge">{online} / {result.profiles.length} {t('ligados','online')}</span></div><p>{t('Descoberta automática a partir do nó de entrada. Cada vizinho tem de responder com a sua própria identidade; as verificações repetem-se a cada 30 segundos.','Automatic discovery from the entry node. Every neighbour must answer with its own identity; checks repeat every 30 seconds.')}</p><div className="node-detail-grid">{result.profiles.map(profile=>{const report=result.reports[profile.nodeId],current=fresh(report,profile);return <article className="peer-library-card" key={profile.nodeId}><h3>{profile.nodeId===hello.nodeId?t('Nó de entrada','Entry node'):profile.name}</h3><p className={'network-node-state'+(current&&report.online?' is-online':'')}>{!current?t('Por verificar','Not checked'):report.online?t('Identidade verificada','Identity verified'):t('Sem resposta nesta verificação','No response at this check')}</p><p>{profile.url}</p>{current&&report.online&&<p>{report.writesEnabled&&report.freeBytes>0?t('Upload disponível com autorização.','Uploads available with authorization.'):t('Só leitura ou sem capacidade para upload.','Read only or no upload capacity.')}</p>}<details><summary>{t('Identidade e verificação','Identity and check')}</summary><code>{profile.nodeId}</code>{report&&<p>{new Date(report.checkedAt).toLocaleTimeString(language==='en'?'en-GB':'pt-PT')}{report.error?' · '+report.error:''}</p>}</details>{onSelect&&<button type="button" disabled={busy||checking||!current||!report?.online} onClick={()=>onSelect(profile)}>{t('Selecionar nó','Select node')}</button>}</article>;})}</div>{result.conflicts?.length>0&&<p role="alert">{t('Um anúncio com endereço ou identidade conflituosa foi ignorado.','A conflicting endpoint or identity announcement was ignored.')}</p>}<button type="button" disabled={checking} onClick={()=>void run.current?.()}>{checking?t('A verificar…','Checking…'):t('Verificar agora','Check now')}</button><p className="muted">{t('Disponibilidade observada neste navegador. Isto não comprova cópias de ficheiros, remuneração ou máquinas independentes.','Availability observed in this browser. It does not prove file copies, rewards or independent machines.')}</p></section>;
}
