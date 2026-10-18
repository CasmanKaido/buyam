import { createHmac, timingSafeEqual } from 'node:crypto';

export type PaymentRecord = {
  reference:string; order_id:string; customer_id:string; quote_revision:number;
  amount_minor:number; currency:'NGN'; email:string;
  status:'initializing'|'pending'|'success'|'failed'|'review_required';
  authorization_url:string|null; provider_id:string|null; verified_at:string|null;
  created_at:string; provider_status:string|null;
};
export type PaymentProof = {reference:string;amount:number;currency:string;domain:string;status:string;id:string;email:string;paid_at:string|null};
export function paystackKey(value=process.env.PAYSTACK_SECRET_KEY) {
  if(!value)throw new Error('Paystack is not configured');
  if(!/^sk_test_[A-Za-z0-9_-]+$/.test(value))throw new Error('Only Paystack test keys are enabled. Live payments are disabled.');
  return value;
}
export function checkoutUrl(value:unknown):string {
  if(typeof value!=='string')throw new Error('Paystack returned an invalid checkout link');
  const url=new URL(value);
  if(url.protocol!=='https:'||url.hostname!=='checkout.paystack.com'||url.username||url.password||url.port)throw new Error('Paystack returned an invalid checkout link');
  return url.href;
}
export function webhookSignature(raw:Uint8Array,signature:string|null,key:string) {
  if(!signature||!/^[a-f0-9]{128}$/i.test(signature))return false;
  return timingSafeEqual(createHmac('sha512',key).update(raw).digest(),Buffer.from(signature,'hex'));
}
export function paymentProof(value:any):PaymentProof {
  if(!value||typeof value.reference!=='string'||!/^buyam-[a-f0-9-]{36}$/.test(value.reference)||!Number.isSafeInteger(value.amount)||value.amount<=0||typeof value.currency!=='string'||value.domain!=='test'||typeof value.status!=='string'||!['string','number'].includes(typeof value.id)||!String(value.id)||typeof value.customer?.email!=='string')throw new Error('Paystack verification returned an invalid test result');
  return {reference:value.reference,amount:value.amount,currency:value.currency,domain:value.domain,status:value.status,id:String(value.id),email:value.customer.email.toLowerCase(),paid_at:typeof value.paid_at==='string'&&Number.isFinite(Date.parse(value.paid_at))?value.paid_at:null};
}
async function request(path:string,key:string,init:RequestInit={},transport:typeof fetch=fetch) {
  let response:Response;
  try{response=await transport(`https://api.paystack.co/${path}`,{...init,headers:{Authorization:`Bearer ${key}`,'Content-Type':'application/json'},cache:'no-store',redirect:'error',signal:AbortSignal.timeout(10000)})}
  catch{throw new Error('Paystack could not be reached. Check payment status before trying again.');}
  const result=await response.json().catch(()=>null);
  if(!response.ok||result?.status!==true)throw new Error('Paystack could not complete the request. Check payment status before trying again.');
  return result.data;
}
export async function initializePaystack(payment:PaymentRecord,origin:string,key:string,transport:typeof fetch=fetch) {
  const data=await request('transaction/initialize',key,{method:'POST',body:JSON.stringify({reference:payment.reference,email:payment.email,amount:String(payment.amount_minor),currency:payment.currency,callback_url:`${origin}/payments/paystack/return?order=${payment.order_id}`})},transport);
  if(data?.reference!==payment.reference)throw new Error('Paystack returned a different payment reference');
  return checkoutUrl(data.authorization_url);
}
export async function verifyPaystack(reference:string,key:string,transport:typeof fetch=fetch) {
  if(!/^buyam-[a-f0-9-]{36}$/.test(reference))throw new Error('Invalid payment reference');
  const proof=paymentProof(await request(`transaction/verify/${encodeURIComponent(reference)}`,key,{},transport));
  if(proof.reference!==reference)throw new Error('Paystack returned a different payment reference');
  return proof;
}
