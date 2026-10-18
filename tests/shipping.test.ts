import test from 'node:test';
import assert from 'node:assert/strict';
import {calculateShipping,validateShippingSettings,sanitizeMeasurements} from '../lib/shipping.ts';
import {quoteShipping} from '../lib/quote-shipping.ts';
const at='2026-10-16T12:00:00Z';
const settings=validateShippingSettings({rate_usd:10,method:'higher',divisor:5000,increment_kg:0.5},1,at);
const items=[{product:'Headphones',quantity:2},{product:'Case',quantity:1}];
const lines=[{weight_kg:0.8,length_cm:30,width_cm:20,height_cm:10},{weight_kg:0.15,length_cm:10,width_cm:10,height_cm:10}];
test('shipping bills the higher weight rounded per package unit, then quantity',()=>{
 const value=calculateShipping(settings,items,lines,at);assert.equal(value.lines[0].volumetric_kg,1.2);assert.equal(value.lines[0].billable_kg,1.5);assert.equal(value.billable_kg,3.5);assert.equal(value.actual_kg,1.75);assert.equal(value.cost_usd,35);assert.equal(value.volumetric_kg,2.6);
 const actual=calculateShipping({...settings,method:'actual'},items,lines,at);assert.equal(actual.billable_kg,2.5);assert.equal(actual.cost_usd,25);
 const exact=calculateShipping(settings,[items[0]],[{weight_kg:1,length_cm:10,width_cm:10,height_cm:10}],at);assert.equal(exact.billable_kg,2);
 settings.rate_usd=11;assert.equal(value.settings.rate_usd,10);settings.rate_usd=10;
});
test('shipping never treats missing, invalid or partial measurements as free',()=>{
 for(const row of [{...lines[0],weight_kg:0},{...lines[0],weight_kg:NaN},{...lines[0],weight_kg:-1},{weight_kg:1},{...lines[0],height_cm:null}])assert.throws(()=>calculateShipping(settings,[items[0]],[row],at));
 assert.equal(calculateShipping({...settings,method:'actual'},[items[0]],[{weight_kg:0.3}],at).cost_usd,10);
 assert.throws(()=>calculateShipping(settings,items,[],at));
 for(const update of [{rate_usd:0},{rate_usd:1.234},{increment_kg:0},{method:'free'},{divisor:0},{divisor:1.5}])assert.throws(()=>validateShippingSettings({...settings,...update},2,at));
 assert.deepEqual(sanitizeMeasurements({weight_kg:-1,length_cm:20,basis:'invented'}),{weight_kg:null,length_cm:20,width_cm:null,height_cm:null,basis:'unknown'});
});
test('cart quotations require current admin rules and staff confirmation',()=>{
 const input={shipping:{confirmed:true,settings_version:1,lines}};
 assert.throws(()=>quoteShipping({}, {items},input,at));assert.throws(()=>quoteShipping({shipping_settings:settings},{items},{shipping:{...input.shipping,confirmed:false}},at));assert.throws(()=>quoteShipping({shipping_settings:settings},{items},{shipping:{...input.shipping,settings_version:0}},at));
 assert.equal(quoteShipping({shipping_settings:settings},{items},input,at)!.cost_usd,35);assert.equal(quoteShipping({}, {},{},at),undefined);
});
