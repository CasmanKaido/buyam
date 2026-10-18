import type {Breakdown} from './domain.ts';
import {cartSubtotal,type CartItem} from './shopping-cart.ts';
import {serviceFee,validatePricingRules,type PricingRules} from './estimate-pricing.ts';

export function suggestQuotePricing(product:unknown,rules:PricingRules,at:string){
 if(typeof product!=='number'||!Number.isFinite(product)||product<=0||product>1000000||Math.abs(product*100-Math.round(product*100))>0.00001)throw new Error('Enter the verified product total in USD with up to two decimal places.');
 if(!rules.enabled)throw new Error('Pricing rules are paused. Ask the owner to enable them in Rates, or enter verified charges manually.');
 if(Date.parse(rules.fx_valid_until)<=Date.parse(at))throw new Error('The configured exchange rate has expired. Ask the owner to update Rates, or enter a verified rate manually.');
 validatePricingRules(rules,rules.version,at);
 return {product,charges:{usDelivery:rules.us_delivery_usd,customs:rules.customs_usd,localDelivery:rules.local_delivery_usd,service:serviceFee(Math.round(product*100),rules)},fx:rules.fx,version:rules.version,expires_at:rules.fx_valid_until,service_mode:rules.service_mode,service_value:rules.service_value,...(rules.fx_mode==='automatic'?{reference:rules.fx_reference,markup:rules.fx_markup}:{})};
}
export type QuotePricingSuggestion=ReturnType<typeof suggestQuotePricing>;

export function initialQuoteCharges(quote:{breakdown?:Breakdown|null;items?:CartItem[]}):Partial<Breakdown> {
 if(quote.breakdown)return {...quote.breakdown};
 const subtotal=quote.items?cartSubtotal(quote.items):null;
 // Listing prices are a staff-editable preview, never an approved customer total.
 return subtotal===null?{}:{product:subtotal/100};
}
