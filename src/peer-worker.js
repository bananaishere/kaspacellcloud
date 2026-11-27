import {analyseFiles,encodeStripeSlice,reconstructStripe} from '../protocol/manifest.js';
import {inspectPublicPackage} from './package-inspection.js';
self.onmessage=async({data})=>{
 const {id,operation,...args}=data;
 try{
  let result,transfer=[];
  if(operation==='inspect')result=await inspectPublicPackage(args.file,{progress:progress=>self.postMessage({id,progress})});
  else if(operation==='analyse')result=await analyseFiles(args.files,{author:args.author,mode:args.mode,progress:progress=>self.postMessage({id,progress})});
  else if(operation==='encode'){
   result=await encodeStripeSlice(args.file,args.entry,args.index);transfer=result.map(cell=>cell.bytes.buffer);
  }else if(operation==='decode'){
   result=reconstructStripe(args.stripe,args.available);transfer=[result.buffer];
  }else throw Error('INVALID_WORKER_OPERATION');
  self.postMessage({id,result},transfer);
 }catch(error){self.postMessage({id,error:error.message});}
};
