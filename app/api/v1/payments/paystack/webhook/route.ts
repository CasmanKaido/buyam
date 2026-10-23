import {isDemo} from '../../../../../../lib/demo-config';
import {paystackKey,webhookSignature} from '../../../../../../lib/paystack';
import {db,failure} from '../../../../../../lib/server';
import {verifyPayment} from '../../../../../../lib/payments';
import {checkTestRefund} from '../../../../../../lib/refunds';
export const runtime='nodejs';
export async function POST(req:Request){try{
 if(isDemo())return new Response(null,{status:404});
 const key=paystackKey();
 if(Number(req.headers.get('content-length')??0)>65536)return new Response(null,{status:413});
 const reader=req.body?.getReader();if(!reader)return new Response(null,{status:400});
 const chunks:Uint8Array[]=[];let size=0;
 while(true){const chunk=await reader.read();if(chunk.done)break;size+=chunk.value.length;if(size>65536){await reader.cancel();return new Response(null,{status:413})}chunks.push(chunk.value)}
 const raw=Buffer.concat(chunks);
 if(!webhookSignature(raw,req.headers.get('x-paystack-signature'),key))return new Response(null,{status:401});
 const event=JSON.parse(raw.toString('utf8')),reference=event?.data?.reference;
 if(['refund.pending','refund.processing','refund.needs-attention','refund.failed','refund.processed'].includes(event.event)){
  const transaction=event?.data?.transaction_reference;
  if(event?.data?.domain!=='test'||typeof transaction!=='string'||!/^buyam-[a-f0-9-]{36}$/.test(transaction))return new Response(null,{status:200});
  const rows=await db(`paystack_test_refunds?payment_reference=eq.${transaction}&select=id&limit=1`,{signal:AbortSignal.timeout(10000)});
  // Webhooks are wake-ups only. Never persist an event's asserted refund state.
  if(rows.length)await checkTestRefund(rows[0].id);
  return new Response(null,{status:200});
 }
 if(event.event!=='charge.success'||typeof reference!=='string'||!/^buyam-[a-f0-9-]{36}$/.test(reference))return new Response(null,{status:200});
 const rows=await db(`paystack_test_payments?reference=eq.${reference}&select=reference`);
 if(rows.length)await verifyPayment(reference);
 return new Response(null,{status:200});
}catch(e){return failure(e)}}
