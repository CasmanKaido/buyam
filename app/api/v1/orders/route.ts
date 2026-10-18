import {browseRecords} from '../../../../lib/browse-records';
import {pageQuery} from '../../../../lib/record-page';
import { randomUUID } from 'node:crypto';
import { recordStaffActivity } from '../../../../lib/owner-overview';
import { stageLabel } from '../../../../lib/order-workflow';
import { isDemo } from '../../../../lib/demo-config';
import { withWorkflowStore } from '../../../../lib/workflow-store';
import { updateDemoOrder, customerOrder, cancellationAction } from '../../../../lib/order-workflow';
import { requireCustomer, requireStaff, checkOrigin } from '../../../../lib/auth';
import { failure } from '../../../../lib/server';
export async function GET(req:Request) {
 try{
  const url=new URL(req.url),id=url.searchParams.get('id'),staff=url.searchParams.get('scope')==='staff';
  const user=staff?await requireStaff(req):await requireCustomer(req);
  if(!id&&url.searchParams.get('paged')==='true')return Response.json(await browseRecords('orders',user.id,staff,pageQuery(url.searchParams)),{headers:{'Cache-Control':'no-store'}});
  const orders=await withWorkflowStore(id?{orderId:id}:staff?{staff:true}:{customerId:user.id},data=>data.orders.filter(order=>(staff||order.customer_id===user.id)&&(!id||order.id===id)).sort((a,b)=>b.created_at.localeCompare(a.created_at)));
  if(id&&!orders.length)return Response.json({error:'Order not found'},{status:404});
  return Response.json(id?(staff?orders[0]:customerOrder(orders[0])):(staff?orders:orders.map(customerOrder)),{headers:{'Cache-Control':'no-store'}});
 }catch(e){return failure(e)}
}
export async function POST(req:Request) {
 try{
  checkOrigin(req);const actor=await requireStaff(req);const input=await req.json();
  if(typeof input.id!=='string'||!/^[a-f0-9-]{36}$/i.test(input.id))throw new Error('Invalid order');
  if(!isDemo()&&input.action==='simulate_refund')throw new Error('Refunds are not connected.');
  await withWorkflowStore({orderId:input.id},data=>{
   const order=data.orders.find(row=>row.id===input.id);if(!order)throw new Error('Order not found');
   const q=data.quotes.find(row=>row.id===order.quote_id);
   const at=new Date().toISOString();
   if(['approve_cancellation','reject_cancellation','simulate_refund'].includes(input.action))cancellationAction(order,input,randomUUID(),at);
   else{
    if(!q||q.status!=='accepted'||q.accepted_revision!==order.quote_revision)throw new Error('The current quotation needs customer acceptance before order updates.');
    updateDemoOrder(order,input,randomUUID(),at);
   }
   const labels:Record<string,string>={approve_cancellation:'Approved cancellation',reject_cancellation:'Declined cancellation',simulate_refund:'Recorded simulated refund',note:'Added customer update',delay:'Reported delay',resolve:'Resolved delay',tracking:'Updated tracking',flag_review:'Opened operations review',resolve_review:'Resolved operations review'};
   recordStaffActivity(data,{id:randomUUID(),actor_id:actor.id,action:input.action==='advance'?`Recorded milestone: ${stageLabel[order.stage]}`:labels[input.action],entity:'order',entity_id:order.id,product:order.product,at});
  });
  return Response.json({updated:true},{headers:{'Cache-Control':'no-store'}});
 }catch(e){return failure(e)}
}
