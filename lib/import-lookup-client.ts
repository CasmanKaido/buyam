import type {ImportedProduct} from './product-import';
import {productTarget} from './product-import.ts';
export const lookupStorageKey='buyam-pending-product-lookup-v1';
export type PendingLookup={requestId:string;url:string;itemId?:string;jobId?:string;createdAt:number};
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[1-5][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
export function restoreLookup(raw:string|null,now=Date.now()):PendingLookup|null{
 try{const value=JSON.parse(raw??'null');if(!value||!uuid.test(value.requestId)||!Number.isFinite(value.createdAt)||value.createdAt>now||now-value.createdAt>=3600000||value.jobId!==undefined&&!uuid.test(value.jobId)||value.itemId!==undefined&&(typeof value.itemId!=='string'||value.itemId.length>100))return null;return {requestId:value.requestId,url:productTarget(value.url).url,createdAt:value.createdAt,...(value.itemId!==undefined?{itemId:value.itemId}:{}),...(value.jobId?{jobId:value.jobId}:{})}}catch{return null}
}
export class LookupEndedError extends Error{}
function pause(signal:AbortSignal){return new Promise<void>((resolve,reject)=>{if(signal.aborted){reject(new Error('Lookup interrupted'));return}const finish=()=>{signal.removeEventListener('abort',abort);resolve()},timer=setTimeout(finish,3000),abort=()=>{clearTimeout(timer);reject(new Error('Lookup interrupted'))};signal.addEventListener('abort',abort,{once:true})})}
export async function readProductLookup(pending:PendingLookup,signal:AbortSignal,save:(value:PendingLookup|null)=>void,progress:(message:string)=>void,request:typeof fetch=fetch):Promise<ImportedProduct>{
 let jobId=pending.jobId;
 if(!jobId){
  const response=await request('/api/v1/products/import-jobs',{method:'POST',signal,headers:{'Content-Type':'application/json','Idempotency-Key':pending.requestId},body:JSON.stringify({url:pending.url})}),data=await response.json();
  if(response.status===503&&data.disabled===true){
   save(null);progress('Reading the listing. This can take a moment.');
   const legacy=await request('/api/v1/products/import',{method:'POST',signal,headers:{'Content-Type':'application/json'},body:JSON.stringify({url:pending.url})}),product=await legacy.json();if(!legacy.ok)throw new Error(product.error);return product;
  }
  if(!response.ok)throw new Error(data.error||'The lookup could not be saved. Try again.');
  if(!uuid.test(data.id))throw new Error('The lookup could not be saved. Try again.');
  jobId=data.id;save({...pending,jobId});
 }
 for(;;){
  if(signal.aborted)throw new Error('Lookup interrupted');
  const response=await request('/api/v1/products/import-jobs?id='+encodeURIComponent(jobId!),{signal,cache:'no-store'}),data=await response.json();
  if(!response.ok){if(response.status===404||response.status===403||response.status===401)throw new LookupEndedError(data.error||'Sign in again to reopen this lookup.');throw new Error(data.error||'Lookup updates are unavailable. Resume the saved lookup.');}
  if(['ready','manual'].includes(data.status)&&data.result)return data.result;
  if(data.status==='failed')throw new LookupEndedError('This lookup ended or expired. Try a new lookup or enter the item manually.');
  if(!['queued','running'].includes(data.status))throw new Error('Lookup updates are unavailable. Resume the saved lookup.');
  progress(data.status==='queued'?'Your lookup is queued. You can refresh this page and return to it.':'Reading the listing. Your progress is saved if you refresh this page.');
  await pause(signal);
 }
}
