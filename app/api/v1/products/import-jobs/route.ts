import {checkOrigin,requireCustomer} from '../../../../../lib/auth';
import {db,failure} from '../../../../../lib/server';
import {limitedJSON} from '../../../../../lib/request-body';
import {isDemo} from '../../../../../lib/demo-config';
import {productTarget} from '../../../../../lib/product-import';
import {importRequestId,publicImportJob,type ImportJob} from '../../../../../lib/import-jobs';
import {createPriceReceipt} from '../../../../../lib/price-receipt';
import {receiptKey} from '../../../../../lib/cart-estimate';
import {UsageLimitError} from '../../../../../lib/usage-policy';
export const runtime='nodejs';
function enabled(){return process.env.PRODUCT_IMPORT_JOBS_ENABLED==='true'&&!isDemo()}
function response(job:ImportJob,actor:string,status=200){
 const value=publicImportJob(job),result=value.result;
 // Reopening a saved result must not renew its original listing-price lifetime.
 const at=result?.retrieved_at?Date.parse(result.retrieved_at):NaN;
 return Response.json({...value,result:result?{...result,...(Number.isFinite(at)&&at<=Date.now()?{price_receipt:createPriceReceipt(result,actor,receiptKey(),at)}:{})}:null},{status,headers:{'Cache-Control':'no-store'}});
}
export async function POST(req:Request){try{
 checkOrigin(req);const actor=await requireCustomer(req);
 if(!enabled())return Response.json({disabled:true},{status:503,headers:{'Cache-Control':'no-store'}});
 const input=await limitedJSON(req,6000),url=productTarget(input.url).url,request=importRequestId(req.headers.get('Idempotency-Key'));
 const job=await db('rpc/enqueue_product_import',{method:'POST',body:JSON.stringify({actor:actor.id,request,target_url:url})});
 if(job.limited)throw new UsageLimitError('import',job.retry_after);
 return response(job,actor.id,202);
}catch(e){return failure(e)}}
export async function GET(req:Request){try{
 const actor=await requireCustomer(req),id=importRequestId(new URL(req.url).searchParams.get('id'));
 const [job]=await db(`product_import_jobs?id=eq.${id}&customer_id=eq.${actor.id}&select=*`);
 if(!job)return Response.json({error:'Lookup not found. Start a new lookup or enter the item manually.'},{status:404,headers:{'Cache-Control':'no-store'}});
 return response(job,actor.id);
}catch(e){return failure(e)}}
