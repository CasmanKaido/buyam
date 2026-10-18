import { listingURL, safeImage } from './core.mjs';
export function pageProduct(doc, href) {
  const url = listingURL(href), amazon = url.includes('amazon.com');
  const text = selector => doc.querySelector(selector)?.textContent?.replace(/\s+/g,' ').trim() || '';
  const meta = name => doc.querySelector(`meta[property="${name}"]`)?.getAttribute('content') || '';
  let structured = null;
  function walk(value, depth=0) {
    if (!value || depth > 10 || structured) return;
    if (Array.isArray(value)) { value.slice(0,100).forEach(x=>walk(x,depth+1)); return; }
    if (typeof value !== 'object') return;
    if ([value['@type']].flat().some(x => typeof x === 'string' && /(?:^|\/)Product$/.test(x))) { structured = value; return; }
    Object.values(value).slice(0,100).forEach(x=>walk(x,depth+1));
  }
  for (const node of [...doc.querySelectorAll('script[type="application/ld+json"]')].slice(0,20)) { if ((node.textContent || '').length > 500000) continue; try { walk(JSON.parse(node.textContent)); } catch {} }
  const mainTitle=text(amazon?'#productTitle':'h1.x-item-title__mainTitle') || meta('og:title');
  const structuredName=typeof structured?.name==='string'?structured.name:'';
  let sameProduct=Boolean(mainTitle && structuredName && mainTitle.toLowerCase()===structuredName.toLowerCase());
  if(typeof structured?.url==='string'){try{sameProduct ||= listingURL(structured.url)===url;}catch{}}
  const title=(mainTitle || (sameProduct?structuredName:'')).slice(0,300);
  const priceText = text(amazon?'#corePrice_feature_div .a-price:not(.a-text-price) .a-offscreen, #corePriceDisplay_desktop_feature_div .a-price:not(.a-text-price) .a-offscreen, #priceblock_ourprice':'div.x-price-primary span.ux-textspans');
  // A single explicit currency and amount only; ranges, installments and aggregate offers stay unknown.
  const matched = priceText.match(/^(?:(US\s*\$|USD|\$|GBP|£|EUR|€)\s*)(\d[\d,]*)(?:\.(\d{2}))?$/);
  let price = null, currency = null;
  if (matched) { currency = /^(US\s*\$|USD|\$)$/.test(matched[1])?'USD':/^(GBP|£)$/.test(matched[1])?'GBP':'EUR'; price = Number(matched[2].replaceAll(',',''))*100+Number(matched[3]||0); }
  else if (!priceText && sameProduct) {
    const offer = Array.isArray(structured?.offers) ? structured.offers.length===1?structured.offers[0]:null : structured?.offers;
    if (offer && !/AggregateOffer/.test(String(offer['@type'])) && /^\d+(?:\.\d{1,2})?$/.test(String(offer.price)) && /^[A-Z]{3}$/.test(offer.priceCurrency)) { price=Math.round(Number(offer.price)*100);currency=offer.priceCurrency; }
  }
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
