import fs from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import {RegistryJournal} from './registry-journal.mjs';
export class Versions {
  constructor(file,storage,{identityFile,publicKey=''}={}){this.file=file;this.storage=storage;this.apps=[];this.operations=Promise.resolve();if(storage.cluster?.putRegistry)this.journal=new RegistryJournal({file:file+'.journal.json',cluster:storage.cluster,identityFile:identityFile||path.join(path.dirname(file),'version-identity.private.json'),publicKey});}
  async load(){try{this.apps=JSON.parse(await fs.readFile(this.file,'utf8'));}catch(e){if(e.code!=='ENOENT')throw e;}if(this.journal){this.apps=(await this.journal.load(this.apps)).apps;try{await this.save();this.mirrorError=false;}catch{this.mirrorError=true;}}return this.apps;}
  async save(){await fs.mkdir(path.dirname(this.file),{recursive:true});const temp=this.file+'.tmp';await fs.writeFile(temp,JSON.stringify(this.apps,null,2));await fs.rename(temp,this.file);}
  change(args){const operation=this.operations.then(()=>this.changeOne(args));this.operations=operation.catch(()=>{});return operation;}
  status(){if(!this.journal)return {mode:'legacy-local'};const {apps,...state}=this.journal.state();return {mode:'signed-replicated',mirrorError:Boolean(this.mirrorError),...state};}
  async repair(){return this.journal?this.journal.repair():{registryReplicasRepaired:0};}
  async changeOne({appId,deploymentId,name}){
    if(!appId&&(typeof name!=='string'||!name.trim()||name.length>80))throw Error('INVALID_APP_NAME');
    await this.storage.manifest(deploymentId);
    if(this.journal){const app=await this.journal.change({appId,deploymentId,name});this.apps=this.journal.state().apps;try{await this.save();this.mirrorError=false;}catch{this.mirrorError=true;}return app;}
    let app;
    if(appId){app=this.apps.find(a=>a.id===appId);if(!app)throw Error('APP_NOT_FOUND');}
    else {if(typeof name!=='string'||!name.trim()||name.length>80)throw Error('INVALID_APP_NAME');app={id:randomUUID(),name:name.trim(),current:deploymentId,history:[]};}
    const previous=structuredClone(this.apps);
    if(!appId)this.apps.push(app);
    app.current=deploymentId;app.history.push({deploymentId,at:new Date().toISOString()});
    try{await this.save();}catch(e){this.apps=previous;throw e;}
    return app;
  }
}
