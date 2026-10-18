import {randomUUID} from 'node:crypto';
import {requireCustomer,checkOrigin} from '../../../../../lib/auth';
import {isDemo} from '../../../../../lib/demo-config';
import {db,failure} from '../../../../../lib/server';
import {initializePaystack,paystackKey,type PaymentRecord} from '../../../../../lib/paystack';
import {paymentFields,paymentResponse,verifyPayment} from '../../../../../lib/payments';
const headers={'Cache-Control':'no-store'};
export async function GET(req:Request){try{
 if(isDemo())return Response.json({configured:false,payment:null},{headers});
 const user=await requireCustomer(req),order=new URL(req.url).searchParams.get('order');
 if(!order||!/^[a-f0-9-]{36}$/i.test(order))throw new Error('Invalid order');
 const rows=await db(`paystack_test_payments?order_id=eq.${order}&customer_id=eq.${user.id}&select=${paymentFields}&order=created_at.desc&limit=1`);
 return Response.json({configured:Boolean(process.env.PAYSTACK_SECRET_KEY?.startsWith('sk_test_')),payment:rows[0]?paymentResponse(rows[0]):null},{headers});
}catch(e){return failure(e)}}
export async function POST(req:Request){try{
 if(isDemo())return Response.json({error:'Paystack uses real accounts. Demo checkout stays simulated.'},{status:400,headers});
 checkOrigin(req);const user=await requireCustomer(req),input=await req.json();
 if(input.action==='verify')return Response.json(paymentResponse(await verifyPayment(input.reference,user.id)),{headers});
 const key=paystackKey(),origin=process.env.APP_ORIGIN;
 if(!origin)throw new Error('APP_ORIGIN is not configured');
 if(typeof input.order!=='string'||!/^[a-f0-9-]{36}$/i.test(input.order)||!Number.isInteger(input.version)||!Number.isInteger(input.revision))throw new Error('Refresh your order before checkout');
 const result:{payment:PaymentRecord;created:boolean}=await db('rpc/reserve_paystack_test',{method:'POST',body:JSON.stringify({target_order:input.order,actor:user.id,expected_version:input.version,expected_revision:input.revision,new_reference:`buyam-${randomUUID()}`})});
 let payment=result.payment;
 if(['success','review_required'].includes(payment.status))return Response.json(paymentResponse(payment),{headers});
 if(payment.authorization_url&&payment.status==='pending')return Response.json({reference:payment.reference,url:payment.authorization_url,test:true},{headers});
 if(!result.created)throw new Error('Checkout preparation is pending. Check payment status before trying again.');
 try{
  const url=await initializePaystack(payment,new URL(origin).origin,key);
  const [saved]=await db(`paystack_test_payments?reference=eq.${payment.reference}&status=eq.initializing`,{method:'PATCH',body:JSON.stringify({authorization_url:url,status:'pending'})});
  if(!saved)throw new Error('Payment changed. Check its status.');
  return Response.json({reference:payment.reference,url,test:true},{headers});
 }catch(e){
  // The checkout link has not been returned to the browser. Only an untouched
  // initializing row can close; never overwrite a webhook-confirmed receipt.
  await db(`paystack_test_payments?reference=eq.${payment.reference}&status=eq.initializing`,{method:'PATCH',body:JSON.stringify({status:'failed'})}).catch(()=>null);
  throw e;
 }
}catch(e){return failure(e)}}
