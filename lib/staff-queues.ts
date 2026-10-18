import { type DemoOrder, shippingStages, stageLabel, type ShippingStage } from './order-workflow.ts';
export const orderQueues = ['all','waiting','purchases','shipments','refunds','closed'] as const;
export type OrderQueueName = typeof orderQueues[number];
export const queueNames:Record<OrderQueueName,string>={all:'All orders',waiting:'Awaiting customer',purchases:'Purchases',shipments:'Shipments',refunds:'Refunds',closed:'Completed & cancelled'};
export function orderQueue(order:DemoOrder):OrderQueueName {
 if(order.refund)return 'refunds';
 if(['delivered','cancelled'].includes(order.stage))return 'closed';
 if(['awaiting_payment','awaiting_acceptance'].includes(order.stage))return 'waiting';
 return ['awaiting_purchase','purchased','us_warehouse'].includes(order.stage)?'purchases':'shipments';
}
export function needsAttention(order:DemoOrder) {
 if(order.refund?.status==='pending')return true;
 if(['cancelled','delivered'].includes(order.stage))return false;
 return Boolean(order.cancellations?.some(row=>row.status==='pending')||order.issue||order.operations?.reviews.some(row=>!row.resolved_at));
}
export function nextOrderAction(order:DemoOrder,demo=true):{label:string;detail:string;action:string} {
 if(order.refund?.status==='pending')return {label:'Simulate full refund',detail:'Cancellation approved. Record the full demo refund; no funds move.',action:'simulate_refund'};
 if(order.stage==='cancelled')return {label:order.refund?'Refund recorded · order closed':'Cancelled · no payment to refund',detail:'Fulfilment is stopped. Keep the history for reference.',action:'note'};
 if(order.stage==='delivered')return {label:'Delivered · no action needed',detail:'The delivery journey is complete.',action:'note'};
 if(order.cancellations?.some(row=>row.status==='pending'))return {label:'Decide cancellation request',detail:'Fulfilment and checkout are paused. Choose approval or decline and explain the decision.',action:''};
 if(order.operations?.reviews.some(row=>!row.resolved_at))return {label:'Resolve item or cost review',detail:'Record a staff resolution and customer update before continuing.',action:'resolve_review'};
 if(order.issue)return {label:'Resolve shipment delay',detail:'Record what changed before advancing the shipment.',action:'resolve'};
 if(order.stage==='awaiting_acceptance')return {label:'Await customer acceptance',detail:'The customer must accept the revised quotation.',action:'note'};
 if(order.stage==='awaiting_payment'&&!demo)return {label:'Await payment integration',detail:'The accepted order is saved. Purchasing stays blocked until payment can be verified.',action:'note'};
 if(order.stage==='awaiting_payment')return {label:'Await demo checkout',detail:'The customer must complete a successful payment simulation before purchasing.',action:'note'};
 const next=shippingStages[shippingStages.indexOf(order.stage as ShippingStage)+1];
 return {label:next==='purchased'?'Record store purchase':next==='us_warehouse'?'Record warehouse receipt':next==='shipped'?'Record dispatch & shipping cost':`Mark ${stageLabel[next]?.toLowerCase()??'next milestone'}`,detail:'Record the next milestone and a customer-facing update.',action:'advance'};
}
export function matchesOrder(order:DemoOrder,search:string){
 const haystack=[order.id,order.quote_id,order.product,order.variation,order.tracking_number,order.carrier,order.operations?.purchase?.reference,order.operations?.warehouse?.reference].join(' ').toLowerCase();
 return search.trim().toLowerCase().split(/\s+/).every(term=>haystack.includes(term));
}
export function nextQuoteAction(status:string,expiresAt?:string,now=Date.now()){
 if(status==='approved'&&expiresAt&&Date.parse(expiresAt)<=now)return 'Renew expired quotation';
 return ({requested:'Prepare quotation',needs_information:'Await customer reply',approved:'Await customer acceptance',accepted:'Continue in order workspace',rejected:'Declined · request closed'})[status]??'Review request';
}
