import test from 'node:test';
import assert from 'node:assert/strict';
import { cartSubtotal,cartSummary,restoreCart,validateCart } from '../lib/shopping-cart.ts';
const item={id:'item',url:'https://www.amazon.com/dp/B09XS7JWHH',product:'Headphones',quantity:2,variation:'Black',unit_price_minor:19800,currency:'USD'};
test('cart totals remain listing previews; missing and mixed currencies require quotation',()=>{
 assert.equal(cartSubtotal([item]),39600);assert.equal(cartSubtotal([{...item,unit_price_minor:null}]),null);assert.equal(cartSubtotal([item,{...item,currency:'GBP'}]),null);assert.equal(cartSubtotal([]),null);
 assert.deepEqual(cartSummary([item]),{url:item.url,product:item.product,quantity:2,variation:'Black'});assert.equal(cartSummary([item,{...item,id:'second'}]).quantity,4);
});
test('cart validation enforces line/unit limits and strips private or unknown draft fields',()=>{
 const restored=restoreCart(JSON.stringify([{...item,address:'PRIVATE',token:'PRIVATE',email:'PRIVATE'}]));assert.equal(restored.length,1);assert.doesNotMatch(JSON.stringify(restored),/PRIVATE/);
 for(const value of [[],Array(11).fill(item),[{...item,quantity:101}],[{...item,quantity:1.5}],[{...item,url:'https://localhost'}],[{...item,product:''}],[{...item,quantity:51},{...item,quantity:50}]])assert.throws(()=>validateCart(value));
 assert.equal(validateCart([{...item,unit_price_minor:-1}])[0].unit_price_minor,null);assert.deepEqual(restoreCart('{bad'),[]);
});

test('cart retains only trusted store image thumbnails',()=>{
 const image='https://m.media-amazon.com/images/I/example.jpg';assert.equal(validateCart([{...item,image}])[0].image,image);
 for(const image of ['http://localhost/internal','https://m.media-amazon.com.evil.example/a','data:image/svg+xml,test','https://user:pass@m.media-amazon.com/a'])assert.equal(validateCart([{...item,image}])[0].image,undefined);
});
