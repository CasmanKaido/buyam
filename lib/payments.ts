import { db } from './server';
import { paystackKey, verifyPaystack, type PaymentRecord } from './paystack';
export const paymentFields='reference,order_id,quote_revision,amount_minor,currency,status,verified_at,created_at';
export async function verifyPayment(reference:string,customerId?:string) {
  if(!/^buyam-[a-f0-9-]{36}$/.test(reference))throw new Error('Invalid payment reference');
  const [payment]:PaymentRecord[]=await db(`paystack_test_payments?reference=eq.${reference}${customerId?`&customer_id=eq.${customerId}`:''}&select=*`,{signal:AbortSignal.timeout(10000)});
  if(!payment)throw new Error('Payment not found');
  if(['success','review_required'].includes(payment.status))return payment;
  const proof=await verifyPaystack(reference,paystackKey());
  return await db('rpc/finish_paystack_test',{method:'POST',body:JSON.stringify({proof}),signal:AbortSignal.timeout(10000)}) as PaymentRecord;
}
export function paymentResponse(payment:PaymentRecord) {
  const {reference,order_id,quote_revision,amount_minor,currency,status,verified_at}=payment;
  return {reference,order_id,quote_revision,amount_minor,currency,status,verified_at,test:true};
}
