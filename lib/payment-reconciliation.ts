import {timingSafeEqual} from 'node:crypto';

export type RecheckClaim={reference:string;lease:string};
export type RecheckDependencies={
 claim:()=>Promise<RecheckClaim[]>;
 verify:(reference:string)=>Promise<unknown>;
 settle:(claim:RecheckClaim,result:'verified'|'provider_unavailable')=>Promise<boolean>;
};
export function cronAuthorized(header:string|null,secret:string|undefined){
 if(!secret||secret.length<32||!header)return false;
 const actual=Buffer.from(header),expected=Buffer.from(`Bearer ${secret}`);
 return actual.length===expected.length&&timingSafeEqual(actual,expected);
}
export async function reconcilePayments(dependencies:RecheckDependencies){
 const claims=await dependencies.claim();
 // Keep one invocation within the route's time budget even if the adapter errs.
 if(claims.length>3)throw new Error('Invalid payment recovery batch');
 const summary={claimed:claims.length,checked:0,unavailable:0,lease_lost:0};
 for(const claim of claims){
  let result:'verified'|'provider_unavailable'='verified';
  try{await dependencies.verify(claim.reference);summary.checked++}
  catch{result='provider_unavailable';summary.unavailable++}
  if(!await dependencies.settle(claim,result))summary.lease_lost++;
 }
 return summary;
}
