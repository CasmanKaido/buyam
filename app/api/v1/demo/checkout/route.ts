import { isDemo } from '../../../../../lib/demo-config';
import { withDemoStore } from '../../../../../lib/demo-store';
import { simulateCheckout, customerOrder } from '../../../../../lib/order-workflow';
import { requireCustomer, checkOrigin } from '../../../../../lib/auth';
import { failure } from '../../../../../lib/server';
export async function POST(req:Request) {
 if(!isDemo())return Response.json({error:'Not found'},{status:404});
 try{
  checkOrigin(req);const user=await requireCustomer(req),input=await req.json();
  const result=withDemoStore(data=>{
   const order=data.orders.find(row=>row.id===input.id&&row.customer_id===user.id);
   if(!order)throw new Error('Order not found');
   const quote=data.quotes.find(row=>row.id===order.quote_id);
   if(!quote||quote.status!=='accepted'||quote.accepted_revision!==order.quote_revision)throw new Error('Review and accept the current quotation before checkout.');
   const attempt=simulateCheckout(order,input,new Date().toISOString());
   return {order:customerOrder(order),attempt};
  });
  return Response.json(result,{headers:{'Cache-Control':'no-store'}});
 }catch(e){return failure(e)}
}
