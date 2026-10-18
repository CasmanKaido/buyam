import test from 'node:test';
import assert from 'node:assert/strict';
import {packageIdentity,reusableMeasurements,savedPackageShipping,type PackageProfile} from '../lib/package-profile.ts';
const item={url:'https://www.amazon.com/dp/B0BUYAM001',variation:'Black · Standard',product:'Synthetic fan',quantity:2};
const profile:PackageProfile={...packageIdentity(item),weight_kg:1.2,length_cm:30,width_cm:20,height_cm:10,version:1,active:true,verified_at:'2026-10-18T00:00:00Z',expires_at:'2027-01-16T00:00:00Z',note:'Measured standard boxed unit',verified_by:'synthetic-staff',source_quote:'synthetic-quote',source_revision:1,source_line:0};
const settings={version:1,rate_usd:10,method:'higher' as const,divisor:5000,increment_kg:0.5,updated_at:'2026-10-18T00:00:00Z'};
test('package identity discards tracking but never merges different item options or selected variants',()=>{
 assert.equal(packageIdentity({...item,url:item.url+'?utm_source=tracking',variation:' Black  · Standard '}).key,profile.key);
 assert.notEqual(packageIdentity({...item,variation:'black · Standard'}).key,profile.key);
 assert.notEqual(packageIdentity({...item,variation:'Black · Pack of 2'}).key,profile.key);
 assert.notEqual(packageIdentity({...item,url:'https://www.ebay.com/itm/123456789012?var=1'}).key,packageIdentity({...item,url:'https://www.ebay.com/itm/123456789012?var=2'}).key);
 assert.throws(()=>packageIdentity({...item,variation:''}));assert.throws(()=>packageIdentity({...item,url:'https://example.com/product'}));
});
test('inactive, expired and future-verified packages cannot be reused',()=>{
 assert.equal(reusableMeasurements(profile,Date.parse('2026-10-19'))?.basis,'package');
 assert.equal(reusableMeasurements({...profile,active:false},Date.parse('2026-10-19')),undefined);
 assert.equal(reusableMeasurements(profile,Date.parse(profile.expires_at)),undefined);
 assert.equal(reusableMeasurements(profile,Date.parse('2026-10-17')),undefined);
});
test('saved measurements use current kg rates, quantity, rounding and volumetric rules',()=>{
 assert.equal(savedPackageShipping([item],[profile],settings,'2026-10-19').cost_usd,30);
 assert.equal(savedPackageShipping([item],[profile],{...settings,version:2,rate_usd:12},'2026-10-19').cost_usd,36);
 assert.throws(()=>savedPackageShipping([{...item,variation:'White'}],[profile],settings,'2026-10-19'),/review required/);
 assert.throws(()=>savedPackageShipping([item],[{...profile,length_cm:null,width_cm:null,height_cm:null}],settings,'2026-10-19'),/required/);
 assert.equal(savedPackageShipping([item],[{...profile,length_cm:null,width_cm:null,height_cm:null}],{...settings,method:'actual'},'2026-10-19').cost_usd,30);
});
