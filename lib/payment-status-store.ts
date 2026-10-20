import {createClient} from '@supabase/supabase-js';
import {isDemo} from './demo-config';
import {paymentStatusFields,paymentStatusRow,type PaymentStatusQuery,type PaymentStatusRow} from './payment-status';
export async function readPaymentStatus(query:PaymentStatusQuery){
 const updated_at=new Date().toISOString();
 if(isDemo())return {rows:[] as PaymentStatusRow[],total:0,pages:1,page:1,updated_at,demo:true};
 const url=process.env.SUPABASE_URL||process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.SUPABASE_SERVICE_ROLE_KEY;
 if(!url||!key)throw new Error('Database is not configured');
 const client=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false},global:{fetch:(input,init)=>fetch(input,{...init,cache:'no-store',signal:AbortSignal.timeout(10000)})}});
 const scope=(request:any)=>{
  if(query.order)request=request.eq('order_id',query.order);
  if(query.status==='pending')request=request.in('status',['initializing','pending']).eq('recheck_stopped',false);
  else if(query.status==='needs_review')request=request.or('status.eq.review_required,and(status.in.(initializing,pending),recheck_stopped.eq.true)');
  else if(query.status!=='all')request=request.eq('status',query.status);
  return request;
 };
 const count=await scope(client.from('paystack_test_payments').select('reference',{head:true,count:'exact'}));
 if(count.error||count.count===null)throw new Error('Payment status could not be loaded.');
 const total:number=count.count,pages=Math.max(1,Math.ceil(total/25)),page=Math.min(query.page,pages);
 const result=total?await scope(client.from('paystack_test_payments').select(paymentStatusFields)).order('created_at',{ascending:false}).order('reference',{ascending:false}).range((page-1)*25,page*25-1):{data:[],error:null};
 if(result.error)throw new Error('Payment status could not be loaded.');
 return {rows:(result.data as PaymentStatusRow[]).map(paymentStatusRow),total,pages,page,updated_at,demo:false};
}
