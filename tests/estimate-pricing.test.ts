import test from 'node:test';
import assert from 'node:assert/strict';
import {createPriceReceipt,verifyPriceReceipt,priceLifetimeMs} from '../lib/price-receipt.ts';
import {validatePricingRules,calculateEstimate} from '../lib/estimate-pricing.ts';
const at='2026-10-18T12:00:00Z',now=Date.parse(at);
const item={url:'https://www.amazon.com/dp/B0BUYAM001',variation:'Black',product:'Synthetic fan',quantity:2,unit_price_minor:1000,currency:'USD',source:'page'};
const input={enabled:true,fx:1600,fx_valid_until:'2026-10-19T00:00:00Z',us_delivery_usd:2,customs_usd:3,local_delivery_usd:4,service_mode:'percentage',service_value:5,estimate_minutes:10};
const rules=validatePricingRules(input,1,at),shipping={version:1,rate_usd:10,method:'higher' as const,divisor:5000,increment_kg:0.5,updated_at:at},packages=[{weight_kg:1.2,length_cm:30,width_cm:20,height_cm:10,quantity:2}];
test('owner pricing requires explicit charges and valid expiry; zero is an explicit valid allowance',()=>{
 for(const patch of [{fx:null},{us_delivery_usd:undefined},{service_mode:''},{service_value:101},{estimate_minutes:16},{fx_valid_until:at},{fx:1.001},{enabled:'true'}])assert.throws(()=>validatePricingRules({...input,...patch},1,at));
 assert.equal(validatePricingRules({...input,customs_usd:0},1,at).customs_usd,0);
});
test('estimates use all six charges, current kg rules, service basis and exact kobo allocation',()=>{
 const estimate=calculateEstimate([item],packages,shipping,rules,at,'2026-10-18T12:15:00Z','2027-01-01');
 assert.equal(estimate.total_minor,9600000);assert.equal(estimate.billable_kg,3);assert.equal(estimate.breakdown_minor.service,160000);assert.equal(Object.values(estimate.breakdown_minor).reduce((a,b)=>a+b,0),estimate.total_minor);
 assert.equal(estimate.expires_at,'2026-10-18T12:10:00.000Z');
 assert.equal(calculateEstimate([item],packages,{...shipping,rate_usd:12},rules,at,'2026-10-18T12:01:00Z','2027-01-01').expires_at,'2026-10-18T12:01:00.000Z');
 assert.throws(()=>calculateEstimate([item],packages,shipping,{...rules,enabled:false},at,'2026-10-18T12:15:00Z','2027-01-01'));
 assert.throws(()=>calculateEstimate([{...item,currency:'EUR'}],packages,shipping,rules,at,'2026-10-18T12:15:00Z','2027-01-01'));
});
test('signed price reads are customer-bound, option-bound, expiring and tamper resistant',()=>{
 const receipt=createPriceReceipt(item,'customer-a','synthetic-secret',now)!;
 assert.equal(verifyPriceReceipt(receipt,item,'customer-a','synthetic-secret',now)?.amount,1000);
 for(const [token,line,actor,key,time] of [[receipt,{...item,variation:'White'},'customer-a','synthetic-secret',now],[receipt,{...item,unit_price_minor:1},'customer-a','synthetic-secret',now],[receipt,item,'customer-b','synthetic-secret',now],[receipt,item,'customer-a','different-secret',now],[receipt+'x',item,'customer-a','synthetic-secret',now],[receipt,item,'customer-a','synthetic-secret',now+priceLifetimeMs]] as const)assert.equal(verifyPriceReceipt(token,line,actor,key,time),null);
 assert.equal(createPriceReceipt({...item,source:'manual'},'customer-a','synthetic-secret',now),undefined);
 assert.equal(createPriceReceipt({...item,currency:'EUR'},'customer-a','synthetic-secret',now),undefined);
});
