import test from 'node:test';
import assert from 'node:assert/strict';
import {initialQuoteCharges} from '../lib/quote-pricing.ts';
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
