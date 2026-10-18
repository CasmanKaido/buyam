import test from 'node:test';
import assert from 'node:assert/strict';
import {evidencedMeasurements} from '../lib/measurement-evidence.ts';
const packageMeasurements={weight_kg:0.907,length_cm:25.4,width_cm:12.7,height_cm:5.08,basis:'package'};
const weight='Package weight: 2 pounds',dimensions='Package dimensions: 10 x 5 x 2 inches';
const evidence={weight_kg:weight,length_cm:dimensions,width_cm:dimensions,height_cm:dimensions};
test('explicit source measurements convert and must agree with the provider numbers',()=>{
 assert.deepEqual(evidencedMeasurements(packageMeasurements,evidence,`${weight}\n${dimensions}`),packageMeasurements);
 const product=evidencedMeasurements({...packageMeasurements,basis:'product',weight_kg:0.249},{weight_kg:'Item weight: 8.8 ounces'},'**Item weight: 8.8 ounces**');
 assert.equal(product?.weight_kg,0.249);assert.equal(product?.length_cm,null);
});
test('missing, invented, mismatched and wrong-basis evidence cannot authorize measurements',()=>{
 for(const [quotes,source] of [[undefined,`${weight} ${dimensions}`],[evidence,'Listing has no weight or dimensions'],[{weight_kg:'Package weight: 5 kg'},'Package weight: 5 kg'],[{weight_kg:'Item weight: 2 pounds'},'Item weight: 2 pounds'],[{weight_kg:'Package weight: 2 centimeters'},'Package weight: 2 centimeters']])assert.equal(evidencedMeasurements(packageMeasurements,quotes,source),undefined);
 assert.equal(evidencedMeasurements({...packageMeasurements,basis:'unknown'},evidence,`${weight} ${dimensions}`),undefined);
});
test('only corroborated fields survive; a single size never becomes three package dimensions',()=>{
 const partial=evidencedMeasurements(packageMeasurements,{weight_kg:weight,length_cm:'Package length: 10 inches',width_cm:'Size: 5 inches',height_cm:'Package dimensions: 2 inches'},`${weight}\nPackage length: 10 inches\nSize: 5 inches\nPackage dimensions: 2 inches`)!;
 assert.deepEqual(partial,{weight_kg:0.907,length_cm:25.4,width_cm:null,height_cm:null,basis:'package'});
});
