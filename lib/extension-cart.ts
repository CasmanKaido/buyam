import { validateCart, type CartItem } from './shopping-cart.ts';
import { productTarget } from './product-import.ts';
export const cartStorageKey = 'buyam-shopping-cart-v1';
export const extensionDraftKey = 'buyam-extension-draft-v1';
export function extensionCart(raw: string): CartItem[] {
  if (!raw || raw.length > 60000) throw new Error('This extension cart could not be read. Return to the extension and try again.');
  let payload;
  try { payload=JSON.parse(raw); } catch { throw new Error('This extension cart is incomplete. Open it again from the extension.'); }
  if (payload?.version!==1) throw new Error('Update the BuyAm extension and send your cart again.');
  const items=validateCart(payload.items);
  for(const item of items)productTarget(item.url);
  return items;
}
export function mergeExtensionCart(existing: CartItem[], incoming: CartItem[]): CartItem[] {
  const next=existing.map(item=>({...item}));
  for(const item of incoming){
    const match=next.find(row=>row.url===item.url&&row.variation===item.variation);
    if(match){match.quantity+=item.quantity;match.unit_price_minor=item.unit_price_minor;match.currency=item.currency;match.image=item.image;match.measurements=item.measurements;}
    else next.push({...item});
  }
  return validateCart(next);
}
