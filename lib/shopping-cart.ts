import {productImageURL} from './product-image.ts';
import { sanitizeMeasurements, type Measurements } from './shipping.ts';
import { validateProductURL } from './domain.ts';
export type CartItem={price_receipt?:string;image?:string;measurements?:Measurements;id:string;url:string;product:string;quantity:number;variation:string;unit_price_minor:number|null;currency:string|null};
export function validateCart(value:unknown):CartItem[]{
 if(!Array.isArray(value)||!value.length||value.length>10)throw new Error('Choose 1–10 items for a quotation.');
 const items=value.map((item:any,index)=>{
  if(!item||typeof item.product!=='string'||!item.product.trim()||item.product.length>300||typeof item.variation!=='string'||item.variation.length>500||!Number.isInteger(item.quantity)||item.quantity<1||item.quantity>100)throw new Error('Check each item name, quantity and variation.');
  const url=validateProductURL(item.url).href;
  const price=Number.isSafeInteger(item.unit_price_minor)&&item.unit_price_minor>=0&&item.unit_price_minor<=100000000&&typeof item.currency==='string'&&/^[A-Z]{3}$/.test(item.currency)?item.unit_price_minor:null;
  return {...(typeof item.price_receipt==='string'&&item.price_receipt.length<=4096?{price_receipt:item.price_receipt}:{}),...(productImageURL(item.image)?{image:productImageURL(item.image)!}:{}),...(sanitizeMeasurements(item.measurements)?{measurements:sanitizeMeasurements(item.measurements)}:{}),id:String(index),url,product:item.product.trim(),variation:item.variation.trim(),quantity:item.quantity,unit_price_minor:price,currency:price!==null?item.currency:null};
 });
 if(items.reduce((total,item)=>total+item.quantity,0)>100)throw new Error('A cart can contain up to 100 units.');return items;
}
export function cartSummary(items:CartItem[]){return {url:items[0].url,product:items.length===1?items[0].product:`Shopping cart · ${items.length} items`,quantity:items.reduce((n,item)=>n+item.quantity,0),variation:items.length===1?items[0].variation:`${items.length} line items · see confirmed cart details`}}
export function cartSubtotal(items:CartItem[]){return items.length&&items.every(item=>item.unit_price_minor!==null&&item.currency==='USD')?items.reduce((n,item)=>n+item.unit_price_minor!*item.quantity,0):null}
export function restoreCart(raw:string|null):CartItem[]{try{return raw?validateCart(JSON.parse(raw)):[]}catch{return []}}
