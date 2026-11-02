// Local, non-broadcast verification against receipts already stored by the app.
// This script never calls wallet APIs, validate or broadcast.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
const base=new URL(process.argv[2]||'http://127.0.0.1:6070');
if(base.protocol!=='http:'||!['127.0.0.1','localhost'].includes(base.hostname)||base.pathname!=='/'||base.username||base.password||base.search||base.hash)throw Error('LOCAL_API_ORIGIN_REQUIRED');
async function request(route,body){
  const response=await fetch(base.origin+'/api/'+route,{method:body?'POST':'GET',headers:body?{'Content-Type':'application/json'}:{},body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(15000)});
  return {status:response.status,data:await response.json()};
}
const config=await request('kaspa/config');assert.equal(config.status,200);assert.equal(config.data.networkId,'testnet-10');
const before=await request('kaspa/receipts',{}),status=await request('status');assert.equal(before.status,200);assert.equal(status.status,200);
assert.ok(before.data.receipts.length>0,'At least one stored testnet receipt is required.');
const checks=[];
for(const receipt of before.data.receipts){
  const publication=status.data.deployments.find(item=>item.id===receipt.manifestId);assert.ok(publication,'Receipt publication missing');
  for(const tier of ['MICRO','STANDARD','HEAVY','UPDATE']){
    const result=await request('kaspa/prepare',{address:receipt.address,manifestId:receipt.manifestId,tier});
    assert.equal(result.status,400,'A previously paid publication must not produce another payment review');
    const expected=tier==='UPDATE'?'UPDATE_PAYMENT_DISABLED':tier===publication.recommendedTier?'PAYMENT_ALREADY_TRACKED':'TIER_DOES_NOT_MATCH_MANIFEST';
    assert.ok(result.data.error?.startsWith(expected),'Unexpected rejection: '+result.data.error);
    if(expected==='PAYMENT_ALREADY_TRACKED')assert.ok(result.data.error.endsWith(receipt.transactionId),'Rejection must identify the original receipt');
    checks.push({manifestId:receipt.manifestId,tier,result:expected});
  }
}
const after=await request('kaspa/receipts',{});assert.equal(after.status,200);
const ids=receipts=>receipts.map(item=>item.transactionId).sort();assert.deepEqual(ids(after.data.receipts),ids(before.data.receipts));
const evidence={at:new Date().toISOString(),receipts:before.data.receipts.length,checks,newReceipts:0,walletRequests:0,broadcastRequests:0};
const file=path.resolve(import.meta.dirname,'../.local/review/duplicate-payments.json');await fs.mkdir(path.dirname(file),{recursive:true});await fs.writeFile(file,JSON.stringify(evidence,null,2));
console.log(JSON.stringify({passed:true,receipts:evidence.receipts,checks:checks.length,newReceipts:0,walletRequests:0,broadcastRequests:0,evidence:file}));
