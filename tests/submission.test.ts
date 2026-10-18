import test from 'node:test';import assert from 'node:assert/strict';
import {submissionHash,submissionId,previousSubmission} from '../lib/submission.ts';
import {restoreSubmission,quoteDestination} from '../lib/submission-client.ts';
const id='a0000000-0000-4000-8000-000000000001';
test('submission keys are bounded UUIDs and client state never restores extra or secret fields',()=>{
 assert.equal(submissionId(id.toUpperCase()),id);assert.equal(restoreSubmission(id),id);
 for(const value of [null,'',id+'extra','../path','{ "token":"secret" }']){assert.throws(()=>submissionId(value));assert.equal(restoreSubmission(value),null);}
 assert.equal(quoteDestination({id}),`/quote/${id}`);assert.equal(quoteDestination({id,token:'a'.repeat(64)}),`/quote/${id}#${'a'.repeat(64)}`);assert.throws(()=>quoteDestination({id:'https://evil.example'}));
});
test('request fingerprint is stable for object order but detects changed items, contact or quantities',()=>{
 const input={items:[{product:'Item',quantity:1}],delivery:{phone:'+2348012345678',state:'Lagos'}};
 const hash=submissionHash(input);assert.match(hash,/^[a-f0-9]{64}$/);
 assert.equal(hash,submissionHash({delivery:{state:'Lagos',phone:'+2348012345678'},items:[{quantity:1,product:'Item'}]}));
 assert.notEqual(hash,submissionHash({...input,items:[{product:'Item',quantity:2}]}));assert.notEqual(hash,submissionHash({...input,delivery:{...input.delivery,phone:'+2348012345679'}}));
});
test('a submission ID is scoped to its customer and changed payload cannot silently create another quote',()=>{
 const records=[{customer_id:'owner',request_id:id,request_hash:'saved',quote_id:'quote'}];
 assert.deepEqual(previousSubmission(records,'owner',id,'saved'),{id:'quote',conflict:false});
 assert.deepEqual(previousSubmission(records,'owner',id,'changed'),{id:'quote',conflict:true});
 assert.equal(previousSubmission(records,'other',id,'saved'),null);
});
