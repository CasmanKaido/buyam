import { type DemoOrder, stageLabel } from './order-workflow.ts';
export type AccountQuote={id:string;product:string;quantity:number;status:string;created_at:string;expires_at?:string|null;total_minor?:number|null;revision?:number;order_id?:string|null;rejection?:{reason:string;at:string}};
export type CustomerStep={label:string;description:string;href:string;needsAction:boolean};
export function quoteStep(quote:AccountQuote,now=Date.now(),order?:DemoOrder):CustomerStep {
 const href=`/quote/${quote.id}`;
 if(quote.status==='rejected')return {label:'View decision',description:quote.rejection?.reason??'The team cannot fulfil this request. Open the decision for details.',href,needsAction:false};
 if(order&&(['cancelled','delivered'].includes(order.stage)||order.cancellations?.some(row=>row.status==='pending')||order.fulfillment_hold||order.issue))return {label:'View quotation history',description:'Open your order for current cancellation, refund or delivery updates.',href,needsAction:false};
 if(quote.status==='needs_information')return {label:'Reply to the team',description:'The team needs more details before preparing your quotation.',href,needsAction:true};
 if(quote.status==='approved'){
  if(!quote.expires_at||!Number.isFinite(Date.parse(quote.expires_at))||Date.parse(quote.expires_at)<=now)return {label:'View expired quotation',description:'The acceptance window has ended. A renewed quotation is needed.',href,needsAction:false};
  return {label:'Review & accept quotation',description:'Review the delivered price and accept before the quotation expires.',href,needsAction:true};
 }
 if(quote.status==='accepted')return {label:'View accepted quotation',description:quote.order_id?'Your quotation is linked to an order in the Orders tab.':'Quotation accepted. Real payments are not connected.',href,needsAction:false};
 return {label:'View request',description:'The team is reviewing your item and delivery costs.',href,needsAction:false};
}
export function orderStep(order:DemoOrder,quote?:AccountQuote,now=Date.now(),demo=true):CustomerStep {
 const href=`/orders/${order.id}`;
 if(order.refund?.status==='pending')return {label:'View refund progress',description:'Cancellation approved. The team has a full simulated refund to record. No real funds move.',href,needsAction:false};
 if(order.stage==='cancelled')return {label:order.refund?'View cancellation & refund':'View cancellation',description:order.refund?'Your full demo refund is recorded. No real money was returned.':'Order cancelled before payment. No refund is needed.',href,needsAction:false};
 if(order.stage==='delivered')return {label:'View delivery history',description:'Your sample order journey is complete.',href,needsAction:false};
 if(order.cancellations?.some(row=>row.status==='pending'))return {label:'View cancellation request',description:'The team is reviewing your cancellation. Checkout and fulfilment are paused.',href,needsAction:false};
 if(order.fulfillment_hold||order.issue)return {label:'Read the latest update',description:order.issue||'The team is reviewing an item or cost issue. Fulfilment is paused.',href,needsAction:false};
 if(order.stage==='awaiting_acceptance'&&quote)return quoteStep(quote,now);
 if(order.stage==='awaiting_acceptance')return {label:'Review revised quotation',description:'Your price changed. Review and accept the current quotation before continuing.',href:`/quote/${order.quote_id}`,needsAction:true};
 if(order.stage==='awaiting_payment'&&!demo)return {label:'View accepted order',description:'Your accepted order is saved. Open it for payment status and available checkout options. No live payment is due.',href,needsAction:false};
 if(order.stage==='awaiting_payment')return {label:'Continue demo checkout',description:'Review your accepted total and address, then try a simulated payment. No real money moves.',href:`${href}#checkout`,needsAction:true};
 return {label:'Track your order',description:`${stageLabel[order.stage]}. Open tracking for shipment details and updates.`,href,needsAction:false};
}
export function isCompletedOrder(order:DemoOrder){return order.stage==='delivered'||(order.stage==='cancelled'&&order.refund?.status!=='pending')}
export function accountActions(quotes:AccountQuote[],orders:DemoOrder[],now=Date.now(),demo=true){
 const terminalQuoteIds=new Set(orders.filter(order=>['delivered','cancelled'].includes(order.stage)).map(order=>order.quote_id));
 const steps=[...orders.filter(order=>!isCompletedOrder(order)).map(order=>({id:order.id,product:order.product,...orderStep(order,quotes.find(quote=>quote.id===order.quote_id),now,demo)})),...quotes.filter(quote=>!terminalQuoteIds.has(quote.id)).map(quote=>({id:quote.id,product:quote.product,...quoteStep(quote,now,orders.find(order=>order.quote_id===quote.id))}))];
 const seen=new Set<string>();
 return steps.filter(step=>{if(!step.needsAction||seen.has(step.href))return false;seen.add(step.href);return true});
}

export function quoteStatusLabel(quote:AccountQuote,now=Date.now()){
 if(quote.status==='approved'&&(!quote.expires_at||!Number.isFinite(Date.parse(quote.expires_at))||Date.parse(quote.expires_at)<=now))return 'Expired · awaiting renewal';
 return ({requested:'In review',needs_information:'Details needed',approved:'Ready for review',accepted:'Accepted',rejected:'Declined'})[quote.status]??quote.status.replaceAll('_',' ');
}
