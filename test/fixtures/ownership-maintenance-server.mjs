// Deterministically hold the maintenance gate, without slowing disks or changing production APIs.
import {Maintenance} from '../../lab/lib/maintenance.mjs';
Maintenance.prototype.start=function(){
  process.on('message',message=>{
    if(typeof message?.maintenanceRunning!=='boolean')return;
    this.running=message.maintenanceRunning;
    process.send?.({maintenanceRunning:this.running});
  });
};
await import('../../lab/server.mjs');
