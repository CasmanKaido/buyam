import test from 'node:test';import assert from 'node:assert/strict';
import {consumeLocalUsage,providerDailyLimit,type UsageCounter} from '../lib/usage-policy.ts';
import {limitedJSON} from '../lib/request-body.ts';
test('account quotas are isolated, expire, and denied calls consume no global allowance',()=>{
 const rows:UsageCounter[]=[];for(let n=0;n<10;n++)assert.equal(consumeLocalUsage(rows,'import','a',100,120).allowed,true);
 const before=JSON.stringify(rows);assert.deepEqual(consumeLocalUsage(rows,'import','a',100,121),{allowed:false,retry_after:59});assert.equal(JSON.stringify(rows),before);
 assert.equal(consumeLocalUsage(rows,'import','b',100,121).allowed,true);assert.equal(consumeLocalUsage(rows,'import','a',100,180).allowed,true);
 for(let n=0;n<49;n++)assert.equal(consumeLocalUsage(rows,'import','a',100,240+n*60).allowed,true);
 assert.equal(consumeLocalUsage(rows,'import','a',100,4000).allowed,false);assert.equal(consumeLocalUsage(rows,'import','a',100,86400).allowed,true);
});
test('global provider budget is shared, counts attempts and invalid configuration disables spending',()=>{
 const rows:UsageCounter[]=[];assert.equal(consumeLocalUsage(rows,'provider','a',2,100).allowed,true);assert.equal(consumeLocalUsage(rows,'provider','b',2,101).allowed,true);
 assert.equal(consumeLocalUsage(rows,'provider','c',2,102).allowed,false);assert.equal(consumeLocalUsage(rows,'provider','c',2,86400).allowed,true);
 assert.equal(providerDailyLimit(undefined),100);assert.equal(providerDailyLimit('0'),0);for(const value of ['-1','Infinity','10x','10001'])assert.equal(providerDailyLimit(value),0);
 assert.equal(consumeLocalUsage([],'provider','a',0,1).allowed,false);
});
test('request body byte limit cannot be bypassed by omitted or understated headers',async()=>{
 const req=(body:string,headers={})=>new Request('http://localhost',{method:'POST',body,headers});
 assert.deepEqual(await limitedJSON(req('{"x":1}'),10),{x:1});
 await assert.rejects(limitedJSON(req('{"x":"too large"}',{'Content-Length':'1'}),10),/too large/);
 await assert.rejects(limitedJSON(req('{"x":"éé"}'),10),/too large/);
 await assert.rejects(limitedJSON(req('null'),10),/JSON object/);
});
