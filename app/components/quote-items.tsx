import type { CartItem } from '../../lib/shopping-cart';
import { productImageURL } from '../../lib/product-image';
import { Icon } from './ui-icon';
function storeName(url:string){try{const host=new URL(url).hostname;return /(^|\.)amazon\.com$/.test(host)?'Amazon':/(^|\.)ebay\.com$/.test(host)?'eBay':'store'}catch{return 'store'}}
export function QuoteItems({items}:{items:CartItem[]}) {
 return <section className="quote-products" aria-label="Requested items">{items.map(item=>{
  const image=productImageURL(item.image),m=item.measurements;
  return <article className="quote-product" key={item.id}>
   <div className="quote-product-image">{image?<img src={image} alt="" width={128} height={128} referrerPolicy="no-referrer"/>:<Icon name="bag" size={32}/>}</div>
   <div className="quote-product-info"><h2>{item.product}</h2><p className="quote-product-options">Quantity {item.quantity}{item.variation?` · ${item.variation}`:''}</p>
    <div className="quote-store-line">{item.unit_price_minor!==null&&item.currency&&<span><small>Store price </small>{new Intl.NumberFormat('en-US',{style:'currency',currency:item.currency}).format(item.unit_price_minor/100)} <small>/ item</small></span>}<a href={item.url} target="_blank" rel="noreferrer">View on {storeName(item.url)}<Icon name="arrow-up-right" size={14}/></a></div>
    {m&&<div className="quote-listed-measurements"><p>{m.basis==='package'?'Listed package measurements':m.basis==='product'?'Listed product measurements':'Listing measurements'}</p><dl><div><dt>Weight</dt><dd>{m.weight_kg!==null?`${m.weight_kg} kg`:'Not listed'}</dd></div><div><dt>Size</dt><dd>{m.length_cm&&m.width_cm&&m.height_cm?`${m.length_cm} × ${m.width_cm} × ${m.height_cm} cm`:'Not listed'}</dd></div></dl><small>Staff will verify the shipping package.</small></div>}
   </div>
  </article>;
 })}</section>;
}
