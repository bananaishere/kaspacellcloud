import fs from 'node:fs/promises';
import {hash} from '../protocol/integrity.js';

const repo='https://api.github.com/repos/bananaishere/kaspacellcloud';
const branch='showcase-feed';
const endpoint='/contents/approved-showcase.json';
const token=process.env.SHOWCASE_GITHUB_TOKEN;
const statusText={
 listed:'This publication is already listed in the [CellCloud Showcase](https://kaspacell.cloud/#showcase).',
 accepted:'Your wallet authorization and public deployment passed verification. Your entry will appear in the [CellCloud Showcase](https://kaspacell.cloud/#showcase) when the directory refreshes. Closing this issue removes the listing.',
 SHOWCASE_CONSENT_REQUIRED:'A wallet authorization is missing. Open the publication in CellCloud, click **Submit to Showcase**, and approve the listing with the author wallet before submitting the new form.',
 SHOWCASE_CONSENT_EXPIRED:'The authorization expired before submission. Start again from **Submit to Showcase** in CellCloud and submit the new form after signing.',
 INVALID_SHOWCASE_CONSENT:'The authorization does not match the publication. Start again from the author wallet in CellCloud and leave the generated publication data intact.',
 PUBLIC_NODE_UNAVAILABLE:'The publication could not be verified from its public nodes. Check that a node is reachable from the public viewer, then create a new request from CellCloud.',
 PUBLIC_CONTENT_UNAVAILABLE:'The nodes replied, but the content could not be read. Check that the deploy opens in a new browser before submitting again.',
 VIEWER_UNAVAILABLE:'The public viewer did not respond. Check the publication link before submitting again.',
 rejected:'The submission could not be verified. Open the publication in CellCloud and generate a fresh Showcase request.',
};

function github(path,method='GET',body){
 return fetch(repo+path,{method,redirect:'error',signal:AbortSignal.timeout(10000),
  headers:{Accept:'application/vnd.github+json',Authorization:'Bearer '+token,'User-Agent':'CellCloud Showcase','Content-Type':'application/json'},
  ...(body?{body:JSON.stringify(body)}:{})});
}
async function requireOk(response){
 if(!response.ok)throw Error('GITHUB_HTTP_'+response.status);
 return response.json();
}

async function ensureBranch(){
 const existing=await github('/git/ref/heads/'+branch);
 if(existing.ok)return;
 if(existing.status!==404)throw Error('SHOWCASE_BRANCH_UNAVAILABLE');
 const source=await requireOk(await github('/git/ref/heads/main'));
 const created=await github('/git/refs','POST',{ref:'refs/heads/'+branch,sha:source.object.sha});
 if(!created.ok&&created.status!==422)throw Error('CANNOT_CREATE_SHOWCASE_BRANCH');
}

async function list(result){
 if(result.status==='accepted')await ensureBranch();
 for(let attempt=0;attempt<6;attempt++){
  const response=await github(endpoint+'?ref='+branch);
  const saved=response.status===404?null:await requireOk(response);
  const entries=saved?JSON.parse(Buffer.from(saved.content,'base64').toString('utf8')):[];
  if(!Array.isArray(entries))throw Error('INVALID_SHOWCASE_REGISTRY');
  const own=entries.find(entry=>entry.issue===result.issue);
  if(result.status==='withdrawn'&&!own)return;
  if(result.status==='accepted'&&entries.some(entry=>entry.rootManifestId===result.entry.rootManifestId&&entry.issue!==result.issue))return 'listed';
  const next=entries.filter(entry=>entry.issue!==result.issue);
  if(result.status==='accepted')next.unshift({...result.entry,issue:result.issue});
  if(JSON.stringify(next)===JSON.stringify(entries))return result.status;
  const update=await github(endpoint,'PUT',{branch,message:'Update verified Showcase entries',
   content:Buffer.from(JSON.stringify(next,null,2)+'\n').toString('base64'),...(saved?{sha:saved.sha}:{})});
  if(update.ok)return result.status;
  if(update.status!==409&&update.status!==422)throw Error('SHOWCASE_UPDATE_HTTP_'+update.status);
  await new Promise(resolve=>setTimeout(resolve,150*(attempt+1)));
 }
 throw Error('SHOWCASE_UPDATE_CONFLICT');
}

const result=JSON.parse(await fs.readFile(process.argv[2],'utf8'));
if(!Number.isSafeInteger(result.issue)||result.issue<1)throw Error('INVALID_ISSUE');
const issuePath='/issues/'+result.issue;
const current=await requireOk(await github(issuePath));
if((result.status==='withdrawn')!==(current.state==='closed'))process.exit(0);
if(result.status==='accepted'&&result.requestHash!==hash(current.title+'\n'+current.body))process.exit(0);
const status=['accepted','withdrawn'].includes(result.status)?await list(result):result.status;
if(result.status==='withdrawn')process.exit(0);
const text=(result.status==='rejected'&&Object.hasOwn(statusText,result.error)?statusText[result.error]:statusText[status])??statusText.rejected;
const comments=await requireOk(await github(issuePath+'/comments?per_page=30&sort=created&direction=desc'));
const previous=comments.find(comment=>comment.user?.login==='github-actions[bot]');
if(previous?.body!==text)await requireOk(await github(issuePath+'/comments','POST',{body:text}));
console.log('Showcase result:',status);
