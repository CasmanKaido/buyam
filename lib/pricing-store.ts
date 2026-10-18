import {isDemo} from './demo-config';
import {withDemoStore} from './demo-store';
import {db} from './server';
import {validatePricingRules,type PricingRules} from './estimate-pricing';
import {fetchExchangeRate,markedUpRate} from './exchange-rate';
export async function resolvePricing(rules:PricingRules):Promise<PricingRules>{
 if(rules.fx_mode!=='automatic')return rules;
 const reference=await fetchExchangeRate();return {...rules,fx:markedUpRate(reference,rules.fx_markup),fx_valid_until:reference.valid_until,fx_reference:reference};
}
export async function readPricing():Promise<PricingRules|null>{
 if(isDemo())return withDemoStore(data=>data.pricing_rules??null);
 const [row]=await db('estimate_pricing?id=eq.true&select=document');return row?.document??null;
}
export async function savePricing(actor:string,input:any){
 // Never accept a browser-supplied feed rate, timestamp or effective automatic rate.
 if(input.fx_mode==='automatic'){
  const previous=input.enabled===false?await readPricing():null,reference=previous?.fx_mode==='automatic'?previous.fx_reference:null;
  input=reference?{...input,fx_reference:reference,fx:markedUpRate(reference,input.fx_markup,Date.parse(reference.updated_at)),fx_valid_until:reference.valid_until}:await resolvePricing(input);
 }
 const rules=validatePricingRules(input,(input.expectedVersion??0)+1,new Date().toISOString());
 if(!Number.isInteger(input.expectedVersion)||input.expectedVersion<0)throw new Error('Invalid pricing version');
 if(!isDemo())return db('rpc/save_estimate_pricing',{method:'POST',body:JSON.stringify({actor,expected_version:input.expectedVersion,rules})});
 return withDemoStore(data=>{if((data.pricing_rules?.version??0)!==input.expectedVersion)throw new Error('This record has changed. Refresh before continuing.');data.pricing_rules=rules;(data.pricing_history??=[]).push({actor,rules});return rules;});
}
