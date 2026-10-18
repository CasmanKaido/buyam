import {createPriceReceipt} from '../../../../../lib/price-receipt';
import {receiptKey} from '../../../../../lib/cart-estimate';
import {limitedJSON} from '../../../../../lib/request-body';
import { checkOrigin, requireCustomer } from '../../../../../lib/auth';
import {requireUsage,consumeUsage} from '../../../../../lib/usage';
import {providerDailyLimit} from '../../../../../lib/usage-policy';
import {productTarget} from '../../../../../lib/product-import';
import { retrieveProductWithProvider } from '../../../../../lib/product-import';
import { failure } from '../../../../../lib/server';
export const runtime='nodejs';
let inFlight=0;
export async function POST(req:Request){
 try{
  checkOrigin(req);const user=await requireCustomer(req);
  const input=await limitedJSON(req,6000);productTarget(input.url);
  if(inFlight>=3)return Response.json({error:'Product lookup is busy. Try again shortly or enter details manually.'},{status:429,headers:{'Retry-After':'60','Cache-Control':'no-store'}});
  inFlight++;try{await requireUsage('import',user.id);const product=await retrieveProductWithProvider(input.url,process.env.FIRECRAWL_API_KEY,fetch,async()=> (await consumeUsage('provider',user.id,providerDailyLimit(process.env.FIRECRAWL_DAILY_LIMIT))).allowed);return Response.json({...product,price_receipt:createPriceReceipt(product,user.id,receiptKey())},{headers:{'Cache-Control':'no-store'}})}finally{inFlight--}
 }catch(error){return failure(error)}
}
