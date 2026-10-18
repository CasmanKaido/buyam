import type {Breakdown} from './domain.ts';
import {cartSubtotal,type CartItem} from './shopping-cart.ts';

export function initialQuoteCharges(quote:{breakdown?:Breakdown|null;items?:CartItem[]}):Partial<Breakdown> {
 if(quote.breakdown)return {...quote.breakdown};
 const subtotal=quote.items?cartSubtotal(quote.items):null;
 // Listing prices are a staff-editable preview, never an approved customer total.
 return subtotal===null?{}:{product:subtotal/100};
}
