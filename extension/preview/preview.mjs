import {mountBuyAm} from './ui.mjs';
import {pageProduct} from './extract.mjs';
import {cleanCart,addToCart,handoffURL} from './core.mjs';
const styles=await(await fetch('/ui.css')).text();
const href='https://www.amazon.com/dp/B09XS7JWHH';
const key='buyam-extension-preview-cart';
let items=[];try{items=cleanCart(JSON.parse(localStorage.getItem(key)||'[]'));}catch{}
async function send(message){
 try{
 if(message.type==='add')items=addToCart(items,message.item,crypto.randomUUID());
 if(message.type==='quantity')items=cleanCart(items.map(item=>item.id===message.id?{...item,quantity:message.quantity}:item));
 if(message.type==='remove')items=items.filter(item=>item.id!==message.id);
 if(message.type==='checkout')window.location.assign(handoffURL('http://127.0.0.1:3100',items));
 localStorage.setItem(key,JSON.stringify(items));return {ok:true,items,origin:'http://127.0.0.1:3100'};
 }catch(error){return {ok:false,error:error.message};}
}
const ui=mountBuyAm({host:document.querySelector('#extension-panel'),styles,fontURL:'/inter.ttf',send,readProduct:()=>pageProduct(document,href)});
document.querySelector('#colour').addEventListener('change',event=>{document.querySelector('#twister .selection').textContent=event.target.value;});
document.querySelector('#fixture-price').addEventListener('change',event=>{const value=event.target.value;for(const node of document.querySelectorAll('#corePrice_feature_div .a-offscreen, .buybox>.store-price'))node.textContent=value==='unknown'?'Unavailable':`$${value}`;});
// Real extractor against browser DOM fixtures. Does not inject into or automate a third-party page.
const results=[];
const check=(name,fn)=>{try{if(!fn())throw new Error('Unexpected extracted value');results.push(`PASS ${name}`);}catch(error){results.push(`FAIL ${name}: ${error.message}`);}};
const parse=html=>new DOMParser().parseFromString(html,'text/html');
check('Amazon title, explicit USD price and selected colour',()=>{const p=pageProduct(document,href);return p.product==='Wireless over-ear headphones'&&p.unit_price_minor===12900&&p.variation==='Colour: Black';});
check('Package weight and dimensions normalized',()=>{const m=pageProduct(document,href).measurements;return m.weight_kg===.544&&m.length_cm===20.32&&m.width_cm===15.24&&m.height_cm===10.16&&m.basis==='package';});
check('Ambiguous price ranges stay unknown',()=>pageProduct(parse('<h1 id="productTitle">Item</h1><div id="corePrice_feature_div"><div class="a-price"><span class="a-offscreen">$10.00 - $30.00</span></div></div>'),href).unit_price_minor===null);
check('Unavailable weight stays unknown',()=>!pageProduct(parse('<h1 id="productTitle">Item</h1>'),href).measurements);
check('eBay title, price and options',()=>{const p=pageProduct(parse('<h1 class="x-item-title__mainTitle">Sneakers</h1><div class="x-price-primary"><span class="ux-textspans">US $89.99</span></div><div class="x-msku__select-box"><label>Size</label><select><option selected>10</option></select></div>'),'https://www.ebay.com/itm/123456789123');return p.product==='Sneakers'&&p.unit_price_minor===8999&&p.variation==='Size: 10';});
check('Main price wins over recommendation JSON',()=>{const p=pageProduct(parse('<h1 id="productTitle">Main item</h1><div id="corePrice_feature_div"><div class="a-price"><span class="a-offscreen">$40.00</span></div></div><script type="application/ld+json">{"@type":"Product","name":"Recommendation","offers":{"price":"1.00","priceCurrency":"USD"}}</script>'),href);return p.product==='Main item'&&p.unit_price_minor===4000;});
check('Product weight is not combined with package dimensions',()=>{const p=pageProduct(parse('<h1 id="productTitle">Item</h1><ul id="detailBullets_feature_div"><li>Item Weight: 2 pounds</li><li>Package Dimensions: 8 x 6 x 4 inches</li></ul>'),href);return p.measurements.basis==='package'&&p.measurements.weight_kg===null;});
check('Unrelated JSON cannot supply a missing main price',()=>pageProduct(parse('<h1 id="productTitle">Main item</h1><script type="application/ld+json">{"@type":"Product","name":"Other item","offers":{"price":"1.00","priceCurrency":"USD"}}</script>'),href).unit_price_minor===null);
check('Requested structured product can follow a recommendation',()=>{const html='<h1 id="productTitle">Main item</h1><script type="application/ld+json">'+JSON.stringify([{'@type':'Product',name:'Other',url:'https://www.amazon.com/dp/B000000001',offers:{price:'1.00',priceCurrency:'USD'}},{'@type':'Product',name:'Main item',url:href,offers:{price:'40.00',priceCurrency:'USD'}}])+'</script>';return pageProduct(parse(html),href).unit_price_minor===4000;});
check('Same title cannot hide a conflicting listing URL',()=>pageProduct(parse('<h1 id="productTitle">Main item</h1><script type="application/ld+json">{"@type":"Product","name":"Main item","url":"https://www.amazon.com/dp/B000000001","offers":{"price":"1.00","priceCurrency":"USD"}}</script>'),href).unit_price_minor===null);
check('Malformed grouping stays unknown',()=>pageProduct(parse('<h1 id="productTitle">Item</h1><div id="corePrice_feature_div"><div class="a-price"><span class="a-offscreen">$1,2.00</span></div></div>'),href).unit_price_minor===null);
check('Selected eBay option does not use a parent default price',()=>pageProduct(parse('<h1 class="x-item-title__mainTitle">Sneakers</h1><script type="application/ld+json">{"@type":"Product","name":"Sneakers","url":"https://www.ebay.com/itm/123456789123","offers":{"price":"10.00","priceCurrency":"USD"}}</script>'),'https://www.ebay.com/itm/123456789123?var=345678901234').unit_price_minor===null);
check('Modern Amazon selected-option accessibility label',()=>pageProduct(parse('<h1 id="productTitle">Item</h1><div aria-label="Selected Color is Black. Tap to collapse."></div><div aria-label="Selected Size is Large. Tap to collapse."></div>'),href).variation==='Color: Black · Size: Large');
check('Modern Amazon placeholders and unrelated labels are not options',()=>pageProduct(parse('<h1 id="productTitle">Item</h1><div aria-label="Selected Color is Choose a colour. Tap to collapse."></div><div aria-label="Make a Color selection"></div>'),href).variation==='');
document.querySelector('#test-results').textContent=results.join('\n');
