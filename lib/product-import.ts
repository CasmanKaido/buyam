import {evidencedMeasurements} from './measurement-evidence.ts';
import {productImageURL} from './product-image.ts';
import { sanitizeMeasurements,type Measurements } from './shipping.ts';
import { validateProductURL } from './domain.ts';
export type ImportedProduct={price_receipt?:string;variation?:string;measurements?:Measurements;url:string;store:'Amazon.com'|'eBay.com';title:string;image:string|null;unit_price_minor:number|null;currency:string|null;availability:string|null;retrieved_at:string|null;source:'page'|'provider'|'manual'|'sample'};
export function productTarget(input:unknown){
 const url=validateProductURL(input);if(url.port)throw new Error('Use a standard store product URL.');
 const amazon=url.hostname==='amazon.com'||url.hostname.endsWith('.amazon.com');
 const id=amazon?url.pathname.match(/\/(?:dp|gp\/product|gp\/aw\/d)\/([A-Z0-9]{10})(?:\/|$)/i)?.[1]:url.pathname.match(/\/itm\/(?:[^/]+\/)?(\d{9,15})(?:\/|$)/)?.[1];
 if(!id)throw new Error('Paste the full product page URL, including its product ID. Short/share links are not supported yet.');
 const variants=url.searchParams.getAll('var');
 if(!amazon&&variants.length&&(variants.length!==1||!/^\d{1,20}$/.test(variants[0])))throw new Error('The selected eBay option link is invalid. Copy the product link again.');
 return {url:amazon?`https://www.amazon.com/dp/${id.toUpperCase()}`:`https://www.ebay.com/itm/${id}${variants.length?`?var=${variants[0]}`:''}`,store:amazon?'Amazon.com' as const:'eBay.com' as const};
}
function decode(text:string){return text.replace(/&(?:amp|quot|apos|lt|gt|#39|#x([a-f\d]+)|#(\d+));/gi,(whole,hex,decimal)=>{if(hex||decimal){const n=parseInt(hex||decimal,hex?16:10);return n>0&&n<=0x10ffff?String.fromCodePoint(n):''}return ({'&amp;':'&','&quot;':'"','&apos;':"'",'&#39;':"'",'&lt;':'<','&gt;':'>'} as Record<string,string>)[whole.toLowerCase()]??whole})}
function clean(value:unknown,max=300){return typeof value==='string'?decode(value).replace(/<[^>]*>/g,'').replace(/\s+/g,' ').trim().slice(0,max):''}
export function listingMeasurements(product:Record<string,any>):Measurements|undefined{
 const convert=(raw:any,kind:'weight'|'length')=>{
  if(!raw||typeof raw!=='object')return null;
  const value=typeof raw.value==='number'?raw.value:typeof raw.value==='string'&&/^\d+(?:\.\d+)?$/.test(raw.value)?Number(raw.value):NaN;
  const unit=String(raw.unitCode??raw.unitText??'').toLowerCase().trim();
  const factor=(kind==='weight'?{kg:1,kgm:1,kilograms:1,kilogram:1,g:0.001,grm:0.001,grams:0.001,gram:0.001,lb:0.45359237,lbr:0.45359237,pounds:0.45359237,pound:0.45359237,lbs:0.45359237,oz:0.028349523125,onz:0.028349523125,ounce:0.028349523125,ounces:0.028349523125}:{cm:1,cmt:1,centimeters:1,centimeter:1,mm:0.1,mmt:0.1,in:2.54,inh:2.54,inches:2.54,inch:2.54,m:100,mtr:100}) as Record<string,number>;
  return Number.isFinite(value)&&factor[unit]&&value>0?Math.round(value*factor[unit]*1000)/1000:null;
 };
 const properties=Array.isArray(product.additionalProperty)?product.additionalProperty:[];
 const property=(label:string)=>properties.find((row:any)=>typeof row?.name==='string'&&row.name.toLowerCase()===label);
 const packaged=['package weight','package length','package width','package height'].map(property);
 const hasPackage=packaged.some(Boolean);
 const raw=hasPackage?packaged:[product.weight,product.depth,product.width,product.height];
 const result=sanitizeMeasurements({weight_kg:convert(raw[0],'weight'),length_cm:convert(raw[1],'length'),width_cm:convert(raw[2],'length'),height_cm:convert(raw[3],'length'),basis:hasPackage?'package':'product'});
 return result&&[result.weight_kg,result.length_cm,result.width_cm,result.height_cm].some(value=>value!==null)?result:undefined;
}
export function parseProductPage(html:string,target:ReturnType<typeof productTarget>,at:string):ImportedProduct|null {
 const meta:Record<string,string>={};
 for(const tag of html.match(/<meta\b[^>]*>/gi)??[]){const attrs:Record<string,string>={};for(const match of tag.matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g))attrs[match[1].toLowerCase()]=decode(match[2]??match[3]??match[4]);const key=attrs.property||attrs.name;if(key&&attrs.content)meta[key.toLowerCase()]=attrs.content}
 const products:Record<string,any>[]=[];
 let visited=0;
 function walk(value:any,depth=0){
  if(!value||depth>12||++visited>3000)return;
  if(Array.isArray(value)){for(const row of value.slice(0,100))walk(row,depth+1);return}
  if(typeof value!=='object')return;
  const types=Array.isArray(value['@type'])?value['@type']:[value['@type']];
  if(types.some((type:unknown)=>typeof type==='string'&&/(?:^|\/)Product$/.test(type)))products.push(value);
  for(const child of Object.values(value).slice(0,100))walk(child,depth+1);
 }
 for(const script of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)){
  if(!/type\s*=\s*['"]application\/ld\+json['"]/i.test(script[1]))continue;
  try{walk(JSON.parse(script[2]))}catch{}
 }
 const canonical=(value:unknown)=>{try{return typeof value==='string'?productTarget(new URL(value,target.url).href).url:null}catch{return null}};
 const identity=(p:Record<string,any>)=>{
  const urls=[p.url,p['@id']].map(canonical).filter(Boolean);
  const asin=clean(p.asin||p.productID,100).match(/^(?:ASIN\s*:\s*)?([A-Z0-9]{10})$/i)?.[1];
  if(target.store==='Amazon.com'&&asin)urls.push(`https://www.amazon.com/dp/${asin.toUpperCase()}`);
  return urls;
 };
 const base=target.url.split('?')[0],selected=new URL(target.url).searchParams.has('var');
 const exact=products.filter(p=>identity(p).includes(target.url));
 const baseMatches=products.filter(p=>identity(p).some(url=>url!.split('?')[0]===base));
 // A URL-bearing recommendation is never a substitute for the requested item.
 const chosen=exact.length===1?exact[0]:baseMatches.length===1?baseMatches[0]:products.length===1&&!identity(products[0]).length?products[0]:undefined;
 const p=chosen??{};
 const offers=(Array.isArray(p.offers)?p.offers:p.offers?[p.offers]:[]).filter((offer:unknown)=>offer&&typeof offer==='object'&&!Array.isArray(offer));
 const matching=offers.filter((offer:any)=>canonical(offer?.url)===target.url);
 const offer=matching.length===1?matching[0]:offers.length===1?offers[0]:{};
 const variantMatched=!selected||identity(p).includes(target.url)||canonical(offer.url)===target.url;
 const ambiguousOffers=offers.length>1&&matching.length!==1;
 const offerURL=canonical(offer.url);
 const aggregate=offer['@type']==='AggregateOffer'||offer.lowPrice!==undefined||offer.highPrice!==undefined;
 const safeFacts=(!products.length||!!chosen)&&variantMatched&&!ambiguousOffers&&!aggregate&&(!offerURL||offerURL===target.url);
 const title=clean(p.name||meta['og:title']||meta['twitter:title']||html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i)?.[1]);
 if(!title||/robot check|access denied|captcha|sign in/i.test(title)||/^(?:amazon(?:\.com)?|ebay)\s*:?$/i.test(title))return null;
 const rawPrice=!safeFacts?undefined:offer.price??offer.priceSpecification?.price??meta['product:price:amount']??meta['og:price:amount'];
 const rawCurrency=!safeFacts?undefined:offer.priceCurrency??offer.priceSpecification?.priceCurrency??meta['product:price:currency']??meta['og:price:currency'];
 const currency=typeof rawCurrency==='string'&&/^[A-Z]{3}$/.test(rawCurrency)?rawCurrency:null;
 const price=typeof rawPrice==='number'?String(rawPrice):rawPrice;
 const cents=typeof price==='string'&&/^\d+(\.\d{1,2})?$/.test(price)?Math.round(Number(price)*100):null;
 const amount=currency&&cents!==null&&Number.isSafeInteger(cents)&&cents>=0&&cents<=100000000?cents:null;
 const image=Array.isArray(p.image)?p.image[0]:p.image;
 const landing=html.match(/<img\b[^>]*\bid\s*=\s*["']landingImage["'][^>]*>/i)?.[0];
 const landingImage=landing?.match(/(?:data-old-hires|src)\s*=\s*["']([^"']+)["']/i)?.[1];
 const variation=safeFacts?[['Size',p.size],['Colour',p.color],['Material',p.material],['Pattern',p.pattern]].map(([label,value])=>{const text=clean(typeof value==='object'?value?.name:value,100);return text?`${label}: ${text}`:''}).filter(Boolean).join(' · ').slice(0,500):'';
 return {...target,variation,measurements:safeFacts?listingMeasurements(p):undefined,title,image:productImageURL(typeof image==='object'?image?.url:image)||productImageURL(meta['og:image'])||productImageURL(landingImage),unit_price_minor:amount,currency:amount!==null?currency:null,availability:safeFacts?clean(offer.availability,100)||null:null,retrieved_at:at,source:'page'};
}
export async function retrieveProduct(input:unknown,request:typeof fetch=fetch):Promise<ImportedProduct>{
 const target=productTarget(input),fallback:ImportedProduct={...target,title:'',image:null,unit_price_minor:null,currency:null,availability:null,retrieved_at:null,source:'manual'};
 // Only fixed-host product URLs are fetched. Preserve only a validated eBay option ID; never follow redirects.
 try{
  const response=await request(target.url,{redirect:'manual',cache:'no-store',signal:AbortSignal.timeout(8000),headers:{Accept:'text/html','User-Agent':'BuyAmProductPreview/1.0'}});
  if(!response.ok||!response.headers.get('content-type')?.includes('text/html')||Number(response.headers.get('content-length')||0)>2000000){await response.body?.cancel();return fallback}
  const reader=response.body?.getReader();if(!reader)return fallback;let size=0,html='';const decoder=new TextDecoder();
  try{for(;;){const chunk=await reader.read();if(chunk.done)break;size+=chunk.value.byteLength;if(size>2000000){await reader.cancel();return fallback}html+=decoder.decode(chunk.value,{stream:true})}html+=decoder.decode()}finally{reader.releaseLock()}
  return parseProductPage(html,target,new Date().toISOString())??fallback;
 }catch{return fallback}
}

// Optional server-only rendered extraction. No credentials or provider errors reach the browser.
export async function retrieveProductWithProvider(input:unknown,key:string|undefined,request:typeof fetch=fetch,allowProvider:()=>Promise<boolean>=async()=>true):Promise<ImportedProduct>{
 const direct=await retrieveProduct(input,request);
 const complete=direct.measurements?.basis==='package'&&[direct.measurements.weight_kg,direct.measurements.length_cm,direct.measurements.width_cm,direct.measurements.height_cm].every(value=>value!==null);
 if(!key||(direct.source!=='manual'&&complete&&direct.unit_price_minor!==null))return direct;
 try{
  if(!await allowProvider())return direct;
  const response=await request('https://api.firecrawl.dev/v2/scrape',{
   method:'POST',redirect:'error',signal:AbortSignal.timeout(25000),headers:{Authorization:`Bearer ${key}`,'Content-Type':'application/json'},
   body:JSON.stringify({url:direct.url,maxAge:0,timeout:20000,formats:['markdown',{type:'json',prompt:'Extract only the main product on this exact listing. Preserve the selected eBay var query option or Amazon ASIN; never substitute a parent listing, default option or lowest-price variant. Return listing_url for the actual product/selected option read and variation containing only explicitly selected size, colour and other options; never list all available choices. Never use recommendations, infer facts, or estimate prices. Return null for unavailable fields or blocked pages. Price must be a single visible current item price without shipping; currency must be explicit ISO currency. Extract explicitly labelled package weight and package dimensions when available; otherwise label measurements as product or unknown. Normalize weights to kilograms and dimensions to centimeters, never estimate packaging or substitute product dimensions for package dimensions. For every measurement, quote the exact short labelled line with its unit from the scraped page in measurement_evidence (weight_kg, length_cm, width_cm, height_cm). If the page does not explicitly state it, return null; do not use model knowledge. For a shared dimensions line quote that same line for each dimension.',schema:{type:'object',properties:{listing_url:{type:['string','null']},variation:{type:['string','null']},name:{type:['string','null']},image:{type:['string','null']},price:{type:['string','null']},currency:{type:['string','null']},availability:{type:['string','null']},measurement_evidence:{type:['object','null'],properties:{weight_kg:{type:['string','null']},length_cm:{type:['string','null']},width_cm:{type:['string','null']},height_cm:{type:['string','null']}}},measurements:{type:['object','null'],properties:{weight_kg:{type:['number','null']},length_cm:{type:['number','null']},width_cm:{type:['number','null']},height_cm:{type:['number','null']},basis:{type:'string',enum:['package','product','unknown']}}}},required:['name','price','currency']}}]})
  });
  if(!response.ok){await response.body?.cancel();return direct}
  const reader=response.body?.getReader();if(!reader)return direct;let size=0,body='';const decoder=new TextDecoder();
  try{for(;;){const chunk=await reader.read();if(chunk.done)break;size+=chunk.value.byteLength;if(size>1000000){await reader.cancel();return direct}body+=decoder.decode(chunk.value,{stream:true})}body+=decoder.decode()}finally{reader.releaseLock()}
  const payload=JSON.parse(body),value=payload?.data?.json;
  if(payload.success!==true||!value||typeof value.name!=='string')return direct;
  const metadata=payload.data.metadata;
  if(metadata?.statusCode!==undefined&&(!(metadata.statusCode>=200&&metadata.statusCode<300)&&metadata.statusCode!==304))return direct;
  const matches=(url:unknown)=>{try{return productTarget(url).url===direct.url}catch{return false}};
  if(metadata?.sourceURL&&!matches(metadata.sourceURL))return direct;
  if(value.listing_url&&!matches(value.listing_url))return direct;
  if(new URL(direct.url).searchParams.has('var')&&!matches(value.listing_url))return direct;

  const page=JSON.stringify({'@type':'Product',url:direct.url,name:value.name,image:value.image,offers:{price:value.price,priceCurrency:value.currency,availability:value.availability}}).replace(/</g,'\\u003c');
  const parsed=parseProductPage(`<script type="application/ld+json">${page}</script>`,productTarget(input),new Date().toISOString());
  if(!parsed)return direct;
  const hasPrice=parsed.unit_price_minor!==null&&parsed.currency!==null;
  const measured=evidencedMeasurements(value.measurements,value.measurement_evidence,payload.data.markdown);
  const hasMeasurements=measured&&[measured.weight_kg,measured.length_cm,measured.width_cm,measured.height_cm].some(field=>field!==null);
  // Never assemble a shipping package from separate page/provider snapshots.
  const count=(m:Measurements)=>[m.weight_kg,m.length_cm,m.width_cm,m.height_cm].filter(value=>value!==null).length;
  const measurements=!hasMeasurements?direct.measurements:!direct.measurements?measured:
   direct.measurements.basis==='package'&&measured.basis!=='package'?direct.measurements:
   direct.measurements.basis===measured.basis&&count(direct.measurements)>count(measured)?direct.measurements:measured;
  return {...parsed,variation:clean(value.variation,500)||direct.variation||'',image:parsed.image??direct.image,availability:parsed.availability??direct.availability,unit_price_minor:hasPrice?parsed.unit_price_minor:direct.unit_price_minor,currency:hasPrice?parsed.currency:direct.currency,measurements,source:'provider'};
 }catch{return direct}
}
