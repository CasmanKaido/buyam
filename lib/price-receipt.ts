import {createHmac,timingSafeEqual} from 'node:crypto';
import {productTarget} from './product-import.ts';
export const priceLifetimeMs=15*60000;
type Receipt={url:string;variation:string;amount:number;currency:'USD';at:number;expires:number};
function signature(body:string,actor:string,key:string){return createHmac('sha256',key).update('buyam-price-preview-v1\0'+actor+'\0'+body).digest('base64url');}
export function createPriceReceipt(item:{url:string;variation?:string;unit_price_minor:number|null;currency:string|null;source:string},actor:string,key:string,now=Date.now()){
 if(!key||!['page','provider'].includes(item.source)||item.currency!=='USD'||!Number.isSafeInteger(item.unit_price_minor)||item.unit_price_minor!<=0)return undefined;
 const receipt:Receipt={url:productTarget(item.url).url,variation:(item.variation??'').trim().replace(/\s+/g,' '),amount:item.unit_price_minor!,currency:'USD',at:now,expires:now+priceLifetimeMs};
 const body=Buffer.from(JSON.stringify(receipt)).toString('base64url');return body+'.'+signature(body,actor,key);
}
export function verifyPriceReceipt(token:unknown,item:{url:string;variation:string;unit_price_minor:number|null;currency:string|null},actor:string,key:string,now=Date.now()):Receipt|null{
 try{
  if(!key||typeof token!=='string'||token.length>4096)return null;
  const [body,mac,...extra]=token.split('.');if(extra.length||!body||!mac)return null;
  const actual=Buffer.from(mac),expected=Buffer.from(signature(body,actor,key));if(actual.length!==expected.length||!timingSafeEqual(actual,expected))return null;
  const value=JSON.parse(Buffer.from(body,'base64url').toString('utf8'));
  if(value.currency!=='USD'||!Number.isSafeInteger(value.amount)||value.amount<=0||!Number.isFinite(value.at)||value.at>now||value.expires!==value.at+priceLifetimeMs||value.expires<=now)return null;
  return value.url===productTarget(item.url).url&&value.variation===item.variation.trim().replace(/\s+/g,' ')&&value.amount===item.unit_price_minor&&item.currency==='USD'?value:null;
 }catch{return null;}
}
