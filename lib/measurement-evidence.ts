import {sanitizeMeasurements,type Measurements} from './shipping.ts';
const normalize=(value:string)=>value.replace(/<[^>]*>/g,'').replace(/\s+/g,' ').trim().toLowerCase();
const units:Record<string,number>={kg:1,kilogram:1,kilograms:1,g:0.001,gram:0.001,grams:0.001,lb:0.45359237,lbs:0.45359237,pound:0.45359237,pounds:0.45359237,oz:0.028349523125,ounce:0.028349523125,ounces:0.028349523125,cm:1,centimeter:1,centimeters:1,mm:0.1,millimeter:0.1,millimeters:0.1,in:2.54,inch:2.54,inches:2.54,m:100,meter:100,meters:100};
const weightUnits='kg|kilograms?|g|grams?|lbs?|pounds?|oz|ounces?';
const lengthUnits='cm|centimeters?|mm|millimeters?|inches|inch|in|m|meters?';
// Provider numbers are suggestions. Retain a field only when its quoted source
// occurs in this scraped page and contains matching, explicitly labelled units.
export function evidencedMeasurements(raw:unknown,evidence:unknown,markdown:unknown):Measurements|undefined{
 const candidate=sanitizeMeasurements(raw);
 if(!candidate||candidate.basis==='unknown'||!evidence||typeof evidence!=='object'||typeof markdown!=='string'||markdown.length>800000)return undefined;
 const source=normalize(markdown),result:Measurements={weight_kg:null,length_cm:null,width_cm:null,height_cm:null,basis:candidate.basis};
 const prefix=candidate.basis==='package'?'(?:package|packaged|shipping)':'(?:item|product)';
 for(const field of ['weight_kg','length_cm','width_cm','height_cm'] as const){
  const original=(evidence as Record<string,unknown>)[field];
  if(typeof original!=='string'||original.length<5||original.length>500||candidate[field]===null)continue;
  const quote=normalize(original);
  if(!source.includes(quote))continue;
  const label=field==='weight_kg'?'weight':field.replace('_cm','');
  let amount:number|undefined;
  const scalar=new RegExp(`\\b${prefix}\\s+${label}\\b[^0-9]{0,30}(\\d+(?:\\.\\d+)?)\\s*(${field==='weight_kg'?weightUnits:lengthUnits})\\b`).exec(quote);
  if(scalar)amount=Number(scalar[1])*units[scalar[2]];
  else if(field!=='weight_kg'&&new RegExp(`\\b${prefix}\\s+dimensions\\b`).test(quote)){
   const dimensions=new RegExp(`(\\d+(?:\\.\\d+)?)\\s*[x×]\\s*(\\d+(?:\\.\\d+)?)\\s*[x×]\\s*(\\d+(?:\\.\\d+)?)\\s*(${lengthUnits})\\b`).exec(quote);
   if(dimensions)amount=Number(dimensions[['length_cm','width_cm','height_cm'].indexOf(field)+1])*units[dimensions[4]];
  }
  if(amount!==undefined&&Math.abs(amount-candidate[field]!)<=0.0011)result[field]=Math.round(amount*1000)/1000;
 }
 return [result.weight_kg,result.length_cm,result.width_cm,result.height_cm].some(value=>value!==null)?result:undefined;
}
