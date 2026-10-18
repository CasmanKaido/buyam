import test from 'node:test';
import assert from 'node:assert/strict';
import {emailStatusQuery,emailStatusRow,emailJobSummary,localEmailStatus,type EmailStatusRow} from '../lib/email-status.ts';
const row:EmailStatusRow={id:'00000000-0000-4000-8000-000000000001',quote_id:'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',quote_revision:1,status:'pending',attempts:0,next_attempt_at:'2026-10-18T12:00:00.000Z',lease_until:null,last_result:null,created_at:'2026-10-18T11:00:00.000Z',sent_at:null};
const at=Date.parse('2026-10-18T12:00:00.000Z');
test('email status filters accept only bounded pages, known statuses and exact quote IDs',()=>{
 assert.deepEqual(emailStatusQuery(new URLSearchParams()),{page:1,status:'all',quote:''});
 assert.equal(emailStatusQuery(new URLSearchParams({quote:row.quote_id.toUpperCase(),status:'failed'})).quote,row.quote_id);
 for(const params of ['page=0','page=1.1','page=100001','status=sent,failed','quote=customer@example.test','quote=aaaa*'])assert.throws(()=>emailStatusQuery(new URLSearchParams(params)));
});
test('email status projection strips private content and unknown result strings',()=>{
 const projected=emailStatusRow({...row,recipient:'private@example.test',body:'private continuation',subject:'secret',sender:'private',lease_token:'secret',last_result:'private@example.test'} as EmailStatusRow);
 assert.deepEqual(projected,row);
 assert.equal(emailStatusRow({...row,last_result:'http_403'}).last_result,'http_403');
});
test('email pagination filters before slicing, sorts consistently and clamps older-page requests',()=>{
 const rows=Array.from({length:61},(_,i)=>({...row,id:String(i).padStart(36,'0'),created_at:new Date(at+i*1000).toISOString(),status:i%2?'failed' as const:'pending' as const}));
 const result=localEmailStatus(rows,{page:2,status:'pending',quote:row.quote_id});
 assert.equal(result.total,31);assert.equal(result.rows.length,6);assert.equal(result.pages,2);assert.equal(result.rows[0].id,rows[10].id);
 assert.equal(localEmailStatus(rows,{page:999,status:'all',quote:''}).page,3);
 assert.equal(localEmailStatus(rows,{page:1,status:'sent',quote:''}).total,0);
});
test('email status distinguishes acceptance, expired worker leases, scheduled retries and uncertain history',()=>{
 assert.match(emailJobSummary({...row,status:'sent'},at).detail,/Inbox delivery is not confirmed/);
 assert.equal(emailJobSummary({...row,status:'sending',lease_until:new Date(at+1).toISOString()},at).label,'Sending');
 assert.equal(emailJobSummary({...row,status:'sending',lease_until:new Date(at).toISOString()},at).label,'Waiting for worker recovery');
 assert.equal(emailJobSummary({...row,attempts:2},at).label,'Waiting to retry');
 assert.match(emailJobSummary({...row,next_attempt_at:new Date(at+1000).toISOString()},at).detail,/scheduled/);
 assert.match(emailJobSummary({...row,status:'failed',last_result:'legacy_review_required'},at).detail,/do not replay/);
 assert.match(emailJobSummary({...row,status:'obsolete'},at).detail,/will not be sent/);
});
