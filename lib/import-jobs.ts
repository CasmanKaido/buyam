import type {ImportedProduct} from './product-import.ts';
import {productTarget} from './product-import.ts';
export type ImportJob={id:string;customer_id:string;request_id:string;url:string;status:'queued'|'running'|'ready'|'manual'|'failed';attempts:number;created_at:string;expires_at:string;available_at:string;lease_token:string|null;lease_until:string|null;result:ImportedProduct|null;result_code:string};
export const importJobLifetimeMs=60*60000;
export function importRequestId(value:unknown){if(typeof value!=='string'||!/^\w{8}-\w{4}-[1-5]\w{3}-[89ab]\w{3}-\w{12}$/i.test(value)||!/^[a-f0-9-]+$/i.test(value))throw new Error('Invalid lookup request.');return value;}
export function publicImportJob(job:ImportJob,now=Date.now()){
 const expired=Date.parse(job.expires_at)<=now;
 return {id:job.id,url:job.url,status:expired?'failed' as const:job.status,created_at:job.created_at,expires_at:job.expires_at,result:!expired&&['ready','manual'].includes(job.status)?job.result:null};
}
// A worker result must retain the exact requested product/selected option URL.
export function importJobResult(value:ImportedProduct,url:string):ImportedProduct{
 if(!value||productTarget(value.url).url!==url||!['page','provider','manual'].includes(value.source)||typeof value.title!=='string'||value.title.length>300||JSON.stringify(value).length>16000)throw new Error('Invalid product lookup result');
 const {price_receipt,...result}=value;return result;
}
export type ImportWorkerStore={claim:()=>Promise<ImportJob|null>;settle:(job:ImportJob,result:ImportedProduct|null)=>Promise<boolean>;allowProvider:(actor:string)=>Promise<boolean>};
export async function runImportJob(store:ImportWorkerStore,retrieve:(url:string,allow:()=>Promise<boolean>)=>Promise<ImportedProduct>){
 const job=await store.claim();if(!job)return {processed:0,settled:0};
 let result:ImportedProduct|null=null;
 try{result=importJobResult(await retrieve(job.url,()=>store.allowProvider(job.customer_id)),job.url)}catch{/* Retry infrastructure failures, never persist provider errors or raw bodies. */}
 const settled=await store.settle(job,result);return {processed:1,settled:settled?1:0};
}
