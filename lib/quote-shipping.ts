import { calculateShipping, type ShippingSettings } from './shipping.ts';
export function quoteShipping(data:{shipping_settings?:ShippingSettings},q:{items?:{product:string;quantity:number}[]},input:any,at:string){
 if(!q.items?.length){if(input.shipping)throw new Error('Weight-based shipping requires cart line items.');return undefined}
 if(!data.shipping_settings)throw new Error('Set the shipping rate in admin before issuing a cart quotation.');
 if(input.shipping?.confirmed!==true)throw new Error('Confirm each package measurement before issuing the quotation.');
 if(input.shipping.settings_version!==data.shipping_settings.version)throw new Error('Shipping settings changed. Refresh before preparing this quotation.');
 return calculateShipping(data.shipping_settings,q.items,input.shipping.lines,at);
}
