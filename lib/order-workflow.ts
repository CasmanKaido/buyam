import type {Delivery} from './delivery.ts';
import type { ShippingSnapshot } from './shipping.ts';
import type { CartItem } from './shopping-cart.ts';
export const shippingStages = ['awaiting_purchase','purchased','us_warehouse','shipped','arrived_nigeria','out_for_delivery','delivered'] as const;
export type ShippingStage = typeof shippingStages[number];
export type OrderStage = ShippingStage | 'awaiting_payment' | 'awaiting_acceptance' | 'cancelled';
export const stageLabel: Record<OrderStage,string> = {cancelled:'Cancelled',awaiting_acceptance:'Review updated quotation',awaiting_payment:'Awaiting payment',awaiting_purchase:'Awaiting purchase',purchased:'Purchased',us_warehouse:'At US warehouse',shipped:'Shipped to Nigeria',arrived_nigeria:'Arrived in Nigeria',out_for_delivery:'Out for delivery',delivered:'Delivered'};
export type OrderEvent = {id:string;kind:'milestone'|'note'|'delay'|'resolved'|'tracking';stage:OrderStage;note:string;at:string};
export type DemoPaymentAttempt = {id:string;outcome:'success'|'failure'|'cancelled';quote_revision:number;total_minor:number;at:string};
export type DemoOrder = {
 id:string;quote_id:string;quote_revision:number;customer_id:string;product:string;quantity:number;variation:string;address:string;
 total_minor:number;created_at:string;stage:OrderStage;payment:'not_started'|'demo_verified';sample_paid:boolean;
 delivery?:Delivery;items?:CartItem[];shipping?:ShippingSnapshot;
 carrier:string;tracking_number:string;issue:string|null;version:number;events:OrderEvent[];
 cancellations?:{id:string;reason:string;requested_at:string;status:'pending'|'approved'|'rejected';decision:string|null;decided_at:string|null}[];
 cancelled_from?:OrderStage;
 refund?:{status:'pending'|'simulated';amount_minor:number;reference:string|null;at:string|null};
 fulfillment_hold?:boolean;
 payment_attempts?:DemoPaymentAttempt[];
 operations?:{purchase?:{reference:string;cost_usd_cents:number;at:string};warehouse?:{reference:string;weight_grams:number;at:string};shipping?:{cost_usd_cents:number;at:string};reviews:{id:string;kind:'unavailable'|'cost_change';details:string;opened_at:string;resolved_at:string|null;resolution:string|null}[]};
};
type AcceptedQuote = {id:string;revision:number;customer_id:string|null;product:string;quantity:number;variation:string;address:string;total_minor:number|null;accepted_at:string|null;delivery?:Delivery;items?:CartItem[];shipping?:ShippingSnapshot};
export function createDemoOrder(q:AcceptedQuote,id:string,at:string,samplePaid=false):DemoOrder {
 if(!q.customer_id||!q.total_minor||!q.accepted_at)throw new Error('Accept the quotation before opening an order.');
 const order:DemoOrder={id,quote_id:q.id,quote_revision:q.revision,customer_id:q.customer_id,product:q.product,quantity:q.quantity,variation:q.variation,address:q.address,total_minor:q.total_minor,created_at:at,stage:'awaiting_payment',payment:'not_started',sample_paid:samplePaid,carrier:'',tracking_number:'',issue:null,version:0,events:[{id:`${id}:accepted`,kind:'milestone',stage:'awaiting_payment',note:'Quotation accepted. Payment is not connected; no funds have been received.',at}]};
 if(samplePaid){
  order.payment='demo_verified';order.stage='us_warehouse';
  order.events.push(
   {id:`id:${id}:demo`,kind:'milestone',stage:'awaiting_purchase',note:'Sample paid order for testing only. No payment was collected.',at},
   {id:`id:${id}:purchase`,kind:'milestone',stage:'purchased',note:'Sample purchase recorded by the operations team.',at:new Date(Date.parse(at)+60000).toISOString()},
   {id:`id:${id}:warehouse`,kind:'milestone',stage:'us_warehouse',note:'Sample item received at the US warehouse.',at:new Date(Date.parse(at)+120000).toISOString()}
  );
 }
 if(q.delivery)order.delivery=structuredClone(q.delivery);
 if(q.shipping)order.shipping=structuredClone(q.shipping);
 if(q.items)order.items=structuredClone(q.items);
 return order;
}
export function simulateCheckout(order:DemoOrder,input:{attemptId:unknown;outcome:unknown;expectedVersion:unknown;quoteRevision:unknown},at:string) {
 if(typeof input.attemptId!=='string'||!/^[a-f0-9-]{36}$/i.test(input.attemptId))throw new Error('Invalid checkout attempt. Refresh and try again.');
 if(!['success','failure','cancelled'].includes(input.outcome as string))throw new Error('Choose a supported demo payment result.');
 const previous=order.payment_attempts?.find(attempt=>attempt.id===input.attemptId);
 if(previous){
  if(previous.outcome!==input.outcome||previous.quote_revision!==input.quoteRevision)throw new Error('This checkout attempt was already used. Refresh and try again.');
  return previous;
 }
 if(input.expectedVersion!==order.version||input.quoteRevision!==order.quote_revision)throw new Error('Your order changed. Refresh and review the latest quotation before trying again.');
 if(order.payment!=='not_started'||order.stage!=='awaiting_payment')throw new Error('This order is not awaiting payment. Review its current status.');
 if(order.issue)throw new Error('The team must resolve the order delay before checkout.');
 if(order.cancellations?.some(row=>row.status==='pending'))throw new Error('Checkout is paused while your cancellation request is reviewed.');
 const outcome=input.outcome as DemoPaymentAttempt['outcome'];
 const attempt:DemoPaymentAttempt={id:input.attemptId,outcome,quote_revision:order.quote_revision,total_minor:order.total_minor,at};
 order.payment_attempts??=[];order.payment_attempts.push(attempt);
 if(outcome==='success'){order.payment='demo_verified';order.sample_paid=true;order.stage='awaiting_purchase'}
 order.events.push({id:`checkout:${attempt.id}`,kind:outcome==='success'?'milestone':'note',stage:order.stage,note:outcome==='success'?'Demo payment succeeded. No funds were collected. The sample order is ready for purchasing.':outcome==='failure'?'Demo payment failed. No funds were collected. You can try again.':'Demo checkout cancelled. No funds were collected. You can return when ready.',at});
 order.version++;
 return attempt;
}
function text(value:unknown,label:string,min=5,max=2000) {
 if(typeof value!=='string'||value.trim().length<min||value.trim().length>max)throw new Error(`${label} must contain ${min}–${max} characters.`);
 return value.trim();
}
export function customerOrder(order:DemoOrder):DemoOrder { const {operations,...visible}=order; return {...visible,fulfillment_hold:order.stage!=='cancelled'&&Boolean(operations?.reviews.some(review=>!review.resolved_at))}; }
function measured(value:unknown,label:string,scale:number,allowZero=false) {
 if(typeof value!=='string'&&typeof value!=='number')throw new Error(`${label} is required.`);
 const raw=String(value).trim();
 if(!/^\d+(\.\d+)?$/.test(raw))throw new Error(`${label} must be a valid positive amount.`);
 const digits=scale===100?2:3;
 if((raw.split('.')[1]?.length??0)>digits)throw new Error(`${label} supports up to ${digits} decimal places.`);
 const n=Math.round(Number(raw)*scale);
 if(!Number.isSafeInteger(n)||n>(scale===100?100000000:1000000)||n<(allowZero?0:1))throw new Error(`${label} is outside the supported range.`);
 return n;
}
export function updateDemoOrder(order:DemoOrder,input:{action:unknown;expectedVersion:unknown;nextStage?:unknown;note?:unknown;carrier?:unknown;tracking?:unknown;storeReference?:unknown;purchaseCost?:unknown;warehouseReference?:unknown;weightKg?:unknown;shippingCost?:unknown;reviewKind?:unknown;reviewDetails?:unknown},id:string,at:string) {
 if(input.expectedVersion!==order.version)throw new Error('This order has changed. Refresh before adding another update.');
 if(order.stage==='cancelled'&&input.action!=='note')throw new Error('This order is cancelled. Fulfilment cannot continue.');
 if(input.action==='advance'&&order.cancellations?.some(row=>row.status==='pending'))throw new Error('Review the cancellation request before continuing fulfilment.');
 const note=text(input.note,'Customer update');
 let kind:OrderEvent['kind']='note',next=order.stage,carrier=order.carrier,tracking=order.tracking_number;
 const operations=structuredClone(order.operations??{reviews:[]});
 const activeReview=operations.reviews.find(review=>!review.resolved_at);
 if(input.action==='advance'){
  if(order.payment!=='demo_verified')throw new Error('Purchasing is blocked until payment is verified. Payments are not connected.');
  if(order.issue)throw new Error('Resolve the delay before advancing this shipment.');
  if(activeReview)throw new Error('Resolve the operations review before advancing this order.');
  const index=shippingStages.indexOf(order.stage as ShippingStage),expected=shippingStages[index+1];
  if(index<0||!expected||input.nextStage!==expected)throw new Error('Choose the next shipment milestone; stages cannot be skipped.');
  next=expected;kind='milestone';
  if(next==='purchased')operations.purchase={reference:text(input.storeReference,'Store order reference',3,100),cost_usd_cents:measured(input.purchaseCost,'Purchase cost in USD',100),at};
  if(next==='us_warehouse')operations.warehouse={reference:text(input.warehouseReference,'Warehouse receipt reference',3,100),weight_grams:measured(input.weightKg,'Package weight in kg',1000),at};
  if(next==='shipped'){carrier=text(input.carrier,'Carrier',2,100);tracking=text(input.tracking,'Tracking number',3,100);operations.shipping={cost_usd_cents:measured(input.shippingCost,'Shipping cost in USD',100,true),at}}
 }else if(input.action==='flag_review'){
  if(order.payment!=='demo_verified'||order.stage==='delivered')throw new Error('Only an active sample paid order can enter review.');
  if(activeReview)throw new Error('Resolve the existing operations review first.');
  if(input.reviewKind!=='unavailable'&&input.reviewKind!=='cost_change')throw new Error('Choose unavailable item or cost change.');
  operations.reviews.push({id,kind:input.reviewKind,details:text(input.reviewDetails,'Staff review details'),opened_at:at,resolved_at:null,resolution:null});
 }else if(input.action==='resolve_review'){
  if(!activeReview)throw new Error('There is no operations review to resolve.');
  activeReview.resolution=text(input.reviewDetails,'Staff resolution');activeReview.resolved_at=at;
 }else if(input.action==='delay'){
  if(order.stage==='delivered')throw new Error('A delivered order cannot be delayed.');
  if(order.issue)throw new Error('This order already has an active delay.');
  kind='delay';
 }else if(input.action==='resolve'){
  if(!order.issue)throw new Error('There is no active delay to resolve.');
  kind='resolved';
 }else if(input.action==='tracking'){
  if(!['shipped','arrived_nigeria','out_for_delivery','delivered'].includes(order.stage))throw new Error('Tracking can be updated after dispatch.');
  carrier=text(input.carrier,'Carrier',2,100);tracking=text(input.tracking,'Tracking number',3,100);kind='tracking';
 }else if(input.action!=='note')throw new Error('Choose a supported order update.');
 order.operations=operations;order.stage=next;order.carrier=carrier;order.tracking_number=tracking;
 if(kind==='delay')order.issue=note;if(kind==='resolved')order.issue=null;
 order.events.push({id,kind,stage:next,note,at});order.version++;
}
export function reopenOrderAcceptance(order:DemoOrder,revision:number,at:string) {
 if(order.stage==='cancelled'||order.cancellations?.some(row=>row.status==='pending'))throw new Error('Resolve the cancellation before changing the quotation.');
 if(order.payment!=='not_started')throw new Error('This order has started. Resolve any price changes with the customer before revising.');
 order.stage='awaiting_acceptance';order.version++;
 order.events.push({id:`${order.id}:revision:${revision}`,kind:'note',stage:'awaiting_acceptance',note:`Quotation version ${revision} needs fresh acceptance. Purchasing remains blocked.`,at});
}
export function refreshOrderAcceptance(order:DemoOrder,q:AcceptedQuote,at:string) {
 if(order.stage==='cancelled'||order.cancellations?.some(row=>row.status==='pending'))throw new Error('Resolve the cancellation before accepting a changed quotation.');
 if(order.payment!=='not_started')throw new Error('The order has already started.');
 Object.assign(order,{delivery:q.delivery?structuredClone(q.delivery):undefined,shipping:q.shipping?structuredClone(q.shipping):undefined,quote_revision:q.revision,total_minor:q.total_minor,product:q.product,quantity:q.quantity,variation:q.variation,address:q.address,stage:'awaiting_payment',version:order.version+1});
 order.events.push({id:`${order.id}:accepted:${q.revision}`,kind:'milestone',stage:'awaiting_payment',note:`Quotation version ${q.revision} accepted. Payment is still pending.`,at});
}

export function cancellationAction(order:DemoOrder,input:{action:unknown;expectedVersion:unknown;reason?:unknown;note?:unknown},id:string,at:string) {
 if(input.expectedVersion!==order.version)throw new Error('This order changed. Refresh before continuing.');
 const pending=order.cancellations?.find(row=>row.status==='pending');
 let note:string;
 if(input.action==='request_cancellation'){
  if(order.stage==='cancelled'||order.stage==='delivered')throw new Error('Cancellation requests are unavailable for cancelled or delivered demo orders.');
  if(pending)throw new Error('A cancellation request is already awaiting review.');
  const reason=text(input.reason,'Cancellation reason');
  order.cancellations??=[];order.cancellations.push({id,reason,requested_at:at,status:'pending',decision:null,decided_at:null});
  note=`Cancellation requested: ${reason}. Fulfilment is paused pending team review.`;
 }else if(input.action==='approve_cancellation'||input.action==='reject_cancellation'){
  if(!pending)throw new Error('There is no cancellation request awaiting a decision.');
  note=text(input.note,'Customer-facing decision');
  const approved=input.action==='approve_cancellation';
  pending.status=approved?'approved':'rejected';pending.decision=note;pending.decided_at=at;
  if(approved){order.cancelled_from=order.stage;order.stage='cancelled';order.issue=null;
   if(order.payment==='demo_verified')order.refund={status:'pending',amount_minor:order.total_minor,reference:null,at:null};
  }
  note=`Cancellation ${approved?'approved':'declined'}: ${note}${approved?(order.refund?' A full simulated refund is pending; no real funds will move.':' No refund is needed because no payment was recorded.'):' Fulfilment can resume once any other holds are resolved.'}`;
 }else if(input.action==='simulate_refund'){
  if(order.stage!=='cancelled'||order.payment!=='demo_verified'||order.refund?.status!=='pending')throw new Error('There is no pending demo refund for this order.');
  note=text(input.note,'Customer-facing refund update');
  order.refund={status:'simulated',amount_minor:order.total_minor,reference:`DEMO-REFUND-${id}`,at};
  note=`Full demo refund simulated. No funds moved. ${note}`;
 }else throw new Error('Choose a supported cancellation action.');
 order.events.push({id,kind:'note',stage:order.stage,note,at});order.version++;
}
