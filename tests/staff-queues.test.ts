import test from 'node:test';
import assert from 'node:assert/strict';
import { createDemoOrder, type OrderStage } from '../lib/order-workflow.ts';
import { orderQueue, needsAttention, nextOrderAction, matchesOrder, nextQuoteAction } from '../lib/staff-queues.ts';
const at='2026-10-16T12:00:00Z';
const quote={id:'quote-100',revision:1,customer_id:'customer',product:'Wireless headphones',quantity:1,variation:'Black',address:'Demo address',total_minor:10000,accepted_at:at};
function order(stage:OrderStage='awaiting_purchase'){const row=createDemoOrder(quote,'order-100',at,true);row.stage=stage;return row;}
test('staff queues group lifecycle stages and retain completed refunds in refund history',()=>{
 for(const stage of ['awaiting_payment','awaiting_acceptance'] as const)assert.equal(orderQueue(order(stage)),'waiting');
 for(const stage of ['awaiting_purchase','purchased','us_warehouse'] as const)assert.equal(orderQueue(order(stage)),'purchases');
 for(const stage of ['shipped','arrived_nigeria','out_for_delivery'] as const)assert.equal(orderQueue(order(stage)),'shipments');
 for(const stage of ['delivered','cancelled'] as const)assert.equal(orderQueue(order(stage)),'closed');
 const refunded=order('cancelled');refunded.refund={status:'simulated',amount_minor:10000,reference:'DEMO',at};
 assert.equal(orderQueue(refunded),'refunds');assert.equal(needsAttention(refunded),false);
 refunded.refund.status='pending';assert.equal(needsAttention(refunded),true);assert.equal(nextOrderAction(refunded).action,'simulate_refund');
});
test('staff next action prioritises cancellation and ignores historical holds on terminal orders',()=>{
 const row=order();row.issue='Sample delay';row.operations={reviews:[{id:'review',kind:'unavailable',details:'Sample review',opened_at:at,resolved_at:null,resolution:null}]};
 row.cancellations=[{id:'cancel',reason:'Changed mind',requested_at:at,status:'pending',decision:null,decided_at:null}];
 assert.equal(needsAttention(row),true);assert.equal(nextOrderAction(row).action,'');
 row.cancellations[0].status='rejected';assert.equal(nextOrderAction(row).action,'resolve_review');
 row.operations.reviews[0].resolved_at=at;assert.equal(nextOrderAction(row).action,'resolve');
 row.stage='cancelled';assert.equal(needsAttention(row),false);assert.equal(nextOrderAction(row).action,'note');
});
test('order search matches item, IDs and internal references without requiring exact case',()=>{
 const row=order();row.operations={reviews:[],purchase:{reference:'STORE-ABC',cost_usd_cents:1000,at}};row.tracking_number='TRACK-200';
 for(const query of [' wireless BLACK ','order-100','quote-100','store-abc','track-200'])assert.equal(matchesOrder(row,query),true);
 assert.equal(matchesOrder(row,'unrelated'),false);
 assert.equal(nextOrderAction(row).label,'Record store purchase');
});

test('expired approvals direct staff to renew the quotation instead of waiting on acceptance',()=>{
 assert.equal(nextQuoteAction('approved','2026-10-15T00:00:00Z',Date.parse(at)),'Renew expired quotation');
 assert.equal(nextQuoteAction('approved','2026-10-17T00:00:00Z',Date.parse(at)),'Await customer acceptance');
 assert.equal(nextQuoteAction('requested'),'Prepare quotation');
});
