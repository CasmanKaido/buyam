'use client';
import {CartEstimate} from './components/cart-estimate';
import {useSubmission} from './components/use-submission';
import {SubmissionRecovery} from './components/submission-recovery';
import {DeliveryFields} from './components/delivery-fields';
import {emptyDelivery,validateDelivery,type DeliveryDraft} from '../lib/delivery';
import {Icon} from './components/ui-icon';
import { useEffect, useRef, useState } from 'react';
import { validateProductURL } from '../lib/domain';
import type { ImportedProduct } from '../lib/product-import';
import { cartSubtotal, restoreCart, validateCart, type CartItem } from '../lib/shopping-cart';
const storageKey='buyam-shopping-cart-v1';
const money=(cents:number,currency='USD')=>new Intl.NumberFormat('en-US',{style:'currency',currency}).format(cents/100);
type Selection=ImportedProduct&{quantity:number;variation:string;editing?:string;reread?:boolean};
export default function ShoppingIntake({email,demo=false}:{email:string|null;demo?:boolean}){
 const [items,setItems]=useState<CartItem[]>([]),[url,setUrl]=useState(''),[selection,setSelection]=useState<Selection|null>(null),[view,setView]=useState<'cart'|'delivery'>('cart');
 const [ready,setReady]=useState(false),[loading,setLoading]=useState(false),[refreshing,setRefreshing]=useState<string|null>(null),[saving,setSaving]=useState(false),[error,setError]=useState(''),[delivery,setDelivery]=useState<DeliveryDraft>({...emptyDelivery});
 const submission=useSubmission(email);
 const generation=useRef(0),lookupController=useRef<AbortController|null>(null),heading=useRef<HTMLHeadingElement>(null);
 useEffect(()=>{try{setItems(restoreCart(sessionStorage.getItem(storageKey)))}catch{}setReady(true);return()=>{generation.current++;lookupController.current?.abort()}},[]);
 useEffect(()=>{if(ready)try{sessionStorage.setItem(storageKey,JSON.stringify(items))}catch{}},[items,ready]);
 useEffect(()=>{heading.current?.focus()},[Boolean(selection),view]);
 function manual(){try{const parsed=validateProductURL(url);generation.current++;lookupController.current?.abort();lookupController.current=null;setLoading(false);setRefreshing(null);setError('');setSelection({url:parsed.href,store:parsed.hostname.includes('amazon.com')?'Amazon.com':'eBay.com',title:'',image:null,unit_price_minor:null,currency:null,availability:null,retrieved_at:null,source:'manual',quantity:1,variation:''})}catch(e){setError(e instanceof Error?e.message:'Check your product link.')}}
 async function lookup(e:React.FormEvent<HTMLFormElement>){
  e.preventDefault();await readListing(url);
 }
 async function readListing(target:string,item?:CartItem){
  if(lookupController.current)return;
  setError('');try{validateProductURL(target)}catch(e){setError(e instanceof Error?e.message:'Check your product link.');return}
  const key=++generation.current,abort=new AbortController();lookupController.current=abort;setLoading(true);setRefreshing(item?.id??null);
  const timeout=setTimeout(()=>abort.abort(),45000);
  try{const response=await fetch('/api/v1/products/import',{method:'POST',signal:abort.signal,headers:{'Content-Type':'application/json'},body:JSON.stringify({url:target})});const data=await response.json();if(key!==generation.current)return;if(!response.ok)throw new Error(data.error);setSelection({...data,title:data.title||item?.product||'',quantity:item?.quantity??1,variation:typeof data.variation==='string'&&data.variation?data.variation:item?.variation??'',...(item?{editing:item.id,reread:true}:{})})}
  catch(e){if(key===generation.current)setError(abort.signal.aborted?'The listing took too long to respond. Your cart has not changed. Try again or request a quotation.':e instanceof Error?e.message:'The page could not be imported. Your cart has not changed. Try again or request a quotation.')}
  finally{clearTimeout(timeout);if(key===generation.current){lookupController.current=null;setLoading(false);setRefreshing(null)}}
 }
 function addItem(e:React.FormEvent<HTMLFormElement>){
  e.preventDefault();if(!selection)return;
  const item:CartItem={id:selection.editing??crypto.randomUUID(),url:selection.url,product:selection.title.trim(),quantity:selection.quantity,variation:selection.variation.trim(),unit_price_minor:selection.unit_price_minor,currency:selection.currency,price_receipt:selection.price_receipt,...(selection.image?{image:selection.image}:{}),measurements:selection.measurements};
  const next=selection.editing?items.map(row=>row.id===selection.editing?item:row):[...items,item];
  try{validateCart(next);setItems(next);setSelection(null);setUrl('');setError('')}catch(e){setError(e instanceof Error?e.message:'Check your cart items.')}
 }
 function edit(item:CartItem){setError('');setSelection({url:item.url,store:item.url.includes('amazon.com')?'Amazon.com':'eBay.com',title:item.product,image:item.image??null,unit_price_minor:item.unit_price_minor,currency:item.currency,price_receipt:item.price_receipt,availability:null,retrieved_at:null,source:'manual',measurements:item.measurements,quantity:item.quantity,variation:item.variation,editing:item.id})}
 function quantity(id:string,delta:number){try{const next=items.map(item=>item.id===id?{...item,quantity:item.quantity+delta}:item);validateCart(next);setItems(next);setError('')}catch(e){setError(e instanceof Error?e.message:'Check the quantity.')}}
 async function submit(e:React.FormEvent<HTMLFormElement>){
  e.preventDefault();if(saving||submission.checking||submission.savedId)return;setSaving(true);setError('');
  try{validateCart(items);const destination=await submission.submit({items,delivery:validateDelivery(delivery)});if(!destination){setSaving(false);return;}try{sessionStorage.removeItem(storageKey)}catch{}window.location.assign(destination)}catch(e){setError(e instanceof Error?e.message:'Your request could not be saved. Please try again.');setSaving(false)}
 }
 const subtotal=cartSubtotal(items);
 const entry=!items.length&&!selection&&view==='cart';
 return <div id="shopping-cart" className={`shopping-flow simple-shop ${entry?'shop-entry':'shop-task'}`}>
 {entry&&<div className="shop-visual" aria-hidden="true"><img src="/images/shop-mosaic.webp" width={1536} height={1024} alt="" fetchPriority="high"/></div>}
 <div className="shop-workbench"><SubmissionRecovery id={submission.savedId} error={submission.recoveryError} startNew={submission.startNew}/>
 <div className="shop-heading"><h1 ref={heading} tabIndex={-1}>{selection?'Confirm your item':view==='delivery'?'Delivery details':items.length?'Your cart':<>Shop US stores. Delivered to Nigeria.</>}</h1><p>{selection?'Check the item and choose the exact option you want.':view==='delivery'?'One delivery address. One quotation for your cart.':'Paste an Amazon or eBay product link to get started.'}</p>{entry&&<div className="supported-stores" aria-label="Supported stores"><span>eBay</span><span>amazon</span></div>}</div>
 <div className={`shopping-layout ${items.length&&!selection?'has-cart':''}`}><section className="shopping-main">
 {selection?<form className="item-confirmation" onSubmit={addItem}>
  {selection.source==='manual'&&(!selection.editing||selection.reread)&&<p className="notice">This page couldn’t be read. {selection.editing?'Your saved options are shown below. The price needs staff review.':'Add the item name below and we’ll check the listing.'}</p>}
  {selection.reread&&selection.source!=='manual'&&<p className="notice">Latest listing details · check the price and exact options before saving. Back to cart keeps your previous item.</p>}
  {selection.source==='sample'&&<p className="notice">Sample item · these details were not fetched from a store.</p>}
  {selection.image&&<img className="imported-product-image" src={selection.image} alt={selection.title} width={160} height={160} referrerPolicy="no-referrer" onError={event=>{event.currentTarget.hidden=true}}/>}
  <p className="store-label">{selection.store} · <a href={selection.url} target="_blank" rel="noreferrer">View listing</a></p>
  <label htmlFor="cart-product">Item name</label><input id="cart-product" required maxLength={300} value={selection.title} onChange={e=>setSelection({...selection,title:e.target.value})}/>
  {selection.unit_price_minor!==null&&selection.currency&&<p className="listing-price">{money(selection.unit_price_minor,selection.currency)} <small>per item · before shipping and fees</small></p>}
  <div className="two"><div><label htmlFor="cart-quantity">Quantity</label><input id="cart-quantity" type="number" min={1} max={100} required value={selection.quantity||''} onChange={e=>setSelection({...selection,quantity:Number(e.target.value)})}/></div><div><label htmlFor="cart-variation">Item options</label><input id="cart-variation" maxLength={500} value={selection.variation} onChange={e=>setSelection({...selection,variation:e.target.value})} placeholder="Size, colour, seller, condition"/></div></div>
  {(selection.retrieved_at||selection.measurements||selection.availability)&&<details className="listing-details"><summary>Retrieved listing details</summary>{selection.retrieved_at&&<p>Read {new Date(selection.retrieved_at).toLocaleString('en-NG',{timeZone:'Africa/Lagos'})} (Lagos). Prices and availability can change.</p>}{selection.measurements&&<p>Measurements ({selection.measurements.basis}, unverified): {selection.measurements.weight_kg!==null?`${selection.measurements.weight_kg} kg`:'weight unavailable'}{selection.measurements.length_cm&&selection.measurements.width_cm&&selection.measurements.height_cm?` · ${selection.measurements.length_cm} × ${selection.measurements.width_cm} × ${selection.measurements.height_cm} cm`:''}. We’ll confirm shipping package measurements.</p>}{selection.availability&&<p>Availability: {selection.availability.split('/').at(-1)}</p>}</details>}
  <div className="step-actions"><button>{selection.editing?'Save item':'Add to cart'}</button><button className="text-button" type="button" onClick={()=>{setSelection(null);setError('')}}>Back to cart</button></div>
 </form>:view==='delivery'?<section className="delivery-form">
  {!email?<><p>Sign in to save your request. Your cart stays in this tab.</p><a className="button" href="/login?next=/">Sign in to continue</a></>:<form onSubmit={submit}><p className="field-help">{demo?'Demo customer':'Signed in as'}: {email}</p><DeliveryFields value={delivery} onChange={value=>{setDelivery(value);setError('')}} disabled={saving}/><p className="field-help">We’ll confirm item costs and weight-based shipping before you accept. No payment is collected now.</p><button disabled={saving||submission.checking||Boolean(submission.savedId)}>{saving?'Saving…':'Request quotation'}</button></form>}
  <button className="text-button" type="button" disabled={saving} onClick={()=>setView('cart')}>Back to cart</button>
 </section>:<><form className="product-link-form" aria-busy={loading} onSubmit={lookup}><label htmlFor="shopping-url">Product link</label><div className="link-entry"><div className="link-field"><Icon name="link" size={20}/><input id="shopping-url" type="url" inputMode="url" autoComplete="off" maxLength={3000} required disabled={!ready||loading} value={url} onChange={e=>setUrl(e.target.value)} placeholder="Paste an Amazon or eBay product link"/></div><button disabled={!ready||loading||items.length>=10}>{loading?'Finding your item…':<>Find product <Icon name="arrow-right" size={18}/></>}</button></div>
  {loading&&<p role="status">{refreshing?'Reading the listing again. Your cart stays unchanged until you save.':'Reading the listing. This can take a moment.'}</p>}
  <details className="alternative-options"><summary>Other ways to add an item</summary><div><button className="text-button" type="button" disabled={!ready||!url||items.length>=10} onClick={manual}>Enter details manually</button>{demo&&<button className="text-button" type="button" disabled={!ready||loading||items.length>=10} onClick={()=>setSelection({url:'https://www.amazon.com/dp/BUYAMDEMO',store:'Amazon.com',title:'Wireless headphones',image:null,unit_price_minor:12900,currency:'USD',availability:null,retrieved_at:null,source:'sample',quantity:1,variation:'Black · New'})}>Try a sample item</button>}</div><p className="field-help">Manual entry needs a product link above. Up to 10 items per cart.</p></details>
 </form>{items.length>0&&<section className="shopping-cart" aria-label="Shopping cart"><h2>{items.length} item{items.length===1?'':'s'}</h2><ul>{items.map(item=><li key={item.id}><div className="cart-product-layout"><div className="cart-thumbnail">{item.image?<img src={item.image} alt="" width={88} height={88} referrerPolicy="no-referrer" onError={event=>{event.currentTarget.hidden=true}}/>:<Icon name="bag" size={28}/>}</div><div className="cart-product-content"><div className="cart-row-heading"><div><h3>{item.product}</h3><p>{item.variation||'No options specified'}</p></div><strong>{item.unit_price_minor!==null&&item.currency?money(item.unit_price_minor*item.quantity,item.currency):'Price pending'}</strong></div><div className="cart-item-actions"><div className="quantity-control"><button type="button" className="text-button" aria-label={`Decrease quantity of ${item.product}`} disabled={loading||item.quantity<=1} onClick={()=>quantity(item.id,-1)}>−</button><span aria-label={`Quantity of ${item.product}`}>{item.quantity}</span><button type="button" className="text-button" aria-label={`Increase quantity of ${item.product}`} disabled={loading||item.quantity>=100} onClick={()=>quantity(item.id,1)}>+</button></div><button className="text-button" disabled={loading} onClick={()=>edit(item)}>Edit</button><button className="text-button" disabled={loading} aria-label={`Read listing again for ${item.product}`} onClick={()=>void readListing(item.url,item)}>{refreshing===item.id?'Reading listing…':'Read listing again'}</button><button className="text-button" disabled={loading} onClick={()=>{setItems(items.filter(row=>row.id!==item.id));setError('')}}>Remove</button><a href={item.url} target="_blank" rel="noreferrer">Listing</a></div></div></div></li>)}</ul></section>}</>}
 {error&&<p className="error" role="alert">{error}</p>}
 </section>{items.length>0&&!selection&&<aside className="shopping-summary" aria-label="Cart summary"><h2>Summary</h2><div className="row"><span>Item subtotal</span><strong>{subtotal!==null?money(subtotal):'To be confirmed'}</strong></div><CartEstimate items={items} signedIn={!!email}/><p>Listing prices are previews. Request a quotation to confirm the final delivered price.</p>{view==='cart'&&<button disabled={!items.length||loading} onClick={()=>{setError('');setView('delivery')}}>Continue to delivery <Icon name="arrow-right" size={18}/></button>}</aside>}</div></div>{entry&&<p className="shop-footnote"><Icon name="package" size={16}/> Delivered pricing includes weight-based shipping. You review the quote before paying.</p>}</div>;
}
