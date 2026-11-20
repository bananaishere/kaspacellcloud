import {useContext,useState} from 'react';
import {uiReact as React,LanguageContext} from './ui-language.jsx';

export function PeerOperatorTools({hello,url,busy}){
 const language=useContext(LanguageContext),t=(pt,en)=>language==='en'?en:pt,[message,setMessage]=useState('');
 async function copy(){try{await navigator.clipboard.writeText(JSON.stringify({networkId:hello.networkId,url,nodeId:hello.nodeId},null,2));setMessage('copied');}catch{setMessage('failed');}}
 const feedback={copied:t('Endereço e identidade copiados, sem token de upload.','Address and identity copied without the upload token.'),failed:t('Não foi possível copiar.','Could not copy.')};
 return <div className="peer-operator-tools">
  {hello&&<div className="access-note peer-copy-status"><h3>{t('Ligação atual','Current connection')}</h3><p>{url}</p><p>{url.startsWith('ws:')?t('Ligação local. Este endereço só funciona neste computador; não é um endpoint público.','Local connection. This address only works on this computer; it is not a public endpoint.'):t('Transporte WSS. A ligação neste browser não comprova alcance a partir de outra máquina ou rede.','WSS transport. A connection in this browser does not prove reachability from another machine or network.')}</p><button type="button" disabled={busy} onClick={copy}>{t('Copiar endereço e identidade','Copy address and identity')}</button></div>}
  <details><summary>{t('Diagnóstico sem pagamentos','Diagnostic without payments')}</summary><pre>node bin/cellcloud-node.mjs doctor --config cellcloud-node.json</pre><p>{t('Verifica a rede, a assinatura do handshake e a identidade esperada, quando configurada. Não inicia um nó, não carrega ficheiros e não consulta fundos ou envia transações.','Checks the network, signed handshake and expected identity when configured. It does not start a node, upload files, query funds or submit transactions.')}</p></details>
  {message&&<p role="status">{feedback[message]}</p>}
 </div>;
}
