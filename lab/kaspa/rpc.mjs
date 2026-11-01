import {sdk as k} from './payment.mjs';
export async function deadline(promise,ms=12000){let timer;try{return await Promise.race([promise,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('KASPA_RPC_TIMEOUT')),ms);})]);}finally{clearTimeout(timer);}}
export class ReadOnlyKaspaRpc {
  constructor({url='',factory=options=>new k.RpcClient(options)}={}){
    this.url=url;this.factory=factory;this.client=null;this.connecting=null;
    if(url){const parsed=new URL(url);if(parsed.username||parsed.password||parsed.hash||parsed.search||!['wss:','ws:'].includes(parsed.protocol)||parsed.protocol==='ws:'&&!['127.0.0.1','localhost','[::1]'].includes(parsed.hostname))throw Error('KASPA_RPC_REQUIRES_WSS_OR_LOCAL_WS');}
  }
  check(info){if(String(info.networkId)!=='testnet-10')throw Error('KASPA_RPC_WRONG_NETWORK');if(info.isSynced!==true||info.hasUtxoIndex!==true)throw Error('KASPA_RPC_NOT_READY');return info;}
  async connect(){
    if(!this.url)throw Error('KASPA_RPC_NOT_CONFIGURED');if(this.client)return this.client;if(this.connecting)return this.connecting;
    this.connecting=(async()=>{const rpc=this.factory({url:this.url,networkId:'testnet-10',encoding:k.Encoding.Borsh});try{await deadline(rpc.connect({blockAsyncConnect:true,strategy:'fallback',timeoutDuration:8000}));this.check(await deadline(rpc.getServerInfo()));this.client=rpc;return rpc;}catch(e){await deadline(rpc.disconnect(),1500).catch(()=>{});throw e;}})().finally(()=>this.connecting=null);
    return this.connecting;
  }
  async status(){const rpc=await this.connect();try{const info=this.check(await deadline(rpc.getServerInfo()));return {networkId:'testnet-10',isSynced:true,hasUtxoIndex:true,virtualDaaScore:String(info.virtualDaaScore),serverVersion:String(info.serverVersion||''),readOnly:true};}catch(e){await this.close();throw e;}}
  async snapshot(address){
    if(!k.Address.validate(address)||new k.Address(address).prefix!=='kaspatest'||new k.Address(address).version!=='PubKey')throw Error('TESTNET_SCHNORR_ADDRESS_REQUIRED');
    const rpc=await this.connect(),own=k.payToAddressScript(address).toJSON();
    try{
      this.check(await deadline(rpc.getServerInfo()));
      const [response,fees]=await Promise.all([deadline(rpc.getUtxosByAddresses({addresses:[address]})),deadline(rpc.getFeeEstimate({}))]);
      const info=this.check(await deadline(rpc.getServerInfo())),daa=BigInt(info.virtualDaaScore),entries=response.entries;
      if(!Array.isArray(entries)||entries.length>1000)throw Error('UTXO_RESPONSE_LIMIT');
      const utxos=[];const seen=new Set();
      for(const raw of entries){const e=raw.entry??raw,op=raw.outpoint??e.outpoint,spk=e.scriptPublicKey?.toJSON?.()??e.scriptPublicKey;
        if(!op||!/^[a-f0-9]{64}$/.test(op.transactionId)||!Number.isInteger(op.index)||op.index<0||op.index>4294967295)throw Error('RPC_INVALID_OUTPOINT');
        const id=op.transactionId+':'+op.index;if(seen.has(id))throw Error('RPC_DUPLICATE_UTXO');seen.add(id);
        const amount=BigInt(e.amount),score=BigInt(e.blockDaaScore);
        if(e.isCoinbase!==false||e.covenantId||amount<=0n||amount>18446744073709551615n||score<=0n||score>daa||spk?.version!==own.version||spk?.script!==own.script)continue;
        utxos.push({outpoint:{transactionId:op.transactionId,index:op.index},amount:amount.toString(),scriptPublicKey:own,blockDaaScore:score.toString(),isCoinbase:false});
      }
      const rate=Math.ceil(fees?.estimate?.normalBuckets?.[0]?.feerate);if(!Number.isSafeInteger(rate)||rate<1||rate>1000)throw Error('RPC_INVALID_FEE_RATE');
      return {networkId:'testnet-10',address,virtualDaaScore:daa.toString(),utxos,feeRate:rate,balanceSompi:utxos.reduce((sum,u)=>sum+BigInt(u.amount),0n).toString(),checkedAt:Date.now()};
    }catch(e){await this.close();throw e;}
  }
  async close(){const rpc=this.client;this.client=null;if(rpc)await deadline(rpc.disconnect(),1500).catch(()=>{});}
}
