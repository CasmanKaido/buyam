import {quoteMoney,type Breakdown} from './domain.ts';
import {calculateShipping,type ShippingSettings,type ShippingInput} from './shipping.ts';
import {markedUpRate,type ExchangeRate} from './exchange-rate.ts';
export type PricingRules={fx_mode?:'manual'|'automatic';fx_markup?:number;fx_reference?:ExchangeRate;version:number;enabled:boolean;fx:number;fx_valid_until:string;us_delivery_usd:number;customs_usd:number;local_delivery_usd:number;service_mode:'fixed'|'percentage';service_value:number;estimate_minutes:number;updated_at:string};
export function serviceFee(productMinor:number,rules:Pick<PricingRules,'service_mode'|'service_value'>){
 return rules.service_mode==='fixed'?rules.service_value:Number((BigInt(productMinor)*BigInt(Math.round(rules.service_value*100))+5000n)/10000n)/100;
}
function decimal(value:unknown,label:string,max:number,positive=false){if(typeof value!=='number'||!Number.isFinite(value)||value<(positive?0.01:0)||value>max||Math.abs(value*100-Math.round(value*100))>0.00001)throw new Error(`Enter ${label} with up to two decimal places.`);return value;}
export function validatePricingRules(input:any,version:number,at:string):PricingRules{
 if(input.fx_mode!==undefined&&!['manual','automatic'].includes(input.fx_mode))throw new Error('Choose a valid exchange-rate method.');
 const automatic=input.fx_mode==='automatic'?{fx_mode:'automatic' as const,fx_markup:decimal(input.fx_markup,'the extra NGN per USD amount',100000),fx_reference:input.fx_reference as ExchangeRate}:{};
 if(input.fx_mode==='automatic'&&(markedUpRate(input.fx_reference??{},input.fx_markup,input.enabled?Date.parse(at):Date.parse(input.fx_reference?.updated_at))!==input.fx||input.fx_valid_until!==input.fx_reference.valid_until))throw new Error('Use the current reference rate plus your extra NGN amount.');
 if(typeof input?.enabled!=='boolean'||!['fixed','percentage'].includes(input.service_mode))throw new Error('Choose whether estimates are enabled and a service fee method.');
 if(!Number.isInteger(input.estimate_minutes)||input.estimate_minutes<1||input.estimate_minutes>15)throw new Error('Estimate lifetime must be 1–15 minutes.');
 const expiry=typeof input.fx_valid_until==='string'?Date.parse(input.fx_valid_until):NaN;
 if(!Number.isFinite(expiry)||input.enabled&&expiry<=Date.parse(at))throw new Error('Set a future expiry for the exchange rate before enabling estimates.');
 return {...automatic,version,enabled:input.enabled,fx:decimal(input.fx,'the NGN per USD rate',1000000,true),fx_valid_until:new Date(expiry).toISOString(),us_delivery_usd:decimal(input.us_delivery_usd,'the US delivery allowance',100000),customs_usd:decimal(input.customs_usd,'the customs allowance',100000),local_delivery_usd:decimal(input.local_delivery_usd,'the Nigerian delivery allowance',100000),service_mode:input.service_mode,service_value:decimal(input.service_value,'the service fee',input.service_mode==='percentage'?100:100000),estimate_minutes:input.estimate_minutes,updated_at:at};
}
export function calculateEstimate(items:{product:string;quantity:number;unit_price_minor:number|null;currency:string|null}[],packages:ShippingInput[],shipping:ShippingSettings,rules:PricingRules,at:string,priceExpiresAt:string,packageExpiresAt:string){
 validatePricingRules(rules,rules.version,at);
 if(!rules.enabled||Date.parse(rules.fx_valid_until)<=Date.parse(at))throw new Error('Pricing review required');
 if(!items.length||items.some(item=>item.currency!=='USD'||!Number.isSafeInteger(item.unit_price_minor)||item.unit_price_minor!<=0))throw new Error('Price review required');
 const productMinor=items.reduce((n,item)=>n+item.unit_price_minor!*item.quantity,0);
 if(!Number.isSafeInteger(productMinor))throw new Error('Price review required');
 const packageCost=calculateShipping(shipping,items,packages,at);
 const service=serviceFee(productMinor,rules);
 const breakdown:Breakdown={product:productMinor/100,usDelivery:rules.us_delivery_usd,international:packageCost.cost_usd,customs:rules.customs_usd,localDelivery:rules.local_delivery_usd,service};
 const expires_at=new Date(Math.min(Date.parse(at)+rules.estimate_minutes*60000,Date.parse(priceExpiresAt),Date.parse(packageExpiresAt),Date.parse(rules.fx_valid_until))).toISOString();
 if(Date.parse(expires_at)<=Date.parse(at))throw new Error('Estimate inputs expired');
 const money=quoteMoney(breakdown,rules.fx);
 return {status:'estimated' as const,total_minor:money.total,breakdown_minor:money.rows,currency:'NGN' as const,fx:rules.fx,...(rules.fx_mode==='automatic'?{fx_source:rules.fx_reference,fx_markup:rules.fx_markup}:{}),expires_at,pricing_version:rules.version,shipping_version:shipping.version,billable_kg:packageCost.billable_kg};
}
