import {draftIsApplied} from './publication-drafts.js';
export const updateIntentForApp=app=>({operation:'UPDATE',appId:app.id,rootManifestId:app.rootManifestId,previousManifestId:app.current,revision:app.revision+1,author_pubkey:app.author_pubkey});
export function requireCurrentUpdateIntent(intent,app){
  if(!intent)return;
  const expected=app&&updateIntentForApp(app);
  if(!expected||!Object.keys(expected).every(key=>expected[key]===intent[key]))throw Error('A publicação já mudou desde esta operação. Atualiza a Biblioteca e consulta o histórico e o recibo antes de continuar. Não repitas o pagamento.');
}
export function receiptMatchesPublication(receipt,id,intent){return receipt.manifestId===id&&(intent?receipt.billing?.operation==='UPDATE'&&['appId','rootManifestId','previousManifestId','revision','author_pubkey'].every(key=>receipt.billing[key]===intent[key]):receipt.billing?.operation!=='UPDATE');}
export function resumePublication(draft,receipts=[]){return {...draft,paymentRequired:draft.paymentRequired??receipts.some(receipt=>receipt.manifestId===draft.id),ownershipRequired:draft.ownershipRequired??Boolean(draft.author)};}
export function publicationName(id,service,drafts=[]){
  if(service?.deployments?.find(item=>item.id===id)?.mode==='vault')return 'Cofre privado';
  return drafts.find(item=>item.id===id)?.name||service?.apps?.find(app=>app.history?.some(version=>version.deploymentId===id))?.name||service?.deployments?.find(item=>item.id===id)?.files?.map(file=>file.name).join(', ')||id.slice(0,12)+'…';
}
export function publicationProgress(draft,service,receipts=[]){
  const publication=service?.deployments?.find(item=>item.id===draft.id&&(item.author_pubkey||null)===draft.author);
  const receipt=receipts.find(item=>receiptMatchesPublication(item,draft.id,draft.updateIntent));
  const ownershipRequired=draft.ownershipRequired??Boolean(draft.author);
  const ownershipDone=!ownershipRequired||draftIsApplied(draft,service?.apps||[]);
  const paymentRequired=draft.paymentRequired===true;
  // A persisted confirmation is historical evidence, not a claim of a fresh
  // network check. A known receipt always resumes tracking, never another send.
  const paymentDone=!paymentRequired||receipt?.state==='CONFIRMED';
  // An exact applied UPDATE plus its recorded network confirmation is a
  // completed workflow during a temporary recheck. This never authorizes a
  // new version or claims that a historical receipt is currently confirmed.
  const historicalCompletion=Boolean(draft.updateIntent&&ownershipRequired&&ownershipDone&&['RECHECK_REQUIRED','CHECK_UNAVAILABLE'].includes(receipt?.state)&&Number.isFinite(receipt.lastConfirmed?.at)&&receipt.lastConfirmed.at>0&&receipt.lastConfirmed.confirmations>=10);
  const complete=Boolean(publication)&&ownershipDone&&(paymentDone||historicalCompletion);
  return {publication,receipt,ownershipRequired,ownershipDone,paymentRequired,paymentDone,historicalCompletion,complete,
    stage:!publication?'missing':complete?'complete':paymentRequired&&!paymentDone?(receipt?'tracking':'payment'):!ownershipDone?'ownership':'complete'};
}
export const progressLabel=progress=>({missing:'Conteúdo indisponível',payment:'Pagamento por concluir',tracking:'A acompanhar pagamento — não pagar novamente',ownership:'Autoria por concluir',complete:'Concluído'})[progress.stage];
