import test from 'node:test';
import assert from 'node:assert/strict';
import { accountActions, orderStep, quoteStep, quoteStatusLabel, isCompletedOrder, type AccountQuote } from '../lib/customer-dashboard.ts';
import { createDemoOrder } from '../lib/order-workflow.ts';
const at='2026-10-16T12:00:00Z',now=Date.parse(at);
const quote:AccountQuote={id:'quote',product:'Sample item',quantity:1,status:'approved',created_at:at,expires_at:'2026-10-17T12:00:00Z'};
function order(){return createDemoOrder({...quote,revision:1,customer_id:'customer',variation:'Black',address:'Demo',total_minor:10000,accepted_at:at},'order',at)}
test('declined requests show their decision without becoming outstanding customer actions',()=>{
 const declined={...quote,status:'rejected',rejection:{reason:'This listing is no longer available.',at}};
 assert.equal(quoteStatusLabel(declined,now),'Declined');assert.equal(quoteStep(declined,now).label,'View decision');assert.equal(quoteStep(declined,now).description,declined.rejection.reason);assert.equal(accountActions([declined],[],now).length,0);
});
test('customer actions distinguish valid approvals and replies from expired or waiting requests',()=>{
 assert.equal(quoteStep(quote,now).needsAction,true);
 for(const expires_at of [null,'invalid',at]){const expired={...quote,expires_at};assert.equal(quoteStep(expired,now).needsAction,false);assert.match(quoteStatusLabel(expired,now),/Expired/)}
 assert.equal(quoteStep({...quote,status:'needs_information'},now).needsAction,true);
 assert.equal(quoteStep({...quote,status:'requested'},now).needsAction,false);
});
test('checkout actions pause for cancellation, operational review or delays',()=>{
 const row=order();assert.match(orderStep(row).href,/#checkout$/);assert.equal(orderStep(row).needsAction,true);
 row.fulfillment_hold=true;assert.equal(orderStep(row).needsAction,false);row.fulfillment_hold=false;
 row.issue='Sample delay';assert.equal(orderStep(row).needsAction,false);row.issue=null;
 row.cancellations=[{id:'cancel',reason:'Changed mind',requested_at:at,status:'pending',decision:null,decided_at:null}];
 assert.equal(orderStep(row).needsAction,false);assert.match(orderStep(row).label,/cancellation/);
});
test('revised quote action deduplicates and respects expiry and cancellation holds',()=>{
 const row=order();row.stage='awaiting_acceptance';
 assert.equal(accountActions([quote],[row],now).length,1);assert.equal(accountActions([quote],[row],now)[0].href,'/quote/quote');
 assert.equal(accountActions([{...quote,expires_at:at}],[row],now).length,0);
 row.cancellations=[{id:'cancel',reason:'Changed mind',requested_at:at,status:'pending',decision:null,decided_at:null}];
 assert.equal(accountActions([quote],[row],now).length,0);
});
test('cancelled pending refunds stay active until recorded and terminal orders never demand action',()=>{
 const row=order();row.stage='cancelled';row.payment='demo_verified';row.refund={status:'pending',amount_minor:10000,reference:null,at:null};
 assert.equal(isCompletedOrder(row),false);assert.match(orderStep(row).label,/refund progress/);assert.equal(accountActions([quote],[row],now).length,0);
 row.refund.status='simulated';assert.equal(isCompletedOrder(row),true);assert.match(orderStep(row).label,/refund/);
 row.stage='delivered';assert.equal(isCompletedOrder(row),true);assert.match(orderStep(row).label,/delivery history/);
});

test('live unpaid orders never ask the customer to simulate checkout',()=>{
 const saved=order();
 const step=orderStep(saved,undefined,now,false);
 assert.equal(step.needsAction,false);assert.equal(step.href,'/orders/order');assert.match(step.description,/No live payment is due/);
 assert.deepEqual(accountActions([{...quote,status:'accepted',order_id:saved.id}], [saved],now,false),[]);
 assert.equal(orderStep(saved,undefined,now,true).needsAction,true);
});
