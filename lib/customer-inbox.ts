import type { QuoteRecord } from './demo-store.ts';
import type { DemoOrder } from './order-workflow.ts';
export type InboxItem={id:string;title:string;product:string;message:string;at:string;href:string;source:'quotation'|'order';read:boolean};
type InboxData={quotes:QuoteRecord[];orders:DemoOrder[];inbox_reads?:Record<string,string[]>};
// Derive only customer-facing history. Internal operations never enter the feed.
export function customerInbox(data:InboxData,customerId:string):InboxItem[]{
 const read=new Set(data.inbox_reads?.[customerId]??[]),items:InboxItem[]=[];
 const add=(item:Omit<InboxItem,'read'>)=>items.push({...item,read:read.has(item.id)});
 for(const quote of data.quotes.filter(row=>row.customer_id===customerId)){
  if(quote.status==='rejected'&&quote.rejection)add({id:`quote:${quote.id}:rejected`,title:'Request declined',product:quote.product,message:quote.rejection.reason,at:quote.rejection.at,href:`/quote/${quote.id}`,source:'quotation'});
  for(const revision of quote.revisions)add({id:`quote:${quote.id}:revision:${revision.revision}`,title:revision.revision===1?'Quotation ready':'Quotation revised',product:quote.product,message:revision.revision===1?'Your quotation is ready to review. Open it to check the current price, expiry and status.':revision.reason,at:revision.approved_at,href:`/quote/${quote.id}`,source:'quotation'});
  for(const message of quote.conversation.filter(row=>row.role==='staff'))add({id:`quote:${quote.id}:message:${message.id}`,title:'The team needs more details',product:quote.product,message:message.text,at:message.created_at,href:`/quote/${quote.id}`,source:'quotation'});
 }
 for(const order of data.orders.filter(row=>row.customer_id===customerId)){
  const ownRequests=new Set(order.cancellations?.map(row=>row.id)??[]);
  for(const event of order.events){
   if(ownRequests.has(event.id)||event.id.startsWith('checkout:')||event.id.startsWith(`${order.id}:accepted`)||event.id.startsWith(`${order.id}:revision:`))continue;
   const refund=order.refund?.reference===`DEMO-REFUND-${event.id}`;
   const decision=order.cancellations?.find(row=>row.decided_at===event.at&&row.decision&&event.note.includes(row.decision));
   const title=refund?'Demo refund recorded':decision?`Cancellation ${decision.status==='approved'?'approved':'declined'}`:event.kind==='delay'?'Shipment delay reported':event.kind==='resolved'?'Shipment delay resolved':event.kind==='tracking'?'Tracking updated':event.kind==='milestone'?'Order progress updated':'Update from the team';
   add({id:`order:${order.id}:event:${event.id}`,title,product:order.product,message:event.note,at:event.at,href:`/orders/${order.id}`,source:'order'});
  }
 }
 return items.sort((a,b)=>b.at.localeCompare(a.at)||a.id.localeCompare(b.id)).slice(0,100);
}
export function setInboxRead(data:InboxData,customerId:string,ids:unknown,read:unknown){
 if(!Array.isArray(ids)||ids.length<1||ids.length>100||ids.some(id=>typeof id!=='string')||typeof read!=='boolean')throw new Error('Choose 1–100 updates and a valid read status.');
 const available=new Set(customerInbox(data,customerId).map(item=>item.id));
 if(ids.some(id=>!available.has(id)))throw new Error('An update is unavailable. Refresh your inbox before trying again.');
 const marked=new Set(data.inbox_reads?.[customerId]??[]);
 for(const id of ids){if(read)marked.add(id);else marked.delete(id)}
 data.inbox_reads??={};data.inbox_reads[customerId]=[...marked];
}
