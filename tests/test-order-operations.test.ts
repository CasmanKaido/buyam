import test from 'node:test';import assert from 'node:assert/strict';
import {recordTestOperation,type TestOrder} from '../lib/test-order-domain.ts';
import {customerOrder} from '../lib/order-workflow.ts';
const at='2026-10-17T12:00:00Z';
const fixture=():TestOrder=>({id:'run',quote_id:'quote',quote_revision:1,customer_id:'customer',product:'Fixture',quantity:1,variation:'Black',address:'Synthetic only',total_minor:10000,created_at:at,stage:'awaiting_purchase',payment:'demo_verified',sample_paid:true,carrier:'',tracking_number:'',issue:null,version:0,events:[],test_run:{source_order_id:'source',payment_reference:'verified-test'}});
const act=(o:TestOrder,action:string,fields:Record<string,unknown>={})=>recordTestOperation(o,{action,expectedVersion:o.version,note:'Synthetic customer-facing update',...fields},at);
test('persistent test operations require verified test identity and preserve accepted amounts',()=>{
 const source=fixture();assert.throws(()=>act({...source,sample_paid:false},'advance',{nextStage:'purchased'}));
 assert.throws(()=>act(source,'advance',{nextStage:'shipped'}));assert.throws(()=>act(source,'advance',{nextStage:'purchased',storeReference:'TEST',purchaseCost:'1.001'}));assert.equal(source.version,0);assert.equal(source.operations,undefined);
 let o=act(source,'advance',{nextStage:'purchased',storeReference:'TEST-STORE',purchaseCost:'100.50'});assert.equal(o.operations?.purchase?.cost_usd_cents,10050);
 assert.throws(()=>recordTestOperation(o,{action:'note',expectedVersion:0,note:'Stale write attempt'},at));
 o=act(o,'advance',{nextStage:'us_warehouse',warehouseReference:'TEST-US',weightKg:'2.450'});assert.equal(o.operations?.warehouse?.weight_grams,2450);
 assert.throws(()=>act(o,'advance',{nextStage:'shipped',shippingCost:'20'}));
 o=act(o,'advance',{nextStage:'shipped',shippingCost:'20',carrier:'Test carrier',tracking:'TEST-TRACK'});
 for(const nextStage of ['arrived_nigeria','out_for_delivery','delivered'])o=act(o,'advance',{nextStage});
 assert.equal(o.stage,'delivered');assert.equal(o.total_minor,10000);assert.equal(o.test_run.source_order_id,'source');assert.ok(!('operations' in customerOrder(o)));assert.equal(source.stage,'awaiting_purchase');
});
test('test reviews, delays and customer cancellation block progression until explicit resolution',()=>{
 let o=act(fixture(),'flag_review',{reviewKind:'unavailable',reviewDetails:'Supplier cannot fulfill this variant'});assert.equal(customerOrder(o).fulfillment_hold,true);
 assert.throws(()=>act(o,'advance',{nextStage:'purchased'}));
 o=act(o,'resolve_review',{reviewDetails:'Customer agreed to keep original item after restock'});o=act(o,'delay');assert.throws(()=>act(o,'advance',{nextStage:'purchased'}));o=act(o,'resolve');
 o=act(o,'request_cancellation',{reason:'Synthetic cancellation request'});assert.throws(()=>act(o,'advance',{nextStage:'purchased'}));o=act(o,'approve_cancellation');assert.equal(o.refund?.status,'pending');
 assert.throws(()=>act(o,'advance',{nextStage:'purchased'}));o=act(o,'simulate_refund');assert.equal(o.refund?.status,'simulated');assert.throws(()=>act(o,'simulate_refund'));
});
