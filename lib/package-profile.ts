import {createHash} from 'node:crypto';
import {productTarget} from './product-import.ts';
import {calculateShipping,type ShippingSettings,type Measurements} from './shipping.ts';
export const packageLifetimeMs=90*86400000;
export type PackageIdentity={key:string;product_url:string;variation:string};
export type PackageProfile=PackageIdentity&{weight_kg:number;length_cm:number|null;width_cm:number|null;height_cm:number|null;version:number;active:boolean;verified_at:string;expires_at:string;note:string;source_quote:string;source_revision:number;source_line:number;verified_by:string};
export function packageIdentity(item:{url:string;variation:string}):PackageIdentity{
 const product_url=productTarget(item.url).url;
 const variation=item.variation.trim().replace(/\s+/g,' ');
 if(!variation||variation.length>500)throw new Error('Confirm exact item options before saving a reusable package.');
 return {key:createHash('sha256').update(JSON.stringify([product_url,variation])).digest('hex'),product_url,variation};
}
export function reusableMeasurements(profile:PackageProfile|null|undefined,now=Date.now()):Measurements|undefined{
 if(!profile?.active||!Number.isFinite(Date.parse(profile.expires_at))||Date.parse(profile.expires_at)<=now||Date.parse(profile.verified_at)>now)return undefined;
 return {weight_kg:profile.weight_kg,length_cm:profile.length_cm,width_cm:profile.width_cm,height_cm:profile.height_cm,basis:'package'};
}
export function savedPackageShipping(items:{url:string;variation:string;product:string;quantity:number}[],profiles:PackageProfile[],settings:ShippingSettings,at:string){
 const lines=items.map(item=>{const identity=packageIdentity(item);const profile=profiles.find(row=>row.key===identity.key);const measurement=reusableMeasurements(profile,Date.parse(at));if(!measurement)throw new Error('Package review required');return measurement;});
 return calculateShipping(settings,items,lines,at);
}
