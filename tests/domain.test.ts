import test from 'node:test';
import assert from 'node:assert/strict';
import {totalNaira,quoteMoney,validateRequest} from '../lib/domain.ts';
test('quote total is stored in integer kobo',()=>assert.equal(totalNaira({product:85,usDelivery:8,international:12,customs:5,localDelivery:3,service:8.5},1600),19440000));
test('negative and nonfinite amounts rejected',()=>{for(const product of [-1,NaN,Infinity])assert.throws(()=>totalNaira({product,usDelivery:0,international:0,customs:0,localDelivery:0,service:0},1600))});
test('store allowlist rejects local addresses and lookalike domains',()=>{for(const url of ['https://127.0.0.1','https://amazon.com.evil.com','http://amazon.com','https://user:pw@amazon.com'])assert.throws(()=>validateRequest({url,email:'a@b.com',product:'Shoe',quantity:1,address:'Lagos Nigeria'}))});
test('valid store and variation survive validation',()=>assert.equal(validateRequest({url:'https://www.ebay.com/itm/123',email:'a@b.com',product:'Shoe',quantity:2,address:'Lagos Nigeria',variation:'Black UK 10'}).quantity,2));
test('unknown charge cannot replace required charge',()=>assert.throws(()=>totalNaira({product:1,usDelivery:0,international:0,customs:0,localDelivery:0,other:0} as any,1600)));

test('fractional FX allocates displayed kobo to the exact saved quote total',()=>{
 const b={product:0.01,usDelivery:0.01,international:0,customs:0,localDelivery:0,service:0};
 const total=totalNaira(b,1600.55);assert.equal(total,3201);
 const result=quoteMoney(b,1600.55,total);assert.equal(result.rows.product,1601);assert.equal(result.rows.usDelivery,1600);assert.equal(Object.values(result.rows).reduce((a,b)=>a+b,0),total);
 assert.deepEqual(result,quoteMoney(b,1600.55,total));
 // Old saved totals and pre-validation fractional-USD history are never repriced.
 const legacy=quoteMoney({...b,product:0.005,usDelivery:0.005},1,1);assert.equal(legacy.total,1);assert.equal(legacy.rows.product+legacy.rows.usDelivery,1);
});
test('decimal conversion is exact at half-kobo boundaries and validates new USD minor units',()=>{
 const b={product:0.29,usDelivery:0,international:0,customs:0,localDelivery:0,service:0};
 assert.equal(totalNaira(b,50),1450);assert.equal(totalNaira({...b,product:0.01},1.5),2);
 assert.equal(totalNaira({...b,product:1e-2},1e5),100000);
 for(const product of [0.001,0.005,0.009,1e-10,Number.MAX_SAFE_INTEGER])assert.throws(()=>totalNaira({...b,product},1600));
 assert.throws(()=>totalNaira(b,Infinity));assert.throws(()=>totalNaira({...b,product:100},1e308));
});
test('converted charge rows reconcile over multiple fee and FX combinations',()=>{
 for(const fx of [1.005,1375.37,1600.55,0.01])for(const cents of [1,7,29,123,31998]){
  const b={product:cents/100,usDelivery:0.01,international:1.23,customs:0.07,localDelivery:2.55,service:0.1};
  const total=totalNaira(b,fx),result=quoteMoney(b,fx,total);
  assert.equal(Object.values(result.rows).reduce((a,b)=>a+b,0),total);assert.ok(Object.values(result.rows).every(n=>Number.isSafeInteger(n)&&n>=0));
 }
});
