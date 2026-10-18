import test from 'node:test';
import assert from 'node:assert/strict';
import {initialQuoteCharges,suggestQuotePricing} from '../lib/quote-pricing.ts';
const item={id:'a',url:'https://www.amazon.com/dp/B09XS7JWHH',product:'Laptop',quantity:1,variation:'',unit_price_minor:31998,currency:'USD'};
test('new quote starts from the full USD listing subtotal and has no invented fees',()=>{
 assert.deepEqual(initialQuoteCharges({items:[item]}),{product:319.98});
 assert.deepEqual(initialQuoteCharges({items:[{...item,quantity:2},{...item,id:'b',unit_price_minor:1500}]}),{product:654.96});
 for(const items of [undefined,[],[{...item,unit_price_minor:null}],[item,{...item,id:'b',currency:'GBP'}]])assert.deepEqual(initialQuoteCharges({items}),{});
});
test('revisions preserve every issued charge including explicit zero',()=>{
 const breakdown={product:0,usDelivery:5,international:10,customs:0,localDelivery:5,service:1};
 const result=initialQuoteCharges({items:[item],breakdown});assert.deepEqual(result,breakdown);assert.notEqual(result,breakdown);
});

const at='2026-10-18T12:00:00.000Z';
const rules={version:3,enabled:true,fx:1385,fx_valid_until:'2026-10-18T13:00:00.000Z',us_delivery_usd:2,customs_usd:3,local_delivery_usd:4,service_mode:'percentage' as const,service_value:5,estimate_minutes:10,updated_at:at};
test('staff pricing uses the verified whole-cart subtotal and exact half-up service cents',()=>{
 const result=suggestQuotePricing(10.1,rules,at);
 assert.deepEqual(result.charges,{usDelivery:2,customs:3,localDelivery:4,service:0.51});
 assert.equal(result.product,10.1);assert.equal(result.fx,1385);assert.equal(result.version,3);assert.equal(result.expires_at,rules.fx_valid_until);
 assert.ok(!('international' in result.charges));assert.ok(!('product' in result.charges));
 assert.equal(suggestQuotePricing(999,{...rules,service_mode:'fixed',service_value:0},at).charges.service,0);
 assert.equal(rules.service_value,5);
});
test('staff pricing refuses missing, invalid, paused and expired inputs',()=>{
 for(const value of [null,undefined,'10',0,-1,NaN,Infinity,1.001,1000001])assert.throws(()=>suggestQuotePricing(value,rules,at),/verified product total/);
 assert.throws(()=>suggestQuotePricing(10,{...rules,enabled:false},at),/paused/);
 assert.throws(()=>suggestQuotePricing(10,rules,rules.fx_valid_until),/expired/);
 assert.throws(()=>suggestQuotePricing(10,{...rules,customs_usd:-1},at),/customs allowance/);
});
test('automatic staff pricing retains its server reference and owner addition',()=>{
 const reference={provider:'ExchangeRate-API' as const,rate:1380,base:'USD' as const,quote:'NGN' as const,updated_at:at,valid_until:rules.fx_valid_until};
 const result=suggestQuotePricing(100,{...rules,fx_mode:'automatic',fx_markup:5,fx_reference:reference},at);
 assert.deepEqual(result.reference,reference);assert.equal(result.markup,5);assert.equal(result.fx,1385);
 assert.throws(()=>suggestQuotePricing(100,{...rules,fx_mode:'automatic',fx_markup:5,fx_reference:reference,fx:1},at));
});
