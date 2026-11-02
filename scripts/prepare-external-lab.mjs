// Configuration preparation only: no sockets, subprocesses or certificate calls.
import fs from 'node:fs/promises';
import path from 'node:path';
import {randomBytes} from 'node:crypto';

export async function prepareExternalLab(){
  const project=path.resolve(import.meta.dirname,'..'),parent=path.join(project,'.local/external-standby');await fs.mkdir(parent,{recursive:true});const root=await fs.mkdtemp(path.join(parent,'plan-'));
  const proxyTemplate=await fs.readFile(path.join(project,'config/external/nginx-node.conf.example'),'utf8');
  const secret=()=>randomBytes(32).toString('hex');
  const writeEnv=async(file,values)=>{const text=Object.entries(values).map(([key,value])=>{if(/[\r\n#]/.test(String(value)))throw Error('INVALID_ENV_VALUE');return key+'='+value;}).join('\n')+'\n';await fs.writeFile(file,text,{mode:0o600,flag:'wx'});};
  const stages=[];
  for(const stage of [1,2]){
    const directory=path.join(root,'stage-'+stage),local=path.join(directory,'local'),remote=path.join(directory,'remote');await fs.mkdir(local,{recursive:true});await fs.mkdir(remote,{recursive:true});
    const localIds=stage===1?[0,1,2,3,4]:[0,1,2],remoteIds=stage===1?[5]:[3,4,5],base=stage===1?6431:6551,api=stage===1?6420:6540,gateway=api+1,frontend=stage===1?5192:5193;
    const nodes=[];
    for(let id=0;id<6;id++){
      const isLocal=localIds.includes(id),hostname='node'+id+'.external.example.invalid',port=isLocal?base+id:5231+remoteIds.indexOf(id),token=secret();
      const data=isLocal?path.join(local,'data','node-'+id).replaceAll('\\','/'):`.local/external-stage-${stage}/node-${id}`;
      nodes.push({id,url:isLocal?'http://127.0.0.1:'+port:'https://'+hostname,token});
      await writeEnv(path.join(isLocal?local:remote,'.env.node-'+id+'.local'),{CELLCLOUD_NODE_ID:id,CELLCLOUD_NODE_DATA_DIR:data,CELLCLOUD_NODE_PORT:port,CELLCLOUD_NODE_BIND_HOST:'127.0.0.1',CELLCLOUD_NODE_TOKEN:token,CELLCLOUD_NODE_QUOTA_BYTES:1073741824,CELLCLOUD_ENABLE_OWNERSHIP_SYNC:'true'});
      if(!isLocal)await fs.writeFile(path.join(remote,'nginx-node-'+id+'.conf'),proxyTemplate.replaceAll('NODE_HOST',hostname).replaceAll('NODE_PORT',String(port)),{flag:'wx'});
    }
    const nodeFile=path.join(local,'nodes.private.json');await fs.writeFile(nodeFile,JSON.stringify(nodes,null,2),{mode:0o600,flag:'wx'});
    await writeEnv(path.join(local,'.env.coordinator.local'),{CELLCLOUD_API_PORT:api,CELLCLOUD_GATEWAY_PORT:gateway,CELLCLOUD_GATEWAY_PUBLIC_PORT:gateway,CELLCLOUD_FRONTEND_PORT:frontend,CELLCLOUD_BIND_HOST:'127.0.0.1',CELLCLOUD_DATA_DIR:path.join(local,'coordinator').replaceAll('\\','/'),CELLCLOUD_NODES_FILE:nodeFile.replaceAll('\\','/'),CELLCLOUD_GATEWAY_DOMAIN:'localhost',CELLCLOUD_GATEWAY_SCHEME:'http',CELLCLOUD_ALLOWED_ORIGINS:`http://127.0.0.1:${frontend},http://localhost:${frontend}`,CELLCLOUD_ACCESS_TOKEN:secret(),CELLCLOUD_ENABLE_EXPERIMENTAL_OWNERSHIP:'true',CELLCLOUD_ENABLE_OWNED_ALIASES:'true',CELLCLOUD_ENABLE_OWNERSHIP_SYNC:'true',CELLCLOUD_OWNERSHIP_DOMAIN:'http://127.0.0.1:'+frontend,CELLCLOUD_REPAIR_INTERVAL_MS:5000,CELLCLOUD_ALLOW_DEGRADED_WRITES:'false',CELLCLOUD_KASPA_RPC_URL:'',CELLCLOUD_ENABLE_TESTNET_BROADCAST:'false',CELLCLOUD_PUBLIC_API_URL:''});
    const plan={stage,status:'STANDBY_WAN_NOT_RUN',directory,localIds,remoteIds,positionsPerStripe:{local:localIds.length*5,remote:remoteIds.length*5,required:10},ports:{api,gateway,frontend},remoteHostsConfigured:false,tlsValidated:false,servicesStarted:false};stages.push(plan);
  }
  const plan={status:'STANDBY_AWAITING_EXTERNAL_HOSTNAME_AND_TLS',root,local5191Unchanged:true,stages,remaining:['External machine and network','Real hostnames and DNS','Valid TLS certificates and proxy validation','Authenticated WAN healthcheck','External failure and recovery evidence']};
  await fs.writeFile(path.join(root,'plan.json'),JSON.stringify(plan,null,2),{flag:'wx'});return plan;
}
if(process.argv[1]&&path.resolve(process.argv[1])===path.resolve(import.meta.filename)){const plan=await prepareExternalLab();console.log(JSON.stringify({status:plan.status,root:plan.root,stages:plan.stages.map(stage=>({stage:stage.stage,localIds:stage.localIds,remoteIds:stage.remoteIds})),servicesStarted:false}));}
