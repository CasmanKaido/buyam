import test from 'node:test';
import assert from 'node:assert/strict';
import { orderCost, ownerOverview, recordStaffActivity, type StaffActivity } from '../lib/owner-overview.ts';
import { createDemoOrder } from '../lib/order-workflow.ts';
import type { QuoteRecord } from '../lib/demo-store.ts';
const at='2026-10-16T12:00:00Z';
const order=()=>createDemoOrder({id:'quote',revision:1,customer_id:'customer',product:'Sample item',quantity:1,variation:'Black',address:'Sample Lagos',total_minor:200000,accepted_at:at},'order',at);
const quotes=[{id:'quote',revisions:[{revision:1,breakdown:{product:10,international:2}},{revision:2,breakdown:{product:99,international:20}}]}] as QuoteRecord[];
test('owner costs use the accepted snapshot and preserve missing versus zero records',()=>{
 const row=order();row.operations={reviews:[],purchase:{reference:'store',cost_usd_cents:1100,at},shipping:{cost_usd_cents:0,at}};
 const cost=orderCost(row,quotes);assert.deepEqual(cost.purchase,{quoted:1000,actual:1100,difference:100});assert.deepEqual(cost.shipping,{quoted:200,actual:0,difference:-200});
 row.quote_revision=3;assert.equal(orderCost(row,quotes).purchase.difference,null);
 assert.deepEqual(orderCost(order(),quotes).shipping,{quoted:200,actual:null,difference:null});
});
test('owner work counts retain paused stages and exclude closed orders from active work',()=>{
 const waiting=order(),held={...order(),id:'held',stage:'awaiting_purchase' as const,cancellations:[{id:'cancel',reason:'Sample',requested_at:at,status:'pending' as const,decision:null,decided_at:null}]};
 const cancelled={...order(),id:'cancelled',stage:'cancelled' as const,refund:{status:'pending' as const,amount_minor:200000,reference:null,at:null}};
 const delivered={...order(),id:'delivered',stage:'delivered' as const,issue:'Historical delay'};
 const summary=ownerOverview([waiting,held,cancelled,delivered],quotes);
 assert.equal(summary.active,2);assert.equal(summary.waiting,1);assert.equal(summary.purchases,1);assert.equal(summary.cancellations,1);assert.equal(summary.refunds,1);assert.equal(summary.refund_minor,200000);assert.equal(summary.attention.length,2);assert.equal(summary.compared,0);assert.equal(summary.cost_difference,0);
});
test('comparable cost totals exclude unknown snapshots and activity reads do not mutate history',()=>{
 const row=order();row.operations={reviews:[],purchase:{reference:'store',cost_usd_cents:1200,at}};
 const missing={...row,id:'missing',quote_revision:8};
 const data:{staff_activity?:StaffActivity[]}={};
 for(let i=0;i<55;i++)recordStaffActivity(data,{id:String(i),actor_id:'staff',action:'Updated tracking',entity:'order',entity_id:'order',product:'Sample',at:new Date(Date.parse(at)+i*1000).toISOString()});
 const before=structuredClone(data);const summary=ownerOverview([row,missing],quotes,data.staff_activity);
 assert.equal(summary.compared,1);assert.equal(summary.cost_difference,200);assert.equal(summary.activity.length,50);assert.equal(summary.activity_total,55);assert.equal(summary.activity[0].id,'54');assert.deepEqual(data,before);
});
