export type Measurements={weight_kg:number|null;length_cm:number|null;width_cm:number|null;height_cm:number|null;basis:'package'|'product'|'unknown'};
export type ShippingSettings={version:number;rate_usd:number;method:'actual'|'higher';divisor:number;increment_kg:number;updated_at:string};
export type ShippingInput={quantity:number;weight_kg:number;length_cm?:number|null;width_cm?:number|null;height_cm?:number|null};
export type ShippingSnapshot={settings:ShippingSettings;lines:(ShippingInput&{product:string;volumetric_kg:number|null;billable_kg:number})[];actual_kg:number;volumetric_kg:number|null;billable_kg:number;cost_usd:number;confirmed_at:string};
function positive(value:unknown,label:string,max:number){if(typeof value!=='number'||!Number.isFinite(value)||value<=0||value>max)throw new Error(`${label} must be greater than zero and no more than ${max}.`);return value}
export function validateShippingSettings(value:any,version:number,at:string):ShippingSettings{
 const rate=positive(value?.rate_usd,'Rate per kg (USD)',10000);if(Math.abs(rate*100-Math.round(rate*100))>0.00001)throw new Error('Enter the rate with up to two decimal places.');
 if(!['actual','higher'].includes(value.method))throw new Error('Choose a shipping weight method.');
 if(![0.1,0.5,1].includes(value.increment_kg))throw new Error('Choose a billing increment of 0.1, 0.5 or 1 kg.');
 if(!Number.isInteger(value.divisor))throw new Error('Use a whole-number volumetric divisor.');
 return {version,rate_usd:rate,method:value.method,divisor:positive(value.divisor,'Volumetric divisor',20000),increment_kg:value.increment_kg,updated_at:at};
}
export function sanitizeMeasurements(value:any):Measurements|undefined{
 if(!value||typeof value!=='object')return undefined;
 const safe=(x:unknown,max:number)=>typeof x==='number'&&Number.isFinite(x)&&x>0&&x<=max?x:null;
 return {weight_kg:safe(value.weight_kg,1000),length_cm:safe(value.length_cm,1000),width_cm:safe(value.width_cm,1000),height_cm:safe(value.height_cm,1000),basis:['package','product'].includes(value.basis)?value.basis:'unknown'};
}
export function calculateShipping(settings:ShippingSettings,items:{product:string;quantity:number}[],input:unknown,at:string):ShippingSnapshot{
 validateShippingSettings(settings,settings.version,settings.updated_at);
 if(!Array.isArray(input)||input.length!==items.length||!items.length)throw new Error('Confirm package measurements for every cart line.');
 const lines=items.map((item,index)=>{
  const raw=input[index];if(!Number.isInteger(item.quantity)||item.quantity<1||item.quantity>100)throw new Error('Invalid shipping quantity.');
  const weight=positive(raw?.weight_kg,'Package weight per unit (kg)',1000);
  const dimension=(name:string)=>raw?.[name]===null||raw?.[name]===undefined||raw?.[name]===''?null:positive(raw[name],'Package dimension (cm)',1000);
  const length=dimension('length_cm'),width=dimension('width_cm'),height=dimension('height_cm');
  const complete=length!==null&&width!==null&&height!==null;
  if(settings.method==='higher'&&!complete)throw new Error('Length, width and height are required for volumetric shipping.');
  if(!complete&&[length,width,height].some(x=>x!==null))throw new Error('Enter all three package dimensions or leave all three blank.');
  const volumetric=complete?length*width*height/settings.divisor:null;
  const rawBillable=settings.method==='higher'?Math.max(weight,volumetric!):weight;
  const billable=Math.ceil((rawBillable-1e-9)/settings.increment_kg)*settings.increment_kg;
  return {product:item.product,quantity:item.quantity,weight_kg:weight,length_cm:length,width_cm:width,height_cm:height,volumetric_kg:volumetric,billable_kg:Math.round(billable*1000)/1000};
 });
 const sum=(fn:(line:typeof lines[number])=>number)=>Math.round(lines.reduce((total,line)=>total+fn(line)*line.quantity,0)*1000)/1000;
 const billable=sum(line=>line.billable_kg);
 return {settings:structuredClone(settings),lines,actual_kg:sum(line=>line.weight_kg),volumetric_kg:lines.every(line=>line.volumetric_kg!==null)?sum(line=>line.volumetric_kg!):null,billable_kg:billable,cost_usd:Math.round(billable*settings.rate_usd*100)/100,confirmed_at:at};
}
