import test from 'node:test';
import assert from 'node:assert/strict';
import { productTarget,parseProductPage,retrieveProduct,retrieveProductWithProvider,listingMeasurements } from '../lib/product-import.ts';
const providerPage=(json:Record<string,unknown>,evidence:Record<string,string>)=>Response.json({success:true,data:{json:{...json,measurement_evidence:evidence},markdown:Object.values(evidence).join('\n')}});
const target=productTarget('https://www.amazon.com/a-product/dp/B09XS7JWHH?tracking=discard');
test('product imports fetch only canonical fixed hosts and IDs',()=>{
 assert.equal(target.url,'https://www.amazon.com/dp/B09XS7JWHH');assert.equal(productTarget('https://www.ebay.com/itm/product-name/123456789012?foo=bar').url,'https://www.ebay.com/itm/123456789012');
 for(const url of ['https://amazon.com.evil.example/dp/B09XS7JWHH','http://amazon.com/dp/B09XS7JWHH','https://user:password@amazon.com/dp/B09XS7JWHH','https://amazon.com:8443/dp/B09XS7JWHH','https://amazon.com/redirect?url=http://localhost','https://127.0.0.1/item','https://www.ebay.com/itm/not-an-id'])assert.throws(()=>productTarget(url));
});
test('structured product extraction preserves unknowns and sanitizes untrusted image URLs',()=>{
 const html=`<script type="application/ld+json">{"@graph":[{"@type":["Thing","Product"],"name":"Headphones &amp; case","image":{"url":"https://m.media-amazon.com/images/I/test.jpg"},"offers":{"price":"198.25","priceCurrency":"USD","availability":"https://schema.org/InStock"}}]}</script>`;
 const product=parseProductPage(html,target,'2026-10-16T12:00:00Z')!;assert.equal(product.title,'Headphones & case');assert.equal(product.unit_price_minor,19825);assert.equal(product.currency,'USD');assert.equal(product.image,'https://m.media-amazon.com/images/I/test.jpg');
 const partial=parseProductPage(`<meta content='An item &amp; another' property='og:title'><meta property='og:image' content='javascript:alert(1)'>`,target,'now')!;assert.equal(partial.title,'An item & another');assert.equal(partial.image,null);assert.equal(partial.unit_price_minor,null);assert.equal(partial.currency,null);
 for(const html of ['<title>Robot Check</title>','<title>Amazon.com</title>','<script type="application/ld+json">broken</script>'])assert.equal(parseProductPage(html,target,'now'),null);
});
test('metadata fallback never invents currency or accepts ambiguous price ranges',()=>{
 const product=parseProductPage(`<title>A real listing</title><meta property="product:price:amount" content="12.50">`,target,'now')!;assert.equal(product.title,'A real listing');assert.equal(product.unit_price_minor,null);
 assert.equal(parseProductPage(`<meta property="og:title" content="A real listing"><meta property="product:price:amount" content="12–15"><meta property="product:price:currency" content="USD">`,target,'now')!.unit_price_minor,null);
});
test('blocked, redirecting, oversized and failed pages return explicit manual fallback',async()=>{
 for(const response of [new Response('blocked',{status:403}),new Response('',{status:302,headers:{Location:'http://127.0.0.1'}}),new Response('large',{headers:{'Content-Type':'text/html','Content-Length':'2000001'}}),new Response('not html',{headers:{'Content-Type':'application/json'}}),new Response('x'.repeat(2000001),{headers:{'Content-Type':'text/html'}})]){
  let calls=0;const result=await retrieveProduct(target.url,(async(url,options)=>{calls++;assert.equal(url,target.url);assert.equal(options?.redirect,'manual');return response}) as typeof fetch);assert.equal(calls,1);assert.equal(result.source,'manual');assert.equal(result.title,'');assert.equal(result.unit_price_minor,null);
 }
 const network=await retrieveProduct(target.url,(async()=>{throw new Error('private provider failure')}) as typeof fetch);assert.equal(network.source,'manual');assert.doesNotMatch(JSON.stringify(network),/private provider/);
 const good=await retrieveProduct(target.url,(async()=>new Response('<meta property="og:title" content="Real listing">',{headers:{'Content-Type':'text/html'}})) as typeof fetch);assert.equal(good.source,'page');assert.ok(good.retrieved_at);
});

test('optional extraction service validates output and keeps credentials server-side',async()=>{
 let calls=0;
 const request=(async(url,options)=>{calls++;if(calls===1)return new Response('blocked',{status:403});assert.equal(url,'https://api.firecrawl.dev/v2/scrape');assert.equal((options?.headers as Record<string,string>).Authorization,'Bearer test-private-key');assert.equal(JSON.parse(String(options?.body)).url,target.url);return providerPage({name:'Fetched headphones',price:'198.00',currency:'USD',image:'http://localhost/private',availability:null,measurements:{weight_kg:0.8,length_cm:20,width_cm:15,height_cm:10,basis:'package'}},{weight_kg:'Package weight: 800 g',length_cm:'Package dimensions: 20 x 15 x 10 cm',width_cm:'Package dimensions: 20 x 15 x 10 cm',height_cm:'Package dimensions: 20 x 15 x 10 cm'})}) as typeof fetch;
 const product=await retrieveProductWithProvider(target.url,'test-private-key',request);assert.equal(calls,2);assert.equal(product.source,'provider');assert.equal(product.unit_price_minor,19800);assert.equal(product.image,null);assert.equal(product.measurements?.weight_kg,0.8);assert.equal(product.measurements?.basis,'package');assert.doesNotMatch(JSON.stringify(product),/test-private-key/);
 const failure=await retrieveProductWithProvider(target.url,'test-private-key',(async()=>new Response('blocked',{status:403})) as typeof fetch);assert.equal(failure.source,'manual');
});

test('listing measurements convert explicit units without guessing packaging',()=>{
 assert.deepEqual(listingMeasurements({weight:{value:2,unitCode:'LBR'},width:{value:10,unitCode:'INH'}}),{weight_kg:0.907,length_cm:null,width_cm:25.4,height_cm:null,basis:'product'});
 assert.equal(listingMeasurements({weight:{value:3}}),undefined);
 assert.equal(listingMeasurements({weight:{value:16,unitText:'ounces'}})?.weight_kg,0.454);
 assert.equal(listingMeasurements({width:{value:10,unitText:'inch'}})?.width_cm,25.4);
 assert.deepEqual(listingMeasurements({additionalProperty:[{name:'Package weight',value:800,unitText:'g'},{name:'Package length',value:20,unitCode:'CMT'}]}),{weight_kg:0.8,length_cm:20,width_cm:null,height_cm:null,basis:'package'});
});

test('package enrichment keeps known page fields and never mixes incomplete price/currency pairs',async()=>{
 const html='<script type="application/ld+json">'+JSON.stringify({'@type':'Product',name:'Page headphones',image:'https://m.media-amazon.com/images/I/page.jpg',weight:{value:0.8,unitCode:'KGM'},offers:{price:'99.00',priceCurrency:'USD',availability:'https://schema.org/InStock'}})+'</script>';
 for(const partial of [{price:null,currency:null,image:null},{price:'20.00',currency:null,image:'http://localhost/private'},{price:null,currency:'EUR',image:'javascript:bad'}]){
  let calls=0;
  const request=(async()=>++calls===1?new Response(html,{headers:{'Content-Type':'text/html'}}):providerPage({name:'Page headphones',...partial,availability:null,measurements:{weight_kg:1,length_cm:20,width_cm:10,height_cm:5,basis:'package'}},{weight_kg:'Package weight: 1 kg',length_cm:'Package dimensions: 20 x 10 x 5 cm',width_cm:'Package dimensions: 20 x 10 x 5 cm',height_cm:'Package dimensions: 20 x 10 x 5 cm'})) as typeof fetch;
  const item=await retrieveProductWithProvider(target.url,'fixture-key',request);
  assert.equal(item.unit_price_minor,9900);assert.equal(item.currency,'USD');assert.equal(item.image,'https://m.media-amazon.com/images/I/page.jpg');assert.equal(item.availability,'https://schema.org/InStock');assert.equal(item.measurements?.weight_kg,1);assert.equal(item.measurements?.basis,'package');
 }
});

test('provider price updates stay paired and packaging never borrows product measurements',async()=>{
 const html='<script type="application/ld+json">'+JSON.stringify({'@type':'Product',name:'Page item',weight:{value:2,unitCode:'KGM'},width:{value:20,unitCode:'CMT'},offers:{price:'99.00',priceCurrency:'USD'}})+'</script>';
 for(const measurements of [{weight_kg:null,length_cm:30,width_cm:null,height_cm:null,basis:'package'},{weight_kg:null,length_cm:null,width_cm:null,height_cm:null,basis:'unknown'}]){
  let calls=0;
  const request=(async()=>++calls===1?new Response(html,{headers:{'Content-Type':'text/html'}}):providerPage({name:'Page item',price:'102.50',currency:'EUR',measurements},{length_cm:'Package length: 30 cm'})) as typeof fetch;
  const item=await retrieveProductWithProvider(target.url,'fixture-key',request);
  assert.equal(item.unit_price_minor,10250);assert.equal(item.currency,'EUR');
  if(measurements.basis==='package'){assert.equal(item.measurements?.weight_kg,null);assert.equal(item.measurements?.width_cm,null);assert.equal(item.measurements?.length_cm,30)}
  else {assert.equal(item.measurements?.basis,'product');assert.equal(item.measurements?.weight_kg,2)}
 }
});
test('exhausted or unavailable shared extraction quota never calls paid provider',async()=>{
 for(const gate of [async()=>false,async()=>{throw new Error('quota unavailable')}]){
  let calls=0;const product=await retrieveProductWithProvider(target.url,'test-only-key',(async()=>{calls++;return new Response('blocked',{status:403})}) as typeof fetch,gate);
  assert.equal(calls,1);assert.equal(product.source,'manual');
 }
});

const structured=(data:unknown)=>`<script type="application/ld+json">${JSON.stringify(data)}</script>`;
test('eBay option links retain only one validated selected option identifier',()=>{
 const link=productTarget('https://www.ebay.com/itm/item-name/123456789012?var=987654321098&utm_source=discard#fragment');
 assert.equal(link.url,'https://www.ebay.com/itm/123456789012?var=987654321098');
 for(const suffix of ['var=bad','var=12&var=13','var=','var=123456789012345678901'])assert.throws(()=>productTarget(`https://www.ebay.com/itm/123456789012?${suffix}`));
});
test('requested product wins over earlier recommendations and generic parent variants',()=>{
 const result=parseProductPage(structured({'@graph':[
  {'@type':'Product',url:'https://www.amazon.com/dp/B000000001',name:'Recommendation',offers:{price:'1.00',priceCurrency:'USD'}},
  {'@type':'ProductGroup',hasVariant:[{'@type':'Product',url:target.url,name:'Requested item',size:'Large',color:'Black',weight:{value:500,unitCode:'GRM'},offers:{price:'19.00',priceCurrency:'USD'}}]},
 ]}),target,'now')!;
 assert.equal(result.title,'Requested item');assert.equal(result.unit_price_minor,1900);assert.equal(result.variation,'Size: Large · Colour: Black');assert.equal(result.measurements?.weight_kg,0.5);
 const rejected=parseProductPage(structured({'@type':'Product',url:'https://www.amazon.com/dp/B000000001',name:'Recommendation',offers:{price:'1.00',priceCurrency:'USD'}}),target,'now');
 assert.equal(rejected,null,'A different product is not a valid fallback');
});
test('variant-ambiguous and multiple offers never become a selected price or shipping package',()=>{
 const option=productTarget('https://www.ebay.com/itm/123456789012?var=987654321098');
 const product={'@type':'Product',url:'https://www.ebay.com/itm/123456789012',name:'Shirt',size:'Small',weight:{value:1,unitCode:'KGM'},offers:{price:'5.00',priceCurrency:'USD'}};
 const unconfirmed=parseProductPage(structured(product),option,'now')!;
 assert.equal(unconfirmed.unit_price_minor,null);assert.equal(unconfirmed.measurements,undefined);assert.equal(unconfirmed.variation,'');
 const confirmed=parseProductPage(structured({...product,url:option.url,size:'Large',offers:[{url:'https://www.ebay.com/itm/123456789012?var=1',price:'5.00',priceCurrency:'USD'},{url:option.url,price:'12.00',priceCurrency:'USD'}]}),option,'now')!;
 assert.equal(confirmed.unit_price_minor,1200);assert.equal(confirmed.variation,'Size: Large');
 const ambiguous=parseProductPage(structured({...product,offers:[{price:'5.00',priceCurrency:'USD'},{price:'12.00',priceCurrency:'USD'}]})+'<meta property="product:price:amount" content="5.00"><meta property="product:price:currency" content="USD">',productTarget(product.url),'now')!;
 assert.equal(ambiguous.unit_price_minor,null);
 const wrongOffer=parseProductPage(structured({...product,offers:{url:'https://www.ebay.com/itm/123456789013',price:'5.00',priceCurrency:'USD'}}),productTarget(product.url),'now')!;
 assert.equal(wrongOffer.unit_price_minor,null);
 assert.doesNotThrow(()=>parseProductPage(structured({...product,offers:[null,'invalid']}),option,'now'));
});
test('incomplete package triggers enrichment but measurements from separate reads never fill each other',async()=>{
 let calls=0;
 const html=structured({'@type':'Product',name:'Box',additionalProperty:[{name:'Package weight',value:2,unitCode:'KGM'}],offers:{price:'9.00',priceCurrency:'USD'}});
 const item=await retrieveProductWithProvider(target.url,'fake-key',async()=>++calls===1?new Response(html,{headers:{'Content-Type':'text/html'}}):providerPage({name:'Box',price:null,currency:null,measurements:{weight_kg:null,length_cm:10,width_cm:20,height_cm:30,basis:'package'}},{length_cm:'Package dimensions: 10 x 20 x 30 cm',width_cm:'Package dimensions: 10 x 20 x 30 cm',height_cm:'Package dimensions: 10 x 20 x 30 cm'}));
 assert.equal(calls,2);assert.equal(item.measurements?.weight_kg,null);assert.equal(item.measurements?.length_cm,10);assert.equal(item.unit_price_minor,900);
});
test('provider page errors, redirected products and unconfirmed option reads preserve safe fallback',async()=>{
 const option='https://www.ebay.com/itm/123456789012?var=987654321098';
 for(const data of [
  {metadata:{statusCode:403},json:{name:'Blocked content',price:'1.00',currency:'USD'}},
  {metadata:{statusCode:200,sourceURL:'https://www.ebay.com/itm/123456789013'},json:{name:'Different item',price:'1.00',currency:'USD'}},
  {json:{name:'Default option',listing_url:'https://www.ebay.com/itm/123456789012',price:'1.00',currency:'USD'}},
  {json:{name:'Unconfirmed option',price:'1.00',currency:'USD'}},
 ]){
  let calls=0;const item=await retrieveProductWithProvider(option,'fake-key',async()=>++calls===1?new Response('blocked',{status:403}):Response.json({success:true,data}));
  assert.equal(item.source,'manual');assert.equal(item.url,option);assert.equal(item.unit_price_minor,null);
 }
 let calls=0;const confirmed=await retrieveProductWithProvider(option,'fake-key',async(_url,init)=>{
  if(++calls===1)return new Response('blocked',{status:403});assert.equal(JSON.parse(String(init?.body)).url,option);
  return Response.json({success:true,data:{metadata:{statusCode:200,sourceURL:option},json:{listing_url:option,name:'Selected shirt',variation:'Size: Large',price:'12.00',currency:'USD'}}});
 });
 assert.equal(confirmed.unit_price_minor,1200);assert.equal(confirmed.variation,'Size: Large');
});
test('aggregate offers and conflicting ASIN identity cannot leak a misleading price',()=>{
 const metadata='<meta property="og:title" content="Main listing"><meta property="product:price:amount" content="5.00"><meta property="product:price:currency" content="USD">';
 for(const product of [
  {'@type':'Product',name:'Multiple seller prices',offers:{'@type':'AggregateOffer',lowPrice:'5.00',highPrice:'50.00',priceCurrency:'USD'}},
  {'@type':'Product',name:'Different ASIN',productID:'ASIN: B000000001',offers:{price:'5.00',priceCurrency:'USD'}},
 ])assert.equal(parseProductPage(structured(product)+metadata,target,'now')!.unit_price_minor,null);
});
