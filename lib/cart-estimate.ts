import {isDemo} from './demo-config';
import {withDemoStore} from './demo-store';
import {db} from './server';
import {verifyPriceReceipt} from './price-receipt';
import {readPricing,resolvePricing} from './pricing-store';
import {calculateEstimate} from './estimate-pricing';
import {packageIdentity,reusableMeasurements,type PackageProfile} from './package-profile';
import type {CartItem} from './shopping-cart';
import type {ShippingSettings} from './shipping';
export const receiptKey=()=>isDemo()?'buyam-development-only-price-receipt':process.env.SUPABASE_SERVICE_ROLE_KEY??'';
export async function estimateCart(items:CartItem[],actor:string){
 const at=new Date().toISOString(),now=Date.parse(at);let rules=await readPricing();
 const review=(reason:string)=>({status:'review_required' as const,reason});
 if(rules?.enabled&&rules.fx_mode==='automatic')try{rules=await resolvePricing(rules)}catch{return review('The exchange rate needs an update. Try again later or request a staff quotation.');}
 if(!rules?.enabled||Date.parse(rules.fx_valid_until)<=now)return review('Pricing rules need review. Request a quotation for the confirmed delivered price.');
 const receipts=items.map(item=>verifyPriceReceipt(item.price_receipt,item,actor,receiptKey(),now));
 if(receipts.some(item=>!item))return review('One or more item prices or options need checking. Read the listing again or request a quotation.');
 let identities;try{identities=items.map(packageIdentity);}catch{return review('Exact item options need checking before shipping can be estimated.');}
 const shipping:ShippingSettings|null=isDemo()?withDemoStore(data=>data.shipping_settings??null):(await db('workflow_settings?id=eq.true&select=shipping'))[0]?.shipping??null;
 if(!shipping)return review('Shipping rates need review. Request a quotation for the confirmed delivered price.');
 const profiles:PackageProfile[]=isDemo()?withDemoStore(data=>data.package_profiles??[]):await db(`product_packages?key=in.(${[...new Set(identities.map(item=>item.key))].join(',')})&select=*`);
 const matches=identities.map(item=>profiles.find(profile=>profile.key===item.key)),measurements=matches.map(profile=>reusableMeasurements(profile,now));
 if(measurements.some(item=>!item))return review('Package measurements need review for one or more items. You can still request a quotation.');
 try{
  return calculateEstimate(items,measurements.map((value,i)=>({...value!,weight_kg:value!.weight_kg!,quantity:items[i].quantity})),shipping,rules,at,new Date(Math.min(...receipts.map(receipt=>receipt!.expires))).toISOString(),new Date(Math.min(...matches.map(profile=>Date.parse(profile!.expires_at)))).toISOString());
 }catch{return review('Shipping or pricing needs review. Request a quotation for the confirmed delivered price.');}
}
