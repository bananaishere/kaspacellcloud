// Read-only readiness check + disposable files. No wallet, prepare, sign or send calls.
import fs from 'node:fs/promises';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import AdmZip from 'adm-zip';
import {hash} from '../lab/lib/integrity.mjs';
import {CELL,K,N} from '../lab/lib/codec.mjs';
const base=new URL(process.argv[2]||'http://127.0.0.1:6070');
if(base.protocol!=='http:'||!['127.0.0.1','localhost'].includes(base.hostname)||base.username||base.password||base.pathname!=='/'||base.search||base.hash)throw Error('LOCAL_TESTNET_API_REQUIRED');
const read=async(route,body)=>{const response=await fetch(base.origin+'/api/'+route,{method:body?'POST':'GET',headers:body?{'Content-Type':'application/json'}:{},body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(20000)});if(!response.ok)throw Error('LOCAL_API_'+response.status);return response.json();};
const [config,status,receipts]=await Promise.all([read('kaspa/config'),read('status'),read('kaspa/receipts',{})]);
const rpc=config.rpcConfigured?await read('kaspa/status',{}):null;
const root=path.resolve(import.meta.dirname,'../.local/local-testnet',String(Date.now()));await fs.mkdir(root,{recursive:true});
const run=randomUUID(),html=Buffer.from('<!doctype html><html lang="pt"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>CellCloud — ensaio local testnet</title><style>body{font:18px system-ui;background:#142422;color:#eaf8f5;max-width:800px;margin:12vh auto;padding:24px}h1{color:#6cc7ba}code{overflow-wrap:anywhere}</style><h1>Conteúdo reconstruído pelo gateway local</h1><p>Este ficheiro pertence ao ensaio de upload, pagamento testnet e recuperação de células.</p><p>Identificador do ensaio: <code>'+run+'</code></p><p>Esta página não comprova um pagamento. A confirmação está no recibo da aplicação.</p></html>');
const zip=new AdmZip();zip.addFile('index.html',html);zip.addFile('ensaio.txt',Buffer.from('CellCloud local testnet run '+run));const bytes=zip.toBuffer(),file=path.join(root,'cellcloud-teste-local.zip');await fs.writeFile(file,bytes);
const checks={sixLocalNodes:status.nodes?.filter(node=>node.online).length===6,testnet10:config.networkId==='testnet-10'&&rpc?.networkId==='testnet-10',rpcConfigured:config.rpcConfigured===true,destinationsConfigured:config.destinationsConfigured===true,explicitSendEnabled:config.testnetBroadcastEnabled===true};
const report={at:new Date().toISOString(),ready:Object.values(checks).every(Boolean),checks,file,run,zipBytes:bytes.length,zipSha256:hash(bytes),htmlSha256:hash(html),expectedTier:'MICRO',priceTestKas:'50.00000000',treasuryTestKas:'2.50000000',poolTestKas:'47.50000000',networkFee:'calculated during review',cellBytes:CELL,dataCells:K,totalCells:N,treasuryAddress:config.treasuryAddress,poolAddress:config.poolAddress,existingReceiptCount:receipts.receipts.length,walletRequests:0,paymentDraftRequests:0,broadcastRequests:0,extensionValidation:'Human action in Chrome required',externalInfrastructure:'Cancelled by user; local test only'};
await fs.writeFile(path.join(root,'readiness.json'),JSON.stringify(report,null,2));console.log(JSON.stringify({ready:report.ready,checks,file,report:path.join(root,'readiness.json'),priceTestKas:report.priceTestKas,broadcastRequests:0}));if(!report.ready)process.exitCode=1;
