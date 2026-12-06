// Browser-specific guidance and node-list filtering for the deploy storage card.
// Keep this pure so the UI wording can be tested without a browser.

export function browserKind({userAgent='',brave=false}={}){
 const ua=String(userAgent||'');
 if(brave)return 'brave';
 if(/firefox|fxios/i.test(ua))return 'firefox';
 if(/edg\//i.test(ua))return 'edge';
 if(/opr\//i.test(ua))return 'opera';
 if(/samsungbrowser/i.test(ua))return 'samsung';
 if(/chrome|crios/i.test(ua))return 'chrome';
 if(/safari/i.test(ua))return 'safari';
 return 'other';
}

export function isCompatibleDeployNode(node,paymentContext){
 return Boolean(node?.nodeId)&&node.cellPlacementVersion===1&&node.paymentContext===paymentContext;
}

export function splitDeployNodes(nodes,paymentContext){
 const compatible=[],unavailable=[];
 for(const node of Array.isArray(nodes)?nodes:[]){
  if(!node?.nodeId)continue;
  (isCompatibleDeployNode(node,paymentContext)?compatible:unavailable).push(node);
 }
 return {compatible,unavailable};
}
