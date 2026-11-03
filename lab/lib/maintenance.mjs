export class Maintenance {
  constructor({cluster,storage,deployments,isBusy,registryRepair,intervalMs=30000}){this.cluster=cluster;this.storage=storage;this.deployments=deployments;this.isBusy=isBusy;this.registryRepair=registryRepair;this.intervalMs=intervalMs;this.running=false;this.last={state:'waiting'};this.totals={shardsRepaired:0,manifestsRepaired:0,registryReplicasRepaired:0};}
  start(){this.timer=setInterval(()=>{this.run().catch(()=>{});},this.intervalMs);this.timer.unref();}
  stop(){clearInterval(this.timer);}
  waitForIdle(){return this.idle||Promise.resolve();}
  async run(){
    if(this.running||this.isBusy())return {state:'busy'};
    this.running=true;this.idle=new Promise(resolve=>{this.resolveIdle=resolve;});const results=[];
    try{const nodes=await this.cluster.status();
      if(nodes.filter(n=>n.online).length<2){this.last={state:'insufficient_nodes',at:new Date().toISOString()};return this.last;}
      if(this.registryRepair&&!this.isBusy()){const registry=await this.registryRepair();this.totals.registryReplicasRepaired+=registry.registryReplicasRepaired||0;}
      const candidates=new Map([...this.deployments(),...(this.storage.allowDegraded?this.storage.repairStatus():[])].map(entry=>[entry.id,entry]));
      for(const d of candidates.values()){
        if(this.isBusy())break;
        try{const result=await this.storage.repair(d.id,{shouldYield:()=>this.isBusy()});this.totals.shardsRepaired+=result.repaired;this.totals.manifestsRepaired+=result.manifestReplicasRepaired||0;results.push({id:d.id,...result});}catch(e){results.push({id:d.id,error:e.message});}
      }
      this.last={state:this.isBusy()?'yielded':results.some(r=>r.error||r.missingCells||r.missingManifestNodes?.length)||nodes.some(n=>!n.online)?'degraded':'ok',onlineNodes:nodes.filter(n=>n.online).length,at:new Date().toISOString(),results};return this.last;
    }catch(e){this.last={state:'error',at:new Date().toISOString(),error:e.message};return this.last;}
    finally{this.running=false;this.resolveIdle?.();this.resolveIdle=null;}
  }
}
