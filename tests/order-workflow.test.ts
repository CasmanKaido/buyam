import test from 'node:test';
import assert from 'node:assert/strict';
import { createDemoOrder, updateDemoOrder, reopenOrderAcceptance, refreshOrderAcceptance, simulateCheckout, cancellationAction, customerOrder } from '../lib/order-workflow.ts';
const at='2026-10-16T12:00:00Z';
const q={id:'quote',revision:1,customer_id:'customer',product:'SSD',quantity:1,variation:'Silver',address:'Sample address',total_minor:10000,accepted_at:at};
const attemptId='a0000000-0000-4000-8000-000000000001';
test('demo checkout failure/cancellation preserve payment state and success enters purchase queue once',()=>{
 const order=createDemoOrder(q,'order',at);
 for(const outcome of ['failure','cancelled'] as const){simulateCheckout(order,{attemptId:outcome==='failure'?attemptId:attemptId.replace(/1$/,'2'),outcome,expectedVersion:order.version,quoteRevision:1},at);assert.equal(order.stage,'awaiting_payment');assert.equal(order.payment,'not_started')}
 const input={attemptId:attemptId.replace(/1$/,'3'),outcome:'success',expectedVersion:order.version,quoteRevision:1};
 const result=simulateCheckout(order,input,at);const before=structuredClone(order);
 assert.equal(order.stage,'awaiting_purchase');assert.equal(order.sample_paid,true);assert.equal(result.total_minor,q.total_minor);
 assert.deepEqual(simulateCheckout(order,input,at),result);assert.deepEqual(order,before);
 assert.throws(()=>simulateCheckout(order,{...input,outcome:'failure'},at),/already used/);
 assert.throws(()=>simulateCheckout(order,{...input,attemptId:attemptId.replace(/1$/,'4'),expectedVersion:order.version},at),/not awaiting payment/);
});
test('demo checkout rejects stale review, changed acceptance and active delays without mutation',()=>{
 const order=createDemoOrder(q,'order',at),input={attemptId,outcome:'success',expectedVersion:0,quoteRevision:1};
 let before=structuredClone(order);
 assert.throws(()=>simulateCheckout(order,{...input,quoteRevision:2},at),/changed/);assert.deepEqual(order,before);
 reopenOrderAcceptance(order,2,at);before=structuredClone(order);
 assert.throws(()=>simulateCheckout(order,{...input,expectedVersion:order.version},at),/not awaiting payment/);assert.deepEqual(order,before);
 refreshOrderAcceptance(order,{...q,revision:2},at);
 order.issue='Sample delay';before=structuredClone(order);
 assert.throws(()=>simulateCheckout(order,{...input,quoteRevision:2,expectedVersion:order.version},at),/delay/);assert.deepEqual(order,before);
});
test('accepted orders remain blocked at payment until a separately marked sample-paid order is used',()=>{
 const order=createDemoOrder(q,'order',at);const original=structuredClone(order);
 assert.equal(order.stage,'awaiting_payment');assert.equal(order.payment,'not_started');
 assert.throws(()=>updateDemoOrder(order,{action:'advance',expectedVersion:0,nextStage:'purchased',note:'Purchase recorded.'},'event',at),/payment/);assert.deepEqual(order,original);
 assert.throws(()=>createDemoOrder({...q,accepted_at:null},'order',at),/Accept/);
});
test('shipment stages cannot be skipped and dispatch requires carrier/tracking',()=>{
 const order=createDemoOrder(q,'order',at,true);const original=structuredClone(order);
 assert.equal(order.stage,'us_warehouse');assert.equal(order.payment,'demo_verified');
 assert.throws(()=>updateDemoOrder(order,{action:'advance',expectedVersion:0,nextStage:'delivered',note:'Skipping shipment.'},'event',at),/skipped/);
 assert.throws(()=>updateDemoOrder(order,{action:'advance',expectedVersion:0,nextStage:'shipped',note:'Ready to ship.'},'event',at),/Carrier/);assert.deepEqual(order,original);
 updateDemoOrder(order,{action:'advance',expectedVersion:0,nextStage:'shipped',note:'Dispatched from warehouse.',carrier:'Demo carrier',tracking:'DEMO-100',shippingCost:'22.50'},'shipped',at);
 assert.equal(order.stage,'shipped');assert.equal(order.tracking_number,'DEMO-100');assert.equal(order.events.at(-1)?.id,'shipped');
 const shipped=structuredClone(order);
 assert.throws(()=>updateDemoOrder(order,{action:'advance',expectedVersion:0,nextStage:'arrived_nigeria',note:'Arrived at airport.'},'duplicate',at),/changed/);assert.deepEqual(order,shipped);
});
test('a delay preserves the milestone, blocks advancement and leaves history after resolution',()=>{
 const order=createDemoOrder(q,'order',at,true);
 updateDemoOrder(order,{action:'delay',expectedVersion:0,note:'Weather delayed the dispatch.'},'delay',at);
 assert.equal(order.stage,'us_warehouse');assert.match(order.issue!,/Weather/);
 assert.throws(()=>updateDemoOrder(order,{action:'advance',expectedVersion:1,nextStage:'shipped',note:'Ready to ship.',carrier:'Demo',tracking:'TEST-100',shippingCost:'22.50'},'blocked',at),/Resolve/);
 updateDemoOrder(order,{action:'resolve',expectedVersion:1,note:'Dispatch has resumed.'},'resolved',at);
 assert.equal(order.issue,null);assert.equal(order.events.at(-2)?.kind,'delay');assert.equal(order.events.at(-1)?.kind,'resolved');
});
test('revised unpaid orders require acceptance while started orders cannot be repriced',()=>{
 const order=createDemoOrder(q,'order',at);
 reopenOrderAcceptance(order,2,at);assert.equal(order.stage,'awaiting_acceptance');assert.equal(order.total_minor,10000);
 refreshOrderAcceptance(order,{...q,revision:2,total_minor:12000},at);assert.equal(order.stage,'awaiting_payment');assert.equal(order.quote_revision,2);assert.equal(order.total_minor,12000);
 const paid=createDemoOrder(q,'paid',at,true),before=structuredClone(paid);
 assert.throws(()=>reopenOrderAcceptance(paid,2,at),/has started/);assert.deepEqual(paid,before);
});

test('purchase and warehouse milestones require valid internal records without partial mutation',()=>{
 const order=createDemoOrder(q,'order',at);simulateCheckout(order,{attemptId,outcome:'success',expectedVersion:0,quoteRevision:1},at);
 const before=structuredClone(order);
 assert.throws(()=>updateDemoOrder(order,{action:'advance',expectedVersion:1,nextStage:'purchased',note:'Sample purchase.'},'buy',at),/reference/);assert.deepEqual(order,before);
 assert.throws(()=>updateDemoOrder(order,{action:'advance',expectedVersion:1,nextStage:'purchased',note:'Sample purchase.',storeReference:'STORE-100',purchaseCost:'1.001'},'buy',at),/decimal/);assert.deepEqual(order,before);
 updateDemoOrder(order,{action:'advance',expectedVersion:1,nextStage:'purchased',note:'Sample purchase.',storeReference:'STORE-100',purchaseCost:'100.25'},'buy',at);
 assert.equal(order.operations?.purchase?.cost_usd_cents,10025);
 const purchased=structuredClone(order);
 assert.throws(()=>updateDemoOrder(order,{action:'advance',expectedVersion:2,nextStage:'us_warehouse',note:'Received sample.',warehouseReference:'RECEIPT-100',weightKg:'0'},'warehouse',at),/range/);assert.deepEqual(order,purchased);
 updateDemoOrder(order,{action:'advance',expectedVersion:2,nextStage:'us_warehouse',note:'Received sample.',warehouseReference:'RECEIPT-100',weightKg:'0.125'},'warehouse',at);
 assert.equal(order.operations?.warehouse?.weight_grams,125);
});
test('item/cost review blocks fulfilment until a recorded resolution and retains history',()=>{
 const order=createDemoOrder(q,'order',at,true);
 updateDemoOrder(order,{action:'flag_review',expectedVersion:0,reviewKind:'unavailable',reviewDetails:'Sample stock unavailable at store.',note:'The team is checking item availability.'},'review',at);
 const before=structuredClone(order);
 assert.throws(()=>updateDemoOrder(order,{action:'advance',expectedVersion:1,nextStage:'shipped',carrier:'Demo',tracking:'TEST-100',shippingCost:'10',note:'Try dispatch.'},'dispatch',at),/review/);assert.deepEqual(order,before);
 assert.throws(()=>updateDemoOrder(order,{action:'resolve_review',expectedVersion:1,note:'Resolved review.'},'resolve',at),/resolution/);assert.deepEqual(order,before);
 updateDemoOrder(order,{action:'resolve_review',expectedVersion:1,reviewDetails:'Sample stock secured at same cost.',note:'The item is available; shipping can continue.'},'resolve',at);
 assert.equal(order.operations?.reviews[0].resolved_at,at);assert.equal(order.total_minor,q.total_minor);
});

test('cancellation pauses unpaid checkout and fulfilment; declining retains reason and resumes',()=>{
 const order=createDemoOrder(q,'order',at);
 cancellationAction(order,{action:'request_cancellation',expectedVersion:0,reason:'Changed my mind about this item.'},'request',at);
 const held=structuredClone(order);
 assert.throws(()=>simulateCheckout(order,{attemptId,outcome:'success',expectedVersion:1,quoteRevision:1},at),/cancellation/);assert.deepEqual(order,held);
 assert.throws(()=>cancellationAction(order,{action:'request_cancellation',expectedVersion:1,reason:'Duplicate request.'},'dup',at),/already/);
 assert.throws(()=>reopenOrderAcceptance(order,2,at),/cancellation/);
 cancellationAction(order,{action:'reject_cancellation',expectedVersion:1,note:'Sample decision: cancellation declined for this test.'},'decline',at);
 assert.equal(order.cancellations?.[0].status,'rejected');assert.equal(order.stage,'awaiting_payment');
 simulateCheckout(order,{attemptId,outcome:'success',expectedVersion:2,quoteRevision:1},at);assert.equal(order.stage,'awaiting_purchase');
});
test('approved paid cancellation stops fulfilment and creates exactly one full simulated refund',()=>{
 const order=createDemoOrder(q,'order',at,true);
 cancellationAction(order,{action:'request_cancellation',expectedVersion:0,reason:'Please cancel this sample shipment.'},'request',at);
 assert.throws(()=>updateDemoOrder(order,{action:'advance',expectedVersion:1,nextStage:'shipped',carrier:'Demo',tracking:'TEST-100',shippingCost:'20',note:'Try to dispatch.'},'ship',at),/cancellation/);
 cancellationAction(order,{action:'approve_cancellation',expectedVersion:1,note:'Cancellation approved for this sample order.'},'approve',at);
 assert.equal(order.stage,'cancelled');assert.equal(order.cancelled_from,'us_warehouse');assert.equal(order.refund?.amount_minor,order.total_minor);assert.equal(order.refund?.status,'pending');
 const before=structuredClone(order);
 assert.throws(()=>updateDemoOrder(order,{action:'flag_review',expectedVersion:2,note:'Try to reopen.',reviewKind:'cost_change',reviewDetails:'No longer active.'},'reopen',at),/cancelled/);assert.deepEqual(order,before);
 assert.throws(()=>cancellationAction(order,{action:'simulate_refund',expectedVersion:1,note:'Refund sample.'},'stale',at),/changed/);assert.deepEqual(order,before);
 cancellationAction(order,{action:'simulate_refund',expectedVersion:2,note:'Sample refund completed without moving funds.'},'refund',at);
 assert.equal(order.refund?.status,'simulated');assert.match(order.refund!.reference!,/DEMO-REFUND/);
 const refunded=structuredClone(order);
 assert.throws(()=>cancellationAction(order,{action:'simulate_refund',expectedVersion:3,note:'Duplicate refund.'},'dup',at),/no pending/);assert.deepEqual(order,refunded);
});
test('unpaid cancellation needs no refund; delivered orders and invalid decisions cannot mutate',()=>{
 const order=createDemoOrder(q,'order',at);
 cancellationAction(order,{action:'request_cancellation',expectedVersion:0,reason:'Cancel this unpaid request.'},'request',at);
 const before=structuredClone(order);
 assert.throws(()=>cancellationAction(order,{action:'approve_cancellation',expectedVersion:1,note:'bad'},'bad',at),/decision/);assert.deepEqual(order,before);
 cancellationAction(order,{action:'approve_cancellation',expectedVersion:1,note:'Cancelled before demo payment.'},'approve',at);assert.equal(order.refund,undefined);
 const delivered=createDemoOrder(q,'delivered',at,true);delivered.stage='delivered';const original=structuredClone(delivered);
 assert.throws(()=>cancellationAction(delivered,{action:'request_cancellation',expectedVersion:0,reason:'After delivery cancellation.'},'late',at),/delivered/);assert.deepEqual(delivered,original);
});

test('cancelled customer projection clears operational hold while preserving staff history',()=>{
 const order=createDemoOrder(q,'order',at,true);
 updateDemoOrder(order,{action:'flag_review',expectedVersion:0,reviewKind:'unavailable',reviewDetails:'Internal supplier issue.',note:'The team is checking availability.'},'review',at);
 assert.equal(customerOrder(order).fulfillment_hold,true);
 cancellationAction(order,{action:'request_cancellation',expectedVersion:1,reason:'Please cancel due to availability.'},'request',at);
 cancellationAction(order,{action:'approve_cancellation',expectedVersion:2,note:'Cancellation approved.'},'approve',at);
 const visible=customerOrder(order);assert.equal(visible.fulfillment_hold,false);assert.equal(visible.operations,undefined);assert.equal(order.operations?.reviews.length,1);
});
