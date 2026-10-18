'use client';
import {useEffect,useState} from 'react';
import {CartItems} from '../components/cart-items';
import {cartStorageKey,extensionCart,extensionDraftKey,mergeExtensionCart} from '../../lib/extension-cart';
import {restoreCart,type CartItem} from '../../lib/shopping-cart';
export default function ExtensionCart(){
 const [items,setItems]=useState<CartItem[]|null>(null),[error,setError]=useState(''),[saved,setSaved]=useState(false);
 useEffect(()=>{
  try{
   const fragment=window.location.hash.slice(1);
   // Listing data travels in the fragment, never in HTTP request/query logs.
   const raw=fragment?decodeURIComponent(fragment):sessionStorage.getItem(extensionDraftKey);
   if(!raw)throw new Error('Open your extension cart and choose Continue on BuyAm.');
   const incoming=extensionCart(raw);sessionStorage.setItem(extensionDraftKey,JSON.stringify({version:1,items:incoming}));
   window.history.replaceState(null,'','/extension');setItems(incoming);
  }catch(e){window.history.replaceState(null,'','/extension');setError(e instanceof Error?e.message:'Your cart could not be read. Try again from the extension.');}
 },[]);
 function confirm(){
  if(!items||saved)return;
  try{
   const merged=mergeExtensionCart(restoreCart(sessionStorage.getItem(cartStorageKey)),items);
   sessionStorage.setItem(cartStorageKey,JSON.stringify(merged));sessionStorage.removeItem(extensionDraftKey);setSaved(true);window.location.assign('/');
  }catch(e){setError(e instanceof Error?e.message:'Your cart could not be saved. Allow browser storage and try again.');}
 }
 return <section className="extension-transfer"><h1>Continue with your BuyAm cart</h1><p>Check the items from your extension. Confirm them here, then add your delivery details to request a quote.</p>{items&&<><CartItems items={items}/><p>Listing prices and measurements need review. Your final naira quote includes weight-based shipping and fees.</p><button onClick={confirm} disabled={saved}>{saved?'Opening your cart…':'Confirm items and continue'}</button><p className="field-help">These items will be added to the cart in this tab. Nothing is purchased or charged.</p></>}{!items&&!error&&<p role="status">Reading your extension cart…</p>}{error&&<p className="error" role="alert">{error}</p>}<a className="text-button" href="/">{items?'Back to shopping':'Open BuyAm shopping'}</a></section>;
}
