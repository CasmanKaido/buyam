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
  if(!product)return {product:null,price:null,currency:null};
  const offers=(Array.isArray(product.offers)?product.offers:[product.offers]).filter(offer=>offer&&typeof offer==='object'&&!Array.isArray(offer));
  const matching=offers.filter(offer=>canonical(offer.url)===target);
  const offer=matching.length===1?matching[0]:offers.length===1?offers[0]:null;
  const unknown={product,price:null,currency:null};
  if(!offer||[offer['@type']].flat().some(type=>String(type).endsWith('AggregateOffer'))||offer.lowPrice!==undefined||offer.highPrice!==undefined)return unknown;
  const offerURL=canonical(offer.url);
  if(offer.url&&offerURL!==target)return unknown;
  if(selected&&!identities(product).includes(target)&&offerURL!==target)return unknown;
  if(!/^\d+(?:\.\d{1,2})?$/.test(String(offer.price))||!/^[A-Z]{3}$/.test(offer.priceCurrency))return unknown;
  const price=Math.round(Number(offer.price)*100);
  return Number.isSafeInteger(price)&&price>=0&&price<=100000000?{product,price,currency:offer.priceCurrency}:unknown;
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
  return {url,product:title,image,variation:[...new Set(variants)].join(' · ').slice(0,500),quantity:1,unit_price_minor:price,currency,...(measurement.basis!=='unknown'?{measurements:measurement}:{})};
}
