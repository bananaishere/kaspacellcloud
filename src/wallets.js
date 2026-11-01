import {accountScript,verifyPaymentReview,verifySignedReview} from './wallet-verifier.js';
export function normalizeNetwork(network){const value=typeof network==='string'?network:'';return ['testnet-10','kaspa_testnet_10','kaspa_testnet10'].includes(value)?'testnet-10':['mainnet','kaspa_mainnet'].includes(value)?'mainnet':value||'unknown';}
export function detectWallets(host=window){
  const result=[];
  if(host.kasware&&typeof host.kasware.requestAccounts==='function')result.push({id:'kasware',name:'KasWare',provider:host.kasware});
  if(host.kastle&&typeof host.kastle.connect==='function'&&typeof host.kastle.getAccount==='function')result.push({id:'kastle',name:'Kastle',provider:host.kastle});
  return result;
}
export class WalletConnection {
  constructor(host,onChange=()=>{}){this.host=host;this.onChange=onChange;this.epoch=0;this.session=null;this.cleanups=[];}
  clear(){this.epoch++;for(const cleanup of this.cleanups)cleanup();this.cleanups=[];this.session=null;this.onChange(null);}
  dispose(){this.clear();}
  async read(wallet){
    if(typeof wallet.provider.getNetwork!=='function')throw Error('A carteira não permite verificar a rede.');
    if(wallet.id==='kasware'&&typeof wallet.provider.getAccounts!=='function')throw Error('Esta versão da KasWare não permite rever a conta ligada.');
    const network=normalizeNetwork(await wallet.provider.getNetwork());
    const address=wallet.id==='kastle'?(await wallet.provider.getAccount())?.address:(await wallet.provider.getAccounts())?.[0];
    if(normalizeNetwork(await wallet.provider.getNetwork())!==network)throw Error('A rede mudou durante a leitura da carteira.');
    accountScript(address);return {id:wallet.id,name:wallet.name,address,network,signingSupported:wallet.id==='kastle'?typeof wallet.provider.signTx==='function':typeof wallet.provider.signPskt==='function'};
  }
  async connect(id){
    this.clear();const epoch=this.epoch,wallet=detectWallets(this.host).find(w=>w.id===id);if(!wallet)throw Error('Carteira não detetada neste navegador.');
    if(wallet.id==='kastle'){if(await wallet.provider.connect()!==true)throw Error('Ligação recusada pela carteira.');}
    else {const accounts=await wallet.provider.requestAccounts();if(!Array.isArray(accounts)||!accounts.length)throw Error('Ligação recusada pela carteira.');}
    const snapshot=await this.read(wallet);if(epoch!==this.epoch||this.host[id]!==wallet.provider)throw Error('A carteira mudou durante a ligação.');
    const invalidate=()=>{if(this.session?.wallet===wallet)this.clear();};
    if(typeof wallet.provider.on==='function'&&(typeof wallet.provider.removeListener==='function'||typeof wallet.provider.off==='function'))for(const event of ['accountsChanged','networkChanged','chainChanged','disconnect','kas:account_changed','kas:network_changed']){wallet.provider.on(event,invalidate);this.cleanups.push(()=>{try{(wallet.provider.removeListener||wallet.provider.off).call(wallet.provider,event,invalidate);}catch{}});}
    this.session={wallet,snapshot};this.onChange(snapshot);return snapshot;
  }
  async current(){
    const session=this.session,epoch=this.epoch;if(!session)throw Error('Liga primeiro a carteira.');
    const next=await this.read(session.wallet);
    if(epoch!==this.epoch||this.session!==session||this.host[next.id]!==session.wallet.provider||next.address!==session.snapshot.address||next.network!==session.snapshot.network){this.clear();throw Error('Conta ou rede alterada. Liga novamente a carteira.');}
    return next;
  }
  async signReview(plan,expected,{approved=false}={}){
    if(!approved)throw Error('Confirma primeiro a revisão da transação.');
    const current=await this.current();if(current.network!=='testnet-10'||current.address!==expected.address)throw Error('É necessária a conta revista na testnet-10.');
    verifyPaymentReview(plan,expected);
    const session=this.session,epoch=this.epoch,p=session.wallet.provider;let signed;
    if(current.id==='kastle'){if(typeof p.signTx!=='function')throw Error('Esta versão da Kastle não permite assinar sem enviar.');signed=await p.signTx('testnet-10',plan.unsignedJson);}
    else {if(typeof p.signPskt!=='function')throw Error('Esta versão da KasWare não suporta signPskt.');signed=await p.signPskt({txJsonString:plan.unsignedJson,options:{signInputs:plan.signInputs}});}
    if(epoch!==this.epoch||this.session!==session)throw Error('A carteira mudou durante a assinatura.');await this.current();
    verifyPaymentReview(plan,expected);verifySignedReview(plan.unsignedJson,signed);return {signedJson:signed,broadcast:false};
  }
}
