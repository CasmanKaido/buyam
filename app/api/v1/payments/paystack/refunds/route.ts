import {checkOrigin,requireCustomer,requireOwner} from '../../../../../../lib/auth';
import {isDemo} from '../../../../../../lib/demo-config';
import {db,failure} from '../../../../../../lib/server';
import {testOrderId} from '../../../../../../lib/test-operations';
import {checkTestRefund,refundResponse,startTestRefund,type RefundRecord} from '../../../../../../lib/refunds';
export const runtime='nodejs';
const headers={'Cache-Control':'no-store'};
export async function GET(req:Request){try{
 if(isDemo())return new Response(null,{status:404,headers});
 const actor=await requireCustomer(req),url=new URL(req.url),run=testOrderId(url.searchParams.get('run'));
 const staff=url.searchParams.get('scope')==='owner';if(staff)await requireOwner(req);
 const rows:RefundRecord[]=await db(`paystack_test_refunds?run_id=eq.${run}${staff?'':`&customer_id=eq.${actor.id}`}&select=*&limit=1`,{signal:AbortSignal.timeout(10000)});
 return Response.json(rows.map(refundResponse),{headers});
}catch(e){return failure(e)}}
export async function POST(req:Request){try{
 if(isDemo())return new Response(null,{status:404,headers});
 checkOrigin(req);const actor=await requireOwner(req),input=await req.json();
 if(input.action==='start')return Response.json(refundResponse(await startTestRefund(testOrderId(input.run),actor.id)),{headers});
 if(input.action==='check')return Response.json(refundResponse(await checkTestRefund(testOrderId(input.id))),{headers});
 throw new Error('Choose a TEST refund action');
}catch(e){return failure(e)}}
