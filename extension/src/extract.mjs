import { listingURL, safeImage } from './core.mjs';
// Select by listing identity before considering names. Structured store data can
// include recommendations and parent/default offers alongside the chosen item.
export function listingStructuredData(products,href,mainTitle='') {
  const target=listingURL(href),base=target.split('?')[0],selected=new URL(target).searchParams.has('var');
  const canonical=value=>{try{if(typeof value!=='string'||!value||value.startsWith('#'))return null;return listingURL(new URL(value,target).href);}catch{return null;}};
  const identities=product=>{
    const urls=[canonical(product.url),canonical(product['@id'])].filter(Boolean);
    if(base.includes('amazon.com')&&typeof product.asin==='string'&&/^[A-Z0-9]{10}$/i.test(product.asin))urls.push(`https://www.amazon.com/dp/${product.asin.toUpperCase()}`);
    return [...new Set(urls)];
  };
  const compatible=product=>identities(product).every(url=>url.split('?')[0]===base&&(!selected||!new URL(url).searchParams.has('var')||url===target));
  const eligible=products.filter(product=>product&&typeof product==='object'&&!Array.isArray(product)&&compatible(product));
  const exact=eligible.filter(product=>identities(product).includes(target));
  const byBase=eligible.filter(product=>identities(product).some(url=>url.split('?')[0]===base));
  const name=String(mainTitle).replace(/\s+/g,' ').trim().toLowerCase();
  const byName=eligible.filter(product=>!identities(product).length&&!product.url&&name&&typeof product.name==='string'&&product.name.replace(/\s+/g,' ').trim().toLowerCase()===name);
  const matches=exact.length?exact:byBase.length?byBase:byName;
  const product=matches.length===1?matches[0]:null;
  if(!product)return {product:null,offer:undefined,price:null,currency:null};
  const offers=(Array.isArray(product.offers)?product.offers:[product.offers]).filter(offer=>offer&&typeof offer==='object'&&!Array.isArray(offer));
  const matching=offers.filter(offer=>canonical(offer.url)===target);
  const offer=matching.length===1?matching[0]:offers.length===1?offers[0]:null;
  const unknown={product,offer:undefined,price:null,currency:null};
  if(!offer||[offer['@type']].flat().some(type=>String(type).endsWith('AggregateOffer'))||offer.lowPrice!==undefined||offer.highPrice!==undefined)return unknown;
  const offerURL=canonical(offer.url);
  if(offer.url&&offerURL!==target)return unknown;
  if(selected&&!identities(product).includes(target)&&offerURL!==target)return unknown;
  const context={...unknown,offer};
  if(!/^\d+(?:\.\d{1,2})?$/.test(String(offer.price))||!/^[A-Z]{3}$/.test(offer.priceCurrency))return context;
  const price=Math.round(Number(offer.price)*100);
  return Number.isSafeInteger(price)&&price>=0&&price<=100000000?{product,offer,price,currency:offer.priceCurrency}:context;
}
// A listing snapshot, never a reservation or a promise of fulfilment.
export function listingAvailability(value, schema=false){
  if(typeof value!=='string')return '';
  const label=value.replace(/\s+/g,' ').trim();
  if(schema){const token=label.match(/^https?:\/\/schema\.org\/(InStock|OutOfStock|SoldOut|PreOrder|PreSale|BackOrder|Discontinued|LimitedAvailability)$/)?.[1];return {InStock:'In stock',OutOfStock:'Out of stock',SoldOut:'Sold out',PreOrder:'Pre-order',PreSale:'Pre-order',BackOrder:'Backorder',Discontinued:'Discontinued',LimitedAvailability:'Limited availability'}[token]||'';}
  if(label.length>200)return '';
  if(/^(?:currently unavailable|out of stock|sold out|no longer available)\b/i.test(label))return /sold out/i.test(label)?'Sold out':'Out of stock';
  if(/^in stock[.!]?$/i.test(label)||/^only \d+ left in stock(?:[.!]| - order soon[.!]?)?$/i.test(label))return 'In stock';
  if(/^pre[- ]?order\b/i.test(label))return 'Pre-order';
  if(/^back[- ]?order(?:ed)?\b/i.test(label))return 'Backorder';
  return '';
}
function offerDetails(doc,amazon,offer){
  const uniqueText=(root,selector,max)=>{
    if(!root)return '';
    const values=[...new Set([...root.querySelectorAll(selector)].map(n=>n.textContent.replace(/\s+/g,' ').trim()).filter(Boolean))];
    return values.length===1&&values[0].length<=max?values[0]:'';
  };
  let seller='',condition='',availability='';
  if(amazon){
    const used=doc.querySelector('#usedOnlyBuybox #usedbuyBox');
    const root=used||doc.querySelector('#desktop_buybox')||doc.querySelector('#buybox');
    seller=uniqueText(root,'#sellerProfileTriggerId',120);
    if(used){const row=used.querySelector('#usedItemConditionInfoLink')?.closest('.a-row');condition=uniqueText(row,'strong',100);}
    availability=listingAvailability(uniqueText(root,'#availability .a-color-price, #availability .a-color-success',200));
  }else{
    const root=doc.querySelector('#mainContent');
    seller=uniqueText(root,'.x-sellercard-atf__about-seller-item--seller-name a',120);
    condition=uniqueText(root,'.x-item-condition-text .ux-textspans',100);
  }
  // Only the unambiguous, identity-matched offer may supply schema fallbacks.
  const schemaCondition=typeof offer?.itemCondition==='string'?offer.itemCondition.match(/^https?:\/\/schema\.org\/(NewCondition|UsedCondition|RefurbishedCondition|DamagedCondition)$/)?.[1]:null;
  condition=condition||{NewCondition:'New',UsedCondition:'Used',RefurbishedCondition:'Refurbished',DamagedCondition:'Damaged'}[schemaCondition]||'';
  availability=availability||listingAvailability(offer?.availability,true);
  return [['Condition',condition],['Seller',seller],['Listed availability',availability]].filter(([,value])=>value).map(([label,value])=>`${label}: ${value}`);
}
export function pageProduct(doc, href) {
  const url = listingURL(href), amazon = url.includes('amazon.com');
  const text = selector => doc.querySelector(selector)?.textContent?.replace(/\s+/g,' ').trim() || '';
  const meta = name => doc.querySelector(`meta[property="${name}"]`)?.getAttribute('content') || '';
  const products=[];let visited=0;
  function walk(value,depth=0) {
    if(!value||depth>10||visited++>=2000||products.length>=50)return;
    if(Array.isArray(value)){value.slice(0,100).forEach(child=>walk(child,depth+1));return;}
    if(typeof value!=='object')return;
    if([value['@type']].flat().some(type=>typeof type==='string'&&/(?:^|\/)Product$/.test(type)))products.push(value);
    Object.values(value).slice(0,100).forEach(child=>walk(child,depth+1));
  }
  for(const node of [...doc.querySelectorAll('script[type="application/ld+json"]')].slice(0,20)){if((node.textContent||'').length>500000)continue;try{walk(JSON.parse(node.textContent));}catch{}}
  const mainTitle=text(amazon?'#productTitle':'h1.x-item-title__mainTitle') || meta('og:title');
  const structured=listingStructuredData(products,url,mainTitle);
  const title=(mainTitle || (typeof structured.product?.name==='string'?structured.product.name:'')).slice(0,300);
  const priceText = text(amazon?'#corePrice_feature_div .a-price:not(.a-text-price) .a-offscreen, #corePriceDisplay_desktop_feature_div .a-price:not(.a-text-price) .a-offscreen, #priceblock_ourprice':'div.x-price-primary span.ux-textspans');
  // A single explicit currency and amount only; ranges, installments and aggregate offers stay unknown.
  const matched = priceText.match(/^(?:(US\s*\$|USD|\$|GBP|£|EUR|€)\s*)((?:\d{1,3}(?:,\d{3})+|\d+))(?:\.(\d{2}))?$/);
  let price = null, currency = null;
  if (matched) { currency = /^(US\s*\$|USD|\$)$/.test(matched[1])?'USD':/^(GBP|£)$/.test(matched[1])?'GBP':'EUR'; price = Number(matched[2].replaceAll(',',''))*100+Number(matched[3]||0); }
  else if (!priceText) { price=structured.price;currency=structured.currency; }
  if (!Number.isSafeInteger(price) || price < 0 || price > 100000000) { price=null;currency=null; }
  const imageNode = doc.querySelector(amazon?'#landingImage, #imgBlkFront':'.ux-image-carousel-item.active img, .ux-image-carousel-item.image-treatment img');
  const image = safeImage(imageNode?.getAttribute('data-old-hires') || imageNode?.getAttribute('src') || meta('og:image'));
  const variants = [];
  if (amazon) {
    for (const node of doc.querySelectorAll('#twister .a-row, #twister_feature_div .a-row')) {
      const label = node.querySelector('.a-form-label')?.textContent?.trim();
      const selected = node.querySelector('.selection')?.textContent?.trim() || node.querySelector('select option:checked')?.textContent?.trim();
      if (label && selected && !/select|choose/i.test(selected)) variants.push(`${label.replace(/:$/,'')}: ${selected}`);
    }
    // Modern Amazon twister widgets expose the chosen option in an explicit
    // accessibility label rather than the older .selection element.
    for(const node of doc.querySelectorAll('[aria-label^="Selected "]')){
      const label=(node.getAttribute('aria-label')||'').replace(/\s+/g,' ').trim();
      const selected=label.match(/^Selected ([^.!:]{1,80}) is (.{1,160}?)\. Tap to collapse\.$/i);
      if(selected&&!/^(?:select|choose)\b/i.test(selected[2]))variants.push(`${selected[1]}: ${selected[2]}`);
    }
  } else {
    for (const node of doc.querySelectorAll('.x-msku__select-box')) {
      const label=node.querySelector('label')?.textContent?.trim(), selected=node.querySelector('select option:checked')?.textContent?.trim();
      if(label && selected && !/select|choose/i.test(selected)) variants.push(`${label.replace(/:$/,'')}: ${selected}`);
    }
  }
  const detailRows = [...doc.querySelectorAll('#productDetails_techSpec_section_1 tr, #productDetails_detailBullets_sections1 tr, #detailBullets_feature_div li, .ux-layout-section-evo__row')];
  const rows = detailRows.map(node=>node.textContent.replace(/[\u200e\u200f]/g,'').replace(/\s+/g,' ').trim());
  const measurement = {weight_kg:null,length_cm:null,width_cm:null,height_cm:null,basis:'unknown'};
  const packageWeight=rows.find(x=>/^Package Weight\b/i.test(x)), itemWeight=rows.find(x=>/^Item Weight\b/i.test(x));
  const weight=packageWeight||itemWeight;
  if(weight) { const m=weight.match(/(\d+(?:\.\d+)?)\s*(kilograms?|kg|grams?|g|pounds?|lbs?|ounces?|oz)\b/i); if(m){const unit=m[2].toLowerCase();measurement.weight_kg=Math.round(Number(m[1])*(/^(kg|kilogram)/.test(unit)?1:/^(g|gram)/.test(unit)?.001:/^(lb|pound)/.test(unit)?.45359237:.028349523125)*1000)/1000;measurement.basis=packageWeight?'package':'product';} }
  const dims=rows.find(x=>/^Package Dimensions\b/i.test(x));
  if(dims) { const m=dims.match(/(\d+(?:\.\d+)?)\s*[x×]\s*(\d+(?:\.\d+)?)\s*[x×]\s*(\d+(?:\.\d+)?)\s*(inches?|in\b|cm|centimeters?|mm)/i); if(m) { if(measurement.basis==='product')measurement.weight_kg=null;measurement.basis='package';const factor=/^(in)/i.test(m[4])?2.54:/^mm/i.test(m[4])?.1:1;[measurement.length_cm,measurement.width_cm,measurement.height_cm]=m.slice(1,4).map(x=>Math.round(Number(x)*factor*1000)/1000); } }
  // Reuse the editable options snapshot so details survive existing cart/quote
  // validation and changes require renewed review before Add.
  const options=[...new Set(variants)];
  for(const detail of offerDetails(doc,amazon,structured.offer))if([...options,detail].join(' · ').length<=500)options.push(detail);
  return {url,product:title,image,variation:options.join(' · ').slice(0,500),quantity:1,unit_price_minor:price,currency,...(measurement.basis!=='unknown'?{measurements:measurement}:{})};
}
