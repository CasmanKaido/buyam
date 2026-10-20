import test from 'node:test';
import assert from 'node:assert/strict';
import {listingStructuredData,listingAvailability} from '../extension/src/extract.mjs';
import {listingReviewChange} from '../extension/src/core.mjs';
const url='https://www.amazon.com/dp/B09XS7JWHH';
const offer={price:'129.00',priceCurrency:'USD'};
const product={name:'Headphones',url,offers:offer};
test('extension structured selection finds the requested listing after recommendations',()=>{
 const result=listingStructuredData([{name:'Recommendation',url:'https://www.amazon.com/dp/B000000001',offers:{...offer,price:'1.00'}},product],url,'Headphones');
 assert.equal(result.price,12900);assert.equal(result.product,product);
 assert.equal(listingStructuredData([{...product,url:'https://www.amazon.com/dp/B000000001'}],url,'Headphones').price,null,'A matching title cannot override conflicting identity');
 assert.equal(listingStructuredData([{...product,asin:'B000000001'}],url,'Headphones').price,null,'Conflicting ASIN cannot silently match');
 assert.equal(listingStructuredData([{name:'Headphones',offers:offer}],url,' Headphones ').price,12900,'Identity-free exact title remains a fallback');
 assert.equal(listingStructuredData([product,{...product}],url,'Headphones').price,null,'Duplicate matching products are ambiguous');
});
test('extension structured offers never borrow a default or conflicting option price',()=>{
 const base='https://www.ebay.com/itm/123456789123',selected=base+'?var=345678901234';
 const defaultOffer={...offer,url:base+'?var=999999999999'};
 const chosenOffer={...offer,url:selected,price:'89.99'};
 const p={name:'Sneakers',url:base,offers:[defaultOffer,chosenOffer]};
 assert.equal(listingStructuredData([p],selected,'Sneakers').price,8999);
 for(const candidate of [{...p,offers:offer},{...p,offers:defaultOffer},{...p,offers:[chosenOffer,{...chosenOffer}]},{...p,url:base+'?var=999999999999',offers:chosenOffer}])assert.equal(listingStructuredData([candidate],selected,'Sneakers').price,null);
 assert.equal(listingStructuredData([{...p,url:selected,offers:offer}],selected).price,12900);
 assert.equal(listingStructuredData([{...product,offers:{...offer,url:'https://www.amazon.com/dp/B000000001'}}],url).price,null);
});
test('extension structured prices reject aggregate, ambiguous and malformed values',()=>{
 for(const invalid of [{...offer,'@type':'AggregateOffer'},{...offer,lowPrice:'1'},{...offer,highPrice:'999'},{...offer,price:'129.001'},{...offer,price:'$129.00'},{...offer,price:-1},{...offer,priceCurrency:'usd'},{...offer,price:'999999999999999'},{...offer,url:'https://evil.test/product'}])assert.equal(listingStructuredData([{...product,offers:invalid}],url).price,null);
 assert.equal(listingStructuredData([{...product,offers:[offer,{...offer,price:'100'}]}],url).price,null);
 assert.equal(listingStructuredData([{...product,offers:{...offer,price:'129.5'}}],url).price,12950);
});
test('extension Add requires renewed review for every changed price/currency/identity snapshot',()=>{
 const before={url,variation:'Black',unit_price_minor:12900,currency:'USD'};
 assert.equal(listingReviewChange(before,{...before}),null);
 for(const update of [{unit_price_minor:15900},{unit_price_minor:null,currency:null},{currency:'GBP'}])assert.equal(listingReviewChange(before,{...before,...update}),'price');
 assert.equal(listingReviewChange(before,{...before,variation:'Blue'}),'options');
 assert.equal(listingReviewChange(before,{...before,url:'https://www.amazon.com/dp/B000000001'}),'product');
 assert.equal(listingReviewChange({...before,unit_price_minor:null,currency:null},before),'price');
});
test('extension availability accepts explicit listing states without guessing from sales copy',()=>{
 for(const value of ['In Stock.','Only 19 left in stock - order soon.'])assert.equal(listingAvailability(value),'In stock');
 assert.equal(listingAvailability('Currently unavailable.'),'Out of stock');
 assert.equal(listingAvailability('Sold out'),'Sold out');
 assert.equal(listingAvailability('Pre-order now'),'Pre-order');
 for(const value of ['Not in stock','In stock soon','In stock? Contact seller','May be in stock soon','19 sold','Buy It Now','In stock'.repeat(100),null])assert.equal(listingAvailability(value),'');
 assert.equal(listingAvailability('https://schema.org/InStock',true),'In stock');
 assert.equal(listingAvailability('http://schema.org/OutOfStock',true),'Out of stock');
 for(const value of ['https://evil.test/InStock','InStock','https://schema.org/InStock?x=1'])assert.equal(listingAvailability(value,true),'');
});
test('extension offer context cannot come from ambiguous or different selected offers',()=>{
 const contextual={...offer,itemCondition:'https://schema.org/UsedCondition',availability:'https://schema.org/InStock'};
 assert.equal(listingStructuredData([{...product,offers:contextual}],url).offer,contextual);
 assert.equal(listingStructuredData([{...product,offers:{...contextual,price:'unknown'}}],url).offer.availability,contextual.availability,'Missing price does not invent price or discard an identified offer');
 for(const offers of [[contextual,{...contextual,availability:'https://schema.org/OutOfStock'}],{...contextual,url:'https://www.amazon.com/dp/B000000001'},{...contextual,'@type':'AggregateOffer'}])assert.equal(listingStructuredData([{...product,offers}],url).offer,undefined);
 const ebay='https://www.ebay.com/itm/123456789123';
 assert.equal(listingStructuredData([{name:'Shoes',url:ebay,offers:contextual}],ebay+'?var=1').offer,undefined);
});
