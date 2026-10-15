import test from 'node:test';
import assert from 'node:assert/strict';
import {totalNaira,validateRequest} from '../lib/domain.ts';
test('quote total is stored in integer kobo',()=>assert.equal(totalNaira({product:85,usDelivery:8,international:12,customs:5,localDelivery:3,service:8.5},1600),19440000));
test('negative and nonfinite amounts rejected',()=>{for(const product of [-1,NaN,Infinity])assert.throws(()=>totalNaira({product,usDelivery:0,international:0,customs:0,localDelivery:0,service:0},1600))});
test('store allowlist rejects local addresses and lookalike domains',()=>{for(const url of ['https://127.0.0.1','https://amazon.com.evil.com','http://amazon.com','https://user:pw@amazon.com'])assert.throws(()=>validateRequest({url,email:'a@b.com',product:'Shoe',quantity:1,address:'Lagos Nigeria'}))});
test('valid store and variation survive validation',()=>assert.equal(validateRequest({url:'https://www.ebay.com/itm/123',email:'a@b.com',product:'Shoe',quantity:2,address:'Lagos Nigeria',variation:'Black UK 10'}).quantity,2));
test('unknown charge cannot replace required charge',()=>assert.throws(()=>totalNaira({product:1,usDelivery:0,international:0,customs:0,localDelivery:0,other:0} as any,1600)));
