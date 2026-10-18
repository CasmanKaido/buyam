import test from 'node:test';
import assert from 'node:assert/strict';
import {reviewTiming,reviewClock,validateReviewSettings} from '../lib/quote-review.ts';
const at='2026-10-17T12:00:00Z',now=Date.parse(at);
test('review countdown is anchored to the saved review start and survives a reload',()=>{
 const quote={created_at:at,review_started_at:at,review_wait_seconds:180};
 assert.equal(reviewTiming(quote,now).remainingSeconds,180);
 assert.equal(reviewTiming(quote,now+61000).remainingSeconds,119);
 assert.deepEqual(reviewTiming(JSON.parse(JSON.stringify(quote)),now+61000),reviewTiming(quote,now+61000));
 assert.equal(reviewClock(119),'1:59');assert.equal(reviewClock(0),'0:00');
 assert.equal(reviewTiming(quote,now+180000).remainingSeconds,0);
 assert.equal(reviewTiming(quote,now+999999).remainingSeconds,0);
 assert.equal(reviewTiming({...quote,review_started_at:'2026-10-17T12:05:00Z'},now+300000).remainingSeconds,180);
});
test('review estimates validate policy and preserve honest fallbacks for old or invalid dates',()=>{
 assert.equal(validateReviewSettings({minutes:3},1,at).minutes,3);
 for(const minutes of [0,-1,1.5,121,NaN,'3',null])assert.throws(()=>validateReviewSettings({minutes},1,at));
 assert.equal(reviewTiming({created_at:at},now).remainingSeconds,180);
 assert.equal(reviewTiming({created_at:'not-a-date'},now).remainingSeconds,null);
 assert.equal(reviewTiming({created_at:at,review_wait_seconds:Infinity},now).durationSeconds,180);
});
