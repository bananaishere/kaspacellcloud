// Deterministically hold the maintenance gate, without slowing disks or changing production APIs.
import {Maintenance} from '../../lab/lib/maintenance.mjs';
Maintenance.prototype.start=function(){
  process.on('message',message=>{
    if(typeof message?.maintenanceRunning!=='boolean')return;
    if(message.maintenanceRunning&&!this.running)this.idle=new Promise(resolve=>{this.resolveIdle=resolve;});
    if(!message.maintenanceRunning){this.resolveIdle?.();this.resolveIdle=null;}
    this.running=message.maintenanceRunning;
    process.send?.({maintenanceRunning:this.running});
  });
};
await import('../../lab/server.mjs');
