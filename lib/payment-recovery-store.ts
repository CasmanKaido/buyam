import {db} from './server';
import {verifyPayment} from './payments';
import {paystackKey} from './paystack';
import {reconcilePayments} from './payment-reconciliation';

export async function recoverPayments(){
 paystackKey();
 return reconcilePayments({
  claim:()=>db('rpc/claim_paystack_rechecks',{method:'POST',body:JSON.stringify({batch_size:3}),signal:AbortSignal.timeout(10000)}),
  verify:reference=>verifyPayment(reference),
  settle:(claim,result)=>db('rpc/settle_paystack_recheck',{method:'POST',body:JSON.stringify({target_reference:claim.reference,lease:claim.lease,result}),signal:AbortSignal.timeout(10000)}),
 });
}
