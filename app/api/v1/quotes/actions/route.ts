import { defaultReviewMinutes } from '../../../../../lib/quote-review';
import { quoteShipping } from '../../../../../lib/quote-shipping';
import { reopenOrderAcceptance } from '../../../../../lib/order-workflow';
import { recordStaffActivity } from '../../../../../lib/owner-overview';
import { randomUUID } from 'node:crypto';
import { withWorkflowStore } from '../../../../../lib/workflow-store';
import { clarify, reply, publishRevision, rejectQuote } from '../../../../../lib/quote-workflow';
import { checkOrigin, requireCustomer, requireStaff } from '../../../../../lib/auth';
import { canRead } from '../../../../../lib/quotes';
import { hash, token, failure } from '../../../../../lib/server';

export async function POST(req: Request) {
  try {
    checkOrigin(req);
    const input = await req.json();
    if (typeof input.id !== 'string' || !/^[0-9a-f-]{36}$/i.test(input.id)) throw new Error('Invalid quotation');
    if (!['clarify','reply','revise','reject'].includes(input.action)) throw new Error('Choose a supported action');
    const actor = input.action === 'reply' ? await requireCustomer(req) : await requireStaff(req);
    const at = new Date().toISOString();
    const secret=input.action==='revise'?token():undefined;
    await withWorkflowStore({quoteId:input.id,notificationSecret:secret},data => {
      const q = data.quotes.find(row => row.id === input.id);
      if (!q || (input.action === 'reply' && !canRead(q,{customerId:actor.id}))) throw new Error('Quotation not found');
      if (input.action === 'clarify') clarify(q,input.expectedVersion,input.text,randomUUID(),at);
      else if (input.action === 'reply') {reply(q,input.expectedVersion,input.text,randomUUID(),at);q.review_started_at=at;q.review_wait_seconds=(data.review_settings?.minutes??defaultReviewMinutes)*60;}
      else if(input.action==='reject'){
        if(q.order_id)throw new Error('This request has an order. Use the order cancellation process.');
        rejectQuote(q,input.expectedVersion,input.reason,at);
      }
      else {
        const order=q.order_id?data.orders.find(row=>row.id===q.order_id):undefined;
        if(order&&order.payment!=='not_started')throw new Error('This order has started. Resolve any price changes with the customer before revising.');
        const shipping=quoteShipping(data,q,input,at);
        publishRevision(q,input.expectedVersion,{breakdown:{...input.breakdown,...(shipping?{international:shipping.cost_usd}:{})},fx:Number(input.fx),reason:input.reason,shipping},actor.id,at,true);
        if(order)reopenOrderAcceptance(order,q.revision,at);
        q.continuation_hash = hash(secret!);
        data.approvals.push({quoteId:q.id,actorId:actor.id,at});
      }
      if(input.action!=='reply')recordStaffActivity(data,{id:randomUUID(),actor_id:actor.id,action:input.action==='clarify'?'Requested clarification':input.action==='reject'?'Declined request':'Revised quotation',entity:'quote',entity_id:q.id,product:q.product,at});
    });
    return Response.json({updated:true},{headers:{'Cache-Control':'no-store'}});
  } catch(e) { return failure(e); }
}
