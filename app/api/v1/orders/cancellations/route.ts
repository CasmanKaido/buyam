import { randomUUID } from 'node:crypto';
import { withWorkflowStore } from '../../../../../lib/workflow-store';
import { cancellationAction, customerOrder } from '../../../../../lib/order-workflow';
import { requireCustomer, checkOrigin } from '../../../../../lib/auth';
import { failure } from '../../../../../lib/server';
export async function POST(req:Request) {
 try{
  checkOrigin(req);const user=await requireCustomer(req),input=await req.json();
  const order=await withWorkflowStore({orderId:input.id},data=>{
   const order=data.orders.find(row=>row.id===input.id&&row.customer_id===user.id);
   if(!order)throw new Error('Order not found');
   cancellationAction(order,{action:'request_cancellation',expectedVersion:input.expectedVersion,reason:input.reason},randomUUID(),new Date().toISOString());
   return customerOrder(order);
  });
  return Response.json(order,{headers:{'Cache-Control':'no-store'}});
 }catch(e){return failure(e)}
}
