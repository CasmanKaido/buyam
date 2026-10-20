import test from 'node:test';
import assert from 'node:assert/strict';
import {paymentStatusQuery,paymentStatusRow,paymentSummary,type PaymentStatusRow} from '../lib/payment-status.ts';
const row:PaymentStatusRow={reference:'buyam-aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',order_id:'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',quote_revision:2,amount_minor:6301750,currency:'NGN',status:'pending',provider_status:null,verified_at:null,created_at:'2026-10-20T12:00:00Z',recheck_attempts:1,recheck_next_at:'2026-10-20T12:10:00Z',recheck_last_at:null,recheck_lease_until:null,recheck_stopped:false,recheck_result:null};
test('payment filters accept exact IDs and bounded pages, rejecting query injection',()=>{
 assert.deepEqual(paymentStatusQuery(new URLSearchParams()),{page:1,status:'all',order:''});
 assert.equal(paymentStatusQuery(new URLSearchParams({order:row.order_id.toUpperCase(),status:'needs_review'})).order,row.order_id);
 for(const query of ['page=0','page=100001','page=1.2','status=success,failed','order=foo*','order=eq.anything'])assert.throws(()=>paymentStatusQuery(new URLSearchParams(query)));
});
test('payment projection excludes private fields and arbitrary provider messages',()=>{
 const projected=paymentStatusRow({...row,email:'secret@example.test',customer_id:'secret',authorization_url:'secret',recheck_lease:'secret',provider_status:'secret@example.test',recheck_result:'provider body'} as PaymentStatusRow);
 assert.deepEqual(projected,row);
});
test('recovery exhaustion is review, outages stay pending, late confirmation wins display',()=>{
 assert.equal(paymentSummary(row,0).label,'Pending');
 assert.equal(paymentSummary({...row,recheck_stopped:true},0).label,'Needs review');
 assert.equal(paymentSummary({...row,status:'success',recheck_stopped:true},0).label,'Confirmed · TEST');
 assert.match(paymentSummary({...row,recheck_result:'provider_unavailable'},0).detail,/unavailable/);
 assert.equal(paymentSummary({...row,recheck_lease_until:'2026-10-20T12:10:00Z'},Date.parse('2026-10-20T12:09:00Z')).label,'Checking');
 assert.equal(paymentSummary({...row,recheck_lease_until:'2026-10-20T12:10:00Z'},Date.parse('2026-10-20T12:11:00Z')).label,'Pending');
});
