import type { QuoteRecord } from './demo-store.ts';
import type { DemoOrder } from './order-workflow.ts';
import { needsAttention, nextOrderAction } from './staff-queues.ts';

export type StaffActivity = {id:string;actor_id:string;action:string;entity:'quote'|'order';entity_id:string;product:string;at:string};
export function recordStaffActivity(data:{staff_activity?:StaffActivity[]},event:StaffActivity) {
 data.staff_activity??=[];data.staff_activity.push(event);
}
export type CostPair = {quoted:number|null;actual:number|null;difference:number|null};
function pair(quoted:number|null,actual:number|null):CostPair {
 return {quoted,actual,difference:quoted!==null&&actual!==null?actual-quoted:null};
}
export function orderCost(order:DemoOrder,quotes:QuoteRecord[]) {
 // Always compare against the order's accepted version, never a newer quotation.
 const revision=quotes.find(q=>q.id===order.quote_id)?.revisions.find(row=>row.revision===order.quote_revision);
 return {order_id:order.id,product:order.product,stage:order.stage,
  purchase:pair(revision?Math.round(revision.breakdown.product*100):null,order.operations?.purchase?.cost_usd_cents??null),
  shipping:pair(revision?Math.round(revision.breakdown.international*100):null,order.operations?.shipping?.cost_usd_cents??null)};
}
export function ownerOverview(orders:DemoOrder[],quotes:QuoteRecord[],activity:StaffActivity[]=[]) {
 const active=orders.filter(order=>!['cancelled','delivered'].includes(order.stage));
 const costs=orders.map(order=>orderCost(order,quotes));
 const pairs=costs.flatMap(row=>[row.purchase,row.shipping]).filter(row=>row.difference!==null);
 return {
  total:orders.length,active:active.length,
  waiting:active.filter(row=>['awaiting_payment','awaiting_acceptance'].includes(row.stage)).length,
  purchases:active.filter(row=>['awaiting_purchase','purchased','us_warehouse'].includes(row.stage)).length,
  shipments:active.filter(row=>['shipped','arrived_nigeria','out_for_delivery'].includes(row.stage)).length,
  cancellations:active.filter(row=>row.cancellations?.some(item=>item.status==='pending')).length,
  refunds:orders.filter(row=>row.refund?.status==='pending').length,
  refund_minor:orders.reduce((total,row)=>total+(row.refund?.status==='pending'?row.refund.amount_minor:0),0),
  attention:orders.filter(needsAttention).map(row=>({id:row.id,product:row.product,action:nextOrderAction(row).label})),
  costs,compared:pairs.length,cost_difference:pairs.reduce((total,row)=>total+row.difference!,0),
  activity:[...activity].sort((a,b)=>b.at.localeCompare(a.at)||b.id.localeCompare(a.id)).slice(0,50),activity_total:activity.length,
 };
}
