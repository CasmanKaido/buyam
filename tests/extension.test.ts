import test from 'node:test';
import assert from 'node:assert/strict';
import {addToCart,cleanCart,appOrigin,handoffURL,listingURL} from '../extension/src/core.mjs';
import {extensionCart,mergeExtensionCart} from '../lib/extension-cart.ts';
const item={id:'first',url:'https://www.amazon.com/dp/B09XS7JWHH?tag=tracking',product:'Headphones',quantity:1,variation:'Black',unit_price_minor:19800,currency:'USD'};
test('extension handles supported listings and strips tracking without losing eBay variation IDs',()=>{
 assert.equal(listingURL(item.url),'https://www.amazon.com/dp/B09XS7JWHH');
 assert.equal(listingURL('https://www.ebay.com/itm/product/123456789123?var=345678901234&campid=track'),'https://www.ebay.com/itm/123456789123?var=345678901234');
 for(const url of ['https://amazon.com.evil.test/dp/B09XS7JWHH','https://user:pass@www.amazon.com/dp/B09XS7JWHH','https://www.amazon.com:444/dp/B09XS7JWHH','http://www.amazon.com/dp/B09XS7JWHH','https://www.amazon.com/cart','https://www.ebay.com/itm/123456789123?var=bad','https://www.ebay.com/itm/123456789123?var=123&var=456'])assert.throws(()=>listingURL(url));
});
test('extension cart merges the exact variant only, enforces total limits and strips private fields',()=>{
 const first=addToCart([],{...item,token:'PRIVATE',address:'PRIVATE'},'id1');
 const second=addToCart(first,item,'id2');assert.equal(second.length,1);assert.equal(second[0].quantity,2);assert.doesNotMatch(JSON.stringify(second),/PRIVATE/);
 assert.equal(addToCart(second,{...item,variation:'Blue'},'id3').length,2);
 assert.throws(()=>addToCart([{...first[0],quantity:100}],item,'id2'));
 assert.throws(()=>cleanCart(Array(11).fill(item)));assert.throws(()=>cleanCart([{...item,quantity:1.5}]));
 assert.equal(cleanCart([{...item,image:'https://evil.test/a.jpg',unit_price_minor:-1}])[0].unit_price_minor,null);
});
test('extension handoff uses fragment only and application revalidates before merging',()=>{
 const url=new URL(handoffURL('http://127.0.0.1:3100',[item]));assert.equal(url.pathname,'/extension');assert.equal(url.search,'');
 const raw=decodeURIComponent(url.hash.slice(1));const received=extensionCart(raw);assert.equal(received[0].product,'Headphones');
 assert.equal(mergeExtensionCart(received,received)[0].quantity,2);
 assert.throws(()=>extensionCart(JSON.stringify({version:2,items:[item]})));
 assert.throws(()=>extensionCart(JSON.stringify({version:1,items:[{...item,url:'https://www.amazon.com/cart'}]})));
 assert.throws(()=>extensionCart('a'.repeat(60001)));assert.throws(()=>extensionCart('{'));
 for(const url of ['javascript:alert(1)','http://evil.test','https://user:pass@buyam.test','https://buyam.test/path','https://buyam.test/?token=x'])assert.throws(()=>appOrigin(url));
 assert.equal(appOrigin('https://buyam.test'),'https://buyam.test');
 assert.throws(()=>handoffURL('https://buyam.test',[]));
});
