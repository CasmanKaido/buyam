import {isDemo} from '../../../../../../lib/demo-config';
import {paystackKey,webhookSignature} from '../../../../../../lib/paystack';
import {db,failure} from '../../../../../../lib/server';
import {verifyPayment} from '../../../../../../lib/payments';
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
 if(event.event!=='charge.success'||typeof reference!=='string'||!/^buyam-[a-f0-9-]{36}$/.test(reference))return new Response(null,{status:200});
 const rows=await db(`paystack_test_payments?reference=eq.${reference}&select=reference`);
 if(rows.length)await verifyPayment(reference);
 return new Response(null,{status:200});
}catch(e){return failure(e)}}
