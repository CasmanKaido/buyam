import test from 'node:test';
import assert from 'node:assert/strict';
import { newDemoQuote } from '../lib/demo-store.ts';
import { createDemoOrder } from '../lib/order-workflow.ts';
import { customerInbox, setInboxRead } from '../lib/customer-inbox.ts';
import { rejectQuote } from '../lib/quote-workflow.ts';
const at='2026-10-16T12:00:00Z';
test('declined request produces one stable owned update with a persistent read marker',()=>{
 const quote=newDemoQuote({product:'Unavailable item',url:'https://amazon.com/',quantity:1,variation:'Blue',address:'PRIVATE',email:'private@example.test',customer_id:'owner',access_hash:'PRIVATE'});
 rejectQuote(quote,0,'The seller no longer stocks this item. Try another listing.',at);
 const data={quotes:[quote],orders:[],inbox_reads:{}};
 const feed=customerInbox(data,'owner');assert.equal(feed.length,1);assert.equal(feed[0].title,'Request declined');assert.equal(feed[0].message,quote.rejection?.reason);assert.equal(feed[0].href,`/quote/${quote.id}`);assert.deepEqual(customerInbox(data,'other'),[]);assert.doesNotMatch(JSON.stringify(feed),/PRIVATE|private@example/);
 setInboxRead(data,'owner',[feed[0].id],true);assert.equal(customerInbox(JSON.parse(JSON.stringify(data)),'owner')[0].read,true);
});
function fixture(){
 const quote=newDemoQuote({product:'Sample headphones',url:'https://www.amazon.com/',quantity:1,variation:'Black',address:'PRIVATE ADDRESS',email:'private@example.test',customer_id:'owner',access_hash:'PRIVATE HASH'});
 quote.revisions=[{revision:1,breakdown:{product:10,usDelivery:0,international:0,customs:0,localDelivery:0,service:1},fx:1000,total_minor:1100000,approved_at:at,expires_at:'2026-10-17T12:00:00Z',reason:'First approved quotation',accepted_at:at,superseded_at:null}];quote.revision=1;quote.total_minor=1100000;quote.accepted_at=at;
 quote.conversation=[{id:'staff-question',role:'staff',text:'Please confirm the exact colour.',created_at:at},{id:'customer-answer',role:'customer',text:'PRIVATE customer reply.',created_at:at}];
 const order=createDemoOrder(quote,'order',at);order.events.push({id:'dispatch',kind:'milestone',stage:'shipped',note:'Your sample order was dispatched.',at:'2026-10-16T13:00:00Z'});
 order.operations={reviews:[{id:'review',kind:'cost_change',details:'PRIVATE staff costs',opened_at:at,resolved_at:null,resolution:null}]};
 return {quotes:[quote],orders:[order],inbox_reads:{} as Record<string,string[]>};
}
test('inbox exposes only owned customer-facing events with stable IDs and safe links',()=>{
 const data=fixture(),items=customerInbox(data,'owner');assert.equal(items.length,3);assert.equal(items[0].title,'Order progress updated');
 assert.deepEqual(customerInbox(data,'other'),[]);assert.deepEqual(customerInbox(data,'owner'),items);
 assert.ok(items.some(item=>item.title==='Quotation ready'));assert.ok(items.some(item=>item.title==='The team needs more details'));
 assert.doesNotMatch(JSON.stringify(items),/PRIVATE|private@example/);assert.ok(items.every(item=>/^\/(quote|orders)\//.test(item.href)));
});
test('read markers are scoped, idempotent, reversible and never hide a later update',()=>{
 const data=fixture(),first=customerInbox(data,'owner')[0];setInboxRead(data,'owner',[first.id],true);setInboxRead(data,'owner',[first.id],true);
 assert.equal(data.inbox_reads.owner.length,1);assert.equal(customerInbox(data,'owner')[0].read,true);
 const persisted=JSON.parse(JSON.stringify(data));assert.equal(customerInbox(persisted,'owner')[0].read,true);
 data.orders[0].events.push({id:'arrival',kind:'milestone',stage:'arrived_nigeria',note:'Sample arrival.',at:'2026-10-16T14:00:00Z'});
 assert.equal(customerInbox(data,'owner')[0].read,false);setInboxRead(data,'owner',[first.id],false);assert.equal(customerInbox(data,'owner').find(item=>item.id===first.id)?.read,false);
 const before=structuredClone(data);assert.throws(()=>setInboxRead(data,'other',[first.id],true),/unavailable/);assert.deepEqual(data,before);
 assert.throws(()=>setInboxRead(data,'owner',[first.id,'foreign'],true),/unavailable/);assert.deepEqual(data,before);
});
test('cancellation decisions and refund simulations are visible while own requests and checkout are excluded',()=>{
 const data=fixture(),order=data.orders[0];order.cancellations=[{id:'own-request',reason:'Changed mind.',requested_at:at,status:'approved',decision:'Cancellation approved.',decided_at:at}];
 order.events.push({id:'own-request',kind:'note',stage:'shipped',note:'Own cancellation request.',at},{id:'checkout:test',kind:'note',stage:'awaiting_payment',note:'Own checkout.',at},{id:'decision',kind:'note',stage:'cancelled',note:'Cancellation approved.',at},{id:'refund',kind:'note',stage:'cancelled',note:'Full demo refund simulated. No funds moved.',at});
 order.refund={status:'simulated',amount_minor:order.total_minor,reference:'DEMO-REFUND-refund',at};
 const items=customerInbox(data,'owner');assert.ok(items.some(item=>item.title==='Cancellation approved'));assert.ok(items.some(item=>item.title==='Demo refund recorded'));assert.doesNotMatch(JSON.stringify(items),/Own cancellation|Own checkout/);
});
