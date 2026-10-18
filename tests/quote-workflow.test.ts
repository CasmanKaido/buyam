import test from 'node:test';
import assert from 'node:assert/strict';
import { clarify, reply, publishRevision, acceptRevision, rejectQuote } from '../lib/quote-workflow.ts';
import { newDemoQuote } from '../lib/demo-store.ts';
const at='2026-10-16T12:00:00Z';
const later='2026-10-16T13:00:00Z';
const price={breakdown:{product:10,usDelivery:0,international:0,customs:0,localDelivery:0,service:1},fx:1600};
function quote(){return newDemoQuote({product:'Test',url:'https://amazon.com/',email:'test@example.test',quantity:1,variation:'Blue',address:'Demo Lagos',customer_id:'customer',access_hash:'hash'})}
test('declining requires a reason/current version and closes either pending state without losing the conversation',()=>{
 const q=quote(),before=structuredClone(q);
 for(const reason of ['', 'tiny','x'.repeat(2001)]){assert.throws(()=>rejectQuote(q,0,reason,at),/reason/);assert.deepEqual(q,before)}
 clarify(q,0,'Please confirm the exact size.','question',at);const pending=structuredClone(q);
 assert.throws(()=>rejectQuote(q,0,'Item unavailable at this seller.',later),/changed/);assert.deepEqual(q,pending);
 rejectQuote(q,1,'  Item unavailable at this seller.  ',later);assert.equal(q.status,'rejected');assert.equal(q.state_version,2);assert.deepEqual(q.rejection,{reason:'Item unavailable at this seller.',at:later});assert.deepEqual(q.conversation,pending.conversation);
 const closed=structuredClone(q);
 assert.throws(()=>rejectQuote(q,2,'A second decision.',later),/Only a request/);
 assert.throws(()=>reply(q,2,'The size is nine.','reply',later));assert.throws(()=>clarify(q,2,'Another question.','question',later));assert.throws(()=>publishRevision(q,2,price,'staff',later,false));assert.throws(()=>acceptRevision(q,0,later));assert.deepEqual(q,closed);
 const direct=quote();rejectQuote(direct,0,'This store listing is unavailable.',at);assert.equal(direct.status,'rejected');
});
test('approved and accepted quotations cannot be declined through request rejection',()=>{
 const q=quote();publishRevision(q,0,price,'staff',at,false);const approved=structuredClone(q);
 assert.throws(()=>rejectQuote(q,1,'Not available any longer.',later),/Only a request/);assert.deepEqual(q,approved);
 acceptRevision(q,1,at);const accepted=structuredClone(q);assert.throws(()=>rejectQuote(q,2,'Not available any longer.',later),/Only a request/);assert.deepEqual(q,accepted);
});
test('clarification requires a current pending request and resumes only after a valid reply',()=>{
 const q=quote();
 assert.throws(()=>clarify(q,0,'','question',at));assert.equal(q.status,'requested');assert.equal(q.conversation.length,0);
 clarify(q,0,'Please confirm your shoe size.','question',at);
 assert.equal(q.status,'needs_information');assert.equal(q.state_version,1);
 assert.throws(()=>reply(q,0,'UK size nine.','reply',later),/changed/);
 assert.throws(()=>publishRevision(q,1,price,'staff',at,false),/pending/);
 reply(q,1,'UK size nine, please.','reply',later);
 assert.equal(q.status,'requested');assert.equal(q.state_version,2);assert.equal(q.conversation[1].role,'customer');
 assert.throws(()=>reply(q,2,'Repeated reply.','repeat',later));assert.equal(q.conversation.length,2);
});
test('revised prices preserve earlier acceptance and reject stale acceptance',()=>{
 const q=quote();publishRevision(q,0,price,'staff',at,false);
 assert.equal(q.revision,1);assert.equal(q.total_minor,1760000);
 acceptRevision(q,1,at);assert.equal(q.accepted_revision,1);
 publishRevision(q,2,{...price,breakdown:{...price.breakdown,product:20},reason:'Seller price increased.'},'staff',later,true);
 assert.equal(q.status,'approved');assert.equal(q.revision,2);assert.equal(q.accepted_revision,null);assert.equal(q.accepted_at,null);
 assert.equal(q.revisions[0].total_minor,1760000);assert.equal(q.revisions[0].accepted_at,at);assert.equal(q.revisions[0].superseded_at,later);
 assert.equal(q.revisions[1].total_minor,3360000);assert.equal(q.revisions[1].expires_at,'2026-10-17T13:00:00.000Z');
 assert.throws(()=>acceptRevision(q,1,later),/price has changed/);assert.throws(()=>acceptRevision(q,undefined,later));
 acceptRevision(q,2,later);assert.equal(q.accepted_revision,2);assert.throws(()=>acceptRevision(q,2,later),/already accepted/);
});
test('invalid or stale revisions leave price history untouched',()=>{
 const q=quote();publishRevision(q,0,price,'staff',at,false);const before=structuredClone(q);
 assert.throws(()=>publishRevision(q,1,{...price,reason:' '},'staff',later,true));assert.deepEqual(q,before);
 assert.throws(()=>publishRevision(q,1,{...price,reason:'Invalid charge.',breakdown:{...price.breakdown,product:-1}},'staff',later,true));assert.deepEqual(q,before);
 assert.throws(()=>publishRevision(q,0,{...price,reason:'A stale change.'},'staff',later,true),/changed/);assert.deepEqual(q,before);
 assert.throws(()=>clarify(q,1,'Change the size please.','question',later));assert.deepEqual(q,before);
 assert.throws(()=>acceptRevision(q,1,'2026-10-18T00:00:00Z'),/expired/);assert.deepEqual(q,before);
});
