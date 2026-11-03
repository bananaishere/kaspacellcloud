import {useEffect,useRef,useState} from 'react';
import {uiReact as React} from './ui-language.jsx';
import {request} from './service.js';
import {verifyOwnershipManifest,verifyOwnershipChallenge,ownershipError,walletOperationInProgress} from './ownership-client.js';
import {requireCurrentUpdateIntent} from './publication-progress.js';
export function OwnershipPanel({service,wallet,connection,refresh,selection,onApplied,onBusyChange,compact=false}){
  const {appId='',manifestId='',name='',updateIntent}=selection||{};
  const [review,setReview]=useState(null),[approved,setApproved]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[clock,setClock]=useState(Date.now());
  const pending=useRef(false),intent=useRef(0);
  useEffect(()=>()=>{intent.current++;},[]);
  const app=service?.apps?.find(item=>item.id===appId),ready=wallet?.network==='testnet-10'&&wallet?.messageSigningSupported;
  const publications=service?.deployments?.filter(item=>item.author_pubkey===wallet?.publicKey)||[];
  useEffect(()=>{intent.current++;setReview(null);setApproved(false);},[appId,manifestId,name,wallet?.address,wallet?.publicKey,wallet?.network,app?.revision,app?.current]);
  useEffect(()=>{if(!review)return;setClock(Date.now());const timer=setInterval(()=>setClock(Date.now()),1000);return()=>clearInterval(timer);},[review]);
  async function run(action){if(pending.current)return;pending.current=true;setBusy(true);onBusyChange?.(true);setMessage('A aguardar a carteira e a verificar os dados. Não precisas de clicar novamente.');try{await action();}catch(e){if(!walletOperationInProgress(e))setReview(null);setApproved(false);setMessage(ownershipError(e));}finally{pending.current=false;setBusy(false);onBusyChange?.(false);}}
  async function prepare(){
    requireCurrentUpdateIntent(updateIntent,app);
    const generation=intent.current,current=await connection.current.current();if(current.network!=='testnet-10'||!current.messageSigningSupported)throw Error('OWNERSHIP_COMPATIBLE_TESTNET_WALLET_REQUIRED');
    const selected=publications.find(item=>item.id===manifestId);if(!selected||selected.author_pubkey!==current.publicKey)throw Error('OWNERSHIP_MANIFEST_AUTHOR_MISMATCH');
    if(app&&(!app.ownershipVerified||app.author_pubkey!==current.publicKey))throw Error('ORIGINAL_AUTHOR_REQUIRED');
    const manifest=await request('ownership/publication?id='+encodeURIComponent(manifestId)),merkleRoot=await verifyOwnershipManifest(manifest,manifestId,current.publicKey);
    const rootManifestId=app?.rootManifestId||manifestId,originalMerkleRoot=app?await verifyOwnershipManifest(await request('ownership/publication?id='+rootManifestId),rootManifestId,current.publicKey):merkleRoot;
    const expected={operation:app?'UPDATE':'CREATE',manifestId,rootManifestId,originalMerkleRoot,merkleRoot,author_pubkey:current.publicKey,domain:location.origin,instanceId:service.ownership.instanceId,previousManifestId:app?.current||null,revision:app?app.revision+1:1,appId:app?.id||'owned-'+manifestId.slice(0,48),name:app?.name||name.trim()};
    const challenge=await request('ownership/challenge',{operation:expected.operation,manifestId,rootManifestId,author_pubkey:current.publicKey,name:expected.name});
    await connection.current.current();verifyOwnershipChallenge(challenge,expected);
    if(generation!==intent.current)throw Error('OWNERSHIP_SELECTION_CHANGED');
    setReview({challenge,expected});setApproved(false);setMessage('Revisão preparada. Confirma os dados antes de assinar.');
  }
  async function sign(){
    requireCurrentUpdateIntent(updateIntent,app);
    const saved=review,generation=intent.current;if(!saved||!approved)throw Error('OWNERSHIP_REVIEW_APPROVAL_REQUIRED');
    const proof=await connection.current.signOwnership(saved.challenge,saved.expected,{approved});
    if(generation!==intent.current)throw Error('OWNERSHIP_SELECTION_CHANGED');
    const result=await request('ownership/authorize',proof);
    if(result.cryptographicOwnershipVerified!==true||result.stableAliasChanged!==true||result.paymentEnabled!==false||result.appId!==saved.expected.appId||result.currentManifestId!==saved.expected.manifestId||result.revision!==saved.expected.revision)throw Error('OWNERSHIP_RESPONSE_NOT_VERIFIED');
    setReview(null);setApproved(false);setMessage('Autoria verificada. Endereço estável atualizado sem pagamento.');await refresh();onApplied?.(result);
  }
  return <section className="publication-entry space-y-4" aria-label={compact?"Autorização de autoria":undefined} aria-labelledby={compact?undefined:"ownership-title"}>
    {!compact&&<><h3 id="ownership-title" className="text-lg font-bold">Rever e autorizar</h3>
    <p>Assinas uma mensagem de autorização. A prova liga a chave da carteira à aplicação e à versão escolhida. Não é uma transação nem movimenta KAS.</p></>}
    {!ready&&<><p>Liga uma carteira testnet-10 com chave pública e assinatura de mensagens compatível.</p><button type="button" onClick={()=>window.dispatchEvent(new Event('cellcloud:open-wallet'))}>Ligar carteira para autoria</button></>}
    {(!review||clock>=review.challenge.expiresAt)&&<div className="version-form">
      <strong>{app?.name||name}</strong>
      <p>{app?'A alteração mantém o mesmo endereço. Revê a versão antes de assinar.':'O nome e o conteúdo ficam vinculados à tua assinatura. Só depois aparece como concluído na Biblioteca.'}</p>
      {ready&&!publications.some(item=>item.id===manifestId)&&<p role="alert">Liga a mesma conta que carregou este ficheiro para concluir a autoria.</p>}
      <button type="button" disabled={busy||!ready||!publications.some(item=>item.id===manifestId)||(!appId&&!name.trim())} onClick={()=>run(prepare)}>{busy?'A processar…':'Preparar revisão de autoria'}</button>
    </div>}
    {review&&clock<review.challenge.expiresAt&&<div className="publication-entry space-y-3">
      <strong>Revisão de autoria — sem pagamento</strong>
      <p>Operação: {review.expected.operation} · {review.expected.name} · revisão {review.expected.revision}</p>

      <details className="technical-details"><summary>Detalhes técnicos da autorização</summary><code>Domínio: {review.expected.domain}</code><code>Aplicação: {review.expected.appId}</code>
      <code>Raiz original: {review.expected.rootManifestId}</code><code>Versão anterior: {review.expected.previousManifestId||'—'}</code><code>Nova versão: {review.expected.manifestId}</code>
      <code>Merkle original: {review.expected.originalMerkleRoot}</code><code>Merkle nova: {review.expected.merkleRoot}</code><code>Autor: {review.expected.author_pubkey}</code>
      <details><summary>Mensagem integral a assinar</summary><pre className="ownership-message">{review.challenge.message}</pre></details></details>
      <label className="wallet-confirm"><input type="checkbox" checked={approved} disabled={busy} onChange={e=>setApproved(e.target.checked)}/>Confirmei a aplicação, a versão e a autorização. A assinatura permite aplicar esta alteração e não envia KAS.</label>
      <button type="button" disabled={busy||!approved||clock>=review.challenge.expiresAt||!ready} onClick={()=>run(sign)}>{busy?'A processar…':'Assinar autoria e aplicar versão'}</button>
      {clock>=review.challenge.expiresAt&&<p>A revisão de autoria expirou. Prepara uma nova.</p>}
    </div>}
    <p role="status" aria-live="polite">{message}</p>
  </section>;
}
