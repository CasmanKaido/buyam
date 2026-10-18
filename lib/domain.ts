export type Breakdown = { product: number; usDelivery: number; international: number; customs: number; localDelivery: number; service: number };
const chargeKeys=['product','usDelivery','international','customs','localDelivery','service'] as const;
function decimalRatio(value:number) {
 const [mantissa,exponent='0']=String(value).toLowerCase().split('e');
 const [whole,fraction='']=mantissa.split('.');
 const scale=fraction.length-Number(exponent);
 const digits=BigInt(whole+fraction);
 return scale>=0?{numerator:digits,denominator:10n**BigInt(scale)}:{numerator:digits*10n**BigInt(-scale),denominator:1n};
}
function validateCharges(b:Breakdown,fx:number) {
 if(!Number.isFinite(fx)||fx<=0)throw new Error('Exchange rate must be positive');
 if(!b||Object.keys(b).length!==chargeKeys.length||chargeKeys.some(key=>!Number.isFinite(b[key])||b[key]<0))throw new Error('All six charges must be non-negative USD amounts');
}
// Convert decimal snapshots exactly, then distribute rounding kobo by largest
// remainder (ties use the fixed charge order). Historical totals stay unchanged.
export function quoteMoney(b:Breakdown,fx:number,savedTotal?:number):{total:number;rows:Breakdown} {
 validateCharges(b,fx);
 const rate=decimalRatio(fx);
 const parts=chargeKeys.map(key=>{const usd=decimalRatio(b[key]);return {key,numerator:usd.numerator*100n*rate.numerator,denominator:usd.denominator*rate.denominator}});
 const denominator=parts.reduce((max,part)=>part.denominator>max?part.denominator:max,1n);
 const scaled=parts.map((part,index)=>({key:part.key,index,numerator:part.numerator*(denominator/part.denominator)}));
 const sum=scaled.reduce((value,part)=>value+part.numerator,0n);
 const rounded=(sum*2n+denominator)/(denominator*2n);
 if(savedTotal!==undefined&&(!Number.isSafeInteger(savedTotal)||savedTotal<0))throw new Error('Invalid saved total');
 const target=savedTotal===undefined?rounded:BigInt(savedTotal);
 if(target>BigInt(Number.MAX_SAFE_INTEGER))throw new Error('Invalid total');
 const rows=Object.fromEntries(scaled.map(part=>[part.key,Number(part.numerator/denominator)])) as Breakdown;
 const allocated=scaled.reduce((value,part)=>value+part.numerator/denominator,0n);
 const remaining=target-allocated;
 if(remaining<0n||remaining>BigInt(chargeKeys.length))throw new Error('Saved total does not match the quote breakdown');
 const ranked=[...scaled].sort((a,b)=>{const ar=a.numerator%denominator,br=b.numerator%denominator;return ar===br?a.index-b.index:ar>br?-1:1});
 for(let i=0;i<Number(remaining);i++)rows[ranked[i].key]++;
 return {total:Number(target),rows};
}
export function totalNaira(b:Breakdown,fx:number) {
 validateCharges(b,fx);
 for(const key of chargeKeys){const usd=decimalRatio(b[key]),cents=usd.numerator*100n;if(cents%usd.denominator!==0n||cents/usd.denominator>BigInt(Number.MAX_SAFE_INTEGER))throw new Error('Enter USD charges with up to two decimal places');}
 const {total}=quoteMoney(b,fx);
 if(total<=0)throw new Error('Invalid total');
 return total;
}
export function validateProductURL(value: unknown) {
  const url = new URL(String(value).trim());
  const host = url.hostname.toLowerCase();
  if (url.protocol !== 'https:' || url.username || url.password || !(host === 'amazon.com' || host.endsWith('.amazon.com') || host === 'ebay.com' || host.endsWith('.ebay.com'))) throw new Error('For this first version, use an HTTPS Amazon.com or eBay.com link');
  return url;
}
export function validateRequest(v: Record<string, unknown>) {
  const url = validateProductURL(v.url);
  const email = String(v.email || '').trim();
  const product = String(v.product || '').trim();
  const quantity = Number(v.quantity);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length>254) throw new Error('Enter a valid email');
  if (!product || product.length>300 || !Number.isInteger(quantity) || quantity<1 || quantity>100) throw new Error('Enter a product name and quantity from 1 to 100');
  const address = String(v.address || '').trim();
  const variation = String(v.variation || '').trim();
  if (address.length<5 || address.length>1000 || variation.length>500) throw new Error('Check delivery address and variation');
  return { url:url.href,email,product,quantity,address,variation };
}
