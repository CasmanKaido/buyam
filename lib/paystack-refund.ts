import {paystackKey} from './paystack.ts';

export type RefundStatus='pending'|'processing'|'needs-attention'|'failed'|'processed';
export type RefundIdentity={id:string;payment_reference:string;transaction_id:string;amount_minor:number;currency:'NGN'};
export type RefundProof={id:string;transaction_id:string;amount:number;currency:'NGN';domain:'test';status:RefundStatus;merchant_note:string};
const states=new Set(['pending','processing','needs-attention','failed','processed']);
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
function providerId(value:unknown){
 if(typeof value==='number'&&Number.isSafeInteger(value)&&value>0)return String(value);
 if(typeof value==='string'&&/^[1-9][0-9]{0,19}$/.test(value))return value;
 throw new Error('Invalid Paystack refund identity');
}
export function refundNote(id:string){if(!uuid.test(id))throw new Error('Invalid refund request');return `BuyAm TEST refund ${id}`;}
function identity(value:RefundIdentity){
 refundNote(value.id);providerId(value.transaction_id);
 if(!/^buyam-[a-f0-9-]{36}$/.test(value.payment_reference)||!Number.isSafeInteger(value.amount_minor)||value.amount_minor<=0||value.currency!=='NGN')throw new Error('Invalid refund request');
}
export function refundProof(value:any,expected:RefundIdentity):RefundProof{
 identity(expected);
 const transaction=typeof value?.transaction==='object'?value.transaction?.id:value?.transaction;
 if(!value||value.domain!=='test'||value.currency!==expected.currency||value.amount!==expected.amount_minor||!states.has(value.status)||value.merchant_note!==refundNote(expected.id)||providerId(transaction)!==expected.transaction_id)throw new Error('Paystack refund does not match the saved TEST request');
 if(typeof value.transaction==='object'&&(value.transaction.domain!=='test'||value.transaction.reference!==expected.payment_reference))throw new Error('Paystack refund does not match the saved TEST transaction');
 return {id:providerId(value.id),transaction_id:expected.transaction_id,amount:value.amount,currency:'NGN',domain:'test',status:value.status,merchant_note:value.merchant_note};
}
async function request(path:string,key:string,init:RequestInit,transport:typeof fetch){
 paystackKey(key);
 try{
  const response=await transport(`https://api.paystack.co/${path}`,{...init,headers:{Authorization:`Bearer ${key}`,'Content-Type':'application/json'},cache:'no-store',redirect:'error',signal:AbortSignal.timeout(10000)});
  const result=await response.json();if(!response.ok||result?.status!==true)throw new Error();return result;
 }catch{throw new Error('Paystack refund could not be confirmed. Check its status before taking further action.');}
}
// Caller MUST durably reserve this request first. This POST is deliberately never retried.
export async function createPaystackRefund(saved:RefundIdentity,key:string,transport:typeof fetch=fetch){
 identity(saved);
 const result=await request('refund',key,{method:'POST',body:JSON.stringify({transaction:saved.payment_reference,amount:saved.amount_minor,currency:saved.currency,merchant_note:refundNote(saved.id)})},transport);
 return refundProof(result.data,saved);
}
export async function fetchPaystackRefund(saved:RefundIdentity,provider:string,key:string,transport:typeof fetch=fetch){
 identity(saved);const id=providerId(provider);
 const proof=refundProof((await request(`refund/${id}`,key,{},transport)).data,saved);
 if(proof.id!==id)throw new Error('Paystack returned a different refund');return proof;
}
// A missing response cannot justify another POST. Search only, matching our durable operation ID.
export async function discoverPaystackRefund(saved:RefundIdentity,key:string,transport:typeof fetch=fetch){
 identity(saved);
 const query=new URLSearchParams({transaction:saved.transaction_id,currency:saved.currency,perPage:'100',page:'1'});
 const result=await request(`refund?${query}`,key,{},transport);
 if(!Array.isArray(result.data)||result.data.length>100)throw new Error('Paystack refund lookup needs manual review');
 const matches=result.data.filter((row:any)=>row?.merchant_note===refundNote(saved.id));
 if(matches.length>1)throw new Error('Paystack refund lookup needs manual review');
 return matches.length===1?refundProof(matches[0],saved):null;
}
