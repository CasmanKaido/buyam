import test from 'node:test';
import assert from 'node:assert/strict';
import {cronAuthorized,reconcilePayments} from '../lib/payment-reconciliation.ts';
test('recovery fails closed without a strong, exact bearer credential',()=>{
 const secret='x'.repeat(32);
 assert.equal(cronAuthorized(`Bearer ${secret}`,secret),true);
 for(const header of [null,secret,`bearer ${secret}`,`Bearer ${secret} `,`Bearer ${'y'.repeat(32)}`])assert.equal(cronAuthorized(header,secret),false);
 assert.equal(cronAuthorized('Bearer short','short'),false);
 assert.equal(cronAuthorized('Bearer undefined',undefined),false);
});
test('missed notifications are verified; outages are retried without recording false payment failure',async()=>{
 const settled:unknown[]=[];
 const result=await reconcilePayments({claim:async()=>[{reference:'missed',lease:'one'},{reference:'outage',lease:'two'},{reference:'webhook-race',lease:'three'}],verify:async ref=>{if(ref==='outage')throw new Error('secret provider body')},settle:async(claim,result)=>{settled.push([claim.reference,claim.lease,result]);return claim.reference!=='webhook-race'}});
 assert.deepEqual(result,{claimed:3,checked:2,unavailable:1,lease_lost:1});
 assert.deepEqual(settled,[['missed','one','verified'],['outage','two','provider_unavailable'],['webhook-race','three','verified']]);
 assert.equal(JSON.stringify(result).includes('secret'),false);
});
test('a lost database settlement fails the invocation, leaving its lease for recovery',async()=>{
 await assert.rejects(reconcilePayments({claim:async()=>[{reference:'one',lease:'token'}],verify:async()=>{},settle:async()=>{throw new Error('database unavailable')}}));
 assert.deepEqual(await reconcilePayments({claim:async()=>[],verify:async()=>{assert.fail()},settle:async()=>{assert.fail()}}),{claimed:0,checked:0,unavailable:0,lease_lost:0});
});
