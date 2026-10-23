import {randomUUID} from 'node:crypto';
import {db} from './server';
import {paystackKey} from './paystack';
import {createPaystackRefund,discoverPaystackRefund,fetchPaystackRefund,type RefundIdentity,type RefundStatus} from './paystack-refund';
export type RefundRecord=RefundIdentity&{run_id:string;customer_id:string;actor_id:string;provider_id:string|null;status:RefundStatus|'uncertain';version:number;created_at:string;checked_at:string|null};
const timeout=()=>AbortSignal.timeout(10000);
export function refundResponse(row:RefundRecord){
 const {id,run_id,payment_reference,amount_minor,currency,status,created_at,checked_at}=row;
 return {id,run_id,payment_reference,amount_minor,currency,status,created_at,checked_at,test:true};
}
async function finish(row:RefundRecord,proof:Awaited<ReturnType<typeof createPaystackRefund>>){
 return await db('rpc/finish_paystack_test_refund',{method:'POST',body:JSON.stringify({target_refund:row.id,expected_version:row.version,proof}),signal:timeout()}) as RefundRecord;
}
export async function startTestRefund(run:string,actor:string){
 const key=paystackKey();
 const reserved:{refund:RefundRecord;created:boolean}=await db('rpc/reserve_paystack_test_refund',{method:'POST',body:JSON.stringify({target_run:run,actor,new_id:randomUUID()}),signal:timeout()});
 if(!reserved.created)return reserved.refund;
 // Reservation is already 'uncertain'. Every failure, including persistence after success,
 // leaves a durable stop: subsequent calls can only inspect provider status.
 return finish(reserved.refund,await createPaystackRefund(reserved.refund,key));
}
export async function checkTestRefund(id:string){
 const [row]:RefundRecord[]=await db(`paystack_test_refunds?id=eq.${id}&select=*`,{signal:timeout()});
 if(!row)throw new Error('Refund not found');
 if(row.status==='processed')return row;
 const key=paystackKey();
 const proof=row.provider_id?await fetchPaystackRefund(row,row.provider_id,key):await discoverPaystackRefund(row,key);
 return proof?finish(row,proof):row;
}
export async function refundControlsFor(references:string[]){
 const safe=references.filter(value=>/^buyam-[a-f0-9-]{36}$/.test(value));
 if(!safe.length)return [];
 const filter=`payment_reference=in.(${safe.join(',')})`;
 const [runs,refunds]:[{id:string;payment_reference:string;document:{stage:string;refund?:{status:string}}}[],RefundRecord[]]=await Promise.all([
  db(`test_order_runs?${filter}&select=id,payment_reference,document&limit=25`,{signal:timeout()}),
  db(`paystack_test_refunds?${filter}&select=*&limit=25`,{signal:timeout()})
 ]);
 return runs.flatMap(run=>{
  const refund=refunds.find(row=>row.run_id===run.id);
  return refund||(run.document.stage==='cancelled'&&run.document.refund?.status==='pending')?[{run:run.id,reference:run.payment_reference,refund:refund?refundResponse(refund):null}]:[];
 });
}
