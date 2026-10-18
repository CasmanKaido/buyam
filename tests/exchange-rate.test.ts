import test from 'node:test';
import assert from 'node:assert/strict';
import {parseExchangeRate,markedUpRate,fetchExchangeRate} from '../lib/exchange-rate.ts';
import {validatePricingRules,calculateEstimate} from '../lib/estimate-pricing.ts';
const now=Date.parse('2026-10-18T12:00:00Z'),hour=3600000;
const feed={result:'success',base_code:'USD',time_last_update_unix:(now-12*hour)/1000,time_next_update_unix:(now+12*hour)/1000,time_eol_unix:0,rates:{USD:1,NGN:1380}};
test('USD/NGN feed rejects wrong direction, missing rates, future/stale data and discontinued feeds',()=>{
 assert.equal(parseExchangeRate(feed,now).rate,1380);
 for(const patch of [{result:'error'},{base_code:'NGN'},{rates:{USD:1}},{rates:{USD:1,NGN:'1380'}},{rates:{USD:2,NGN:1380}},{rates:{USD:1,NGN:0}},{time_last_update_unix:(now+hour)/1000},{time_last_update_unix:(now-40*hour)/1000},{time_next_update_unix:(now-hour)/1000},{time_next_update_unix:(now+48*hour)/1000},{time_eol_unix:(now-hour)/1000}])assert.throws(()=>parseExchangeRate({...feed,...patch},now));
 assert.throws(()=>parseExchangeRate(feed,now+13*hour));
});
test('fixed NGN addition uses exact kobo arithmetic and does not compound or accept percentages',()=>{
 const reference=parseExchangeRate(feed,now);assert.equal(markedUpRate(reference,5,now),1385);assert.equal(markedUpRate(reference,0,now),1380);
 assert.equal(markedUpRate({...reference,rate:1380.126},5.01,now),1385.14);
 for(const extra of [-1,undefined,'5',NaN,Infinity,0.001,100001])assert.throws(()=>markedUpRate(reference,extra,now));
 assert.throws(()=>markedUpRate(reference,5,now+13*hour));
});
test('automatic pricing validates the feed/addition snapshot and includes it in the estimate without changing quote amounts',()=>{
 const reference=parseExchangeRate(feed,now),at=new Date(now).toISOString();
 const input={enabled:true,fx_mode:'automatic',fx_markup:5,fx_reference:reference,fx:1385,fx_valid_until:reference.valid_until,us_delivery_usd:0,customs_usd:0,local_delivery_usd:0,service_mode:'fixed',service_value:0,estimate_minutes:10};
 const rules=validatePricingRules(input,1,at);assert.equal(rules.fx,1385);
 for(const patch of [{fx:1380},{fx_markup:-1},{fx_reference:undefined},{fx_valid_until:at},{fx_mode:'other'}])assert.throws(()=>validatePricingRules({...input,...patch},1,at));
 const estimate=calculateEstimate([{product:'Fan',quantity:1,unit_price_minor:1000,currency:'USD'}],[{quantity:1,weight_kg:1}],{version:1,rate_usd:1,method:'actual',divisor:5000,increment_kg:0.5,updated_at:at},rules,at,new Date(now+60000).toISOString(),reference.valid_until);
 assert.equal(estimate.total_minor,1523500);assert.equal(estimate.fx_source?.rate,1380);assert.equal(estimate.fx_markup,5);
 assert.equal(validatePricingRules({...input,enabled:false},2,new Date(now+24*hour).toISOString()).enabled,false);
});
test('rate reader has a fixed public destination, timeout, hourly cache and safe failure',async()=>{
 const current=Date.now(),payload={...feed,time_last_update_unix:Math.floor((current-hour)/1000),time_next_update_unix:Math.floor((current+23*hour)/1000)};
 const mock=(async(url:unknown,init:any)=>{assert.equal(url,'https://open.er-api.com/v6/latest/USD');assert.equal(init.next.revalidate,3600);assert.equal(init.redirect,'error');assert.ok(init.signal);return Response.json(payload)}) as typeof fetch;
 assert.equal((await fetchExchangeRate(mock)).rate,1380);
 for(const reply of [new Response('no',{status:429}),new Response('broken'),Response.json({...payload,rates:{NGN:1380}}),new Response('x'.repeat(64001))])await assert.rejects(()=>fetchExchangeRate((async()=>reply) as typeof fetch),/unavailable or out of date/);
});
