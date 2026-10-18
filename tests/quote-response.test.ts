import test from 'node:test';
import assert from 'node:assert/strict';
import { pickQuoteResponse } from '../lib/quote-response.ts';
test('late demo quotation reads cannot undo acceptance or a sent reply',()=>{
 const current={id:'quote',status:'accepted',state_version:4};assert.equal(pickQuoteResponse(current,{id:'quote',status:'approved',state_version:3}),current);
 const replied={id:'quote',status:'requested',state_version:2};assert.equal(pickQuoteResponse(replied,{id:'quote',status:'needs_information',state_version:1}),replied);
 assert.equal(pickQuoteResponse(current,{id:'quote',status:'approved',state_version:5}).status,'approved');
 const rejected={id:'quote',status:'rejected',state_version:6};assert.equal(pickQuoteResponse(rejected,{id:'quote',status:'needs_information',state_version:5}),rejected);
});
test('live quote responses remain monotonic while new quote identities can load',()=>{
 const current={id:'quote',status:'accepted'};assert.equal(pickQuoteResponse(current,{id:'quote',status:'approved'}),current);
 assert.equal(pickQuoteResponse({id:'quote',status:'requested'},{id:'quote',status:'approved'}).status,'approved');
 assert.equal(pickQuoteResponse(current,{id:'other',status:'requested'}).id,'other');
});
