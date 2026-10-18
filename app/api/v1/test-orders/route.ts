import {browseRecords} from '../../../../lib/browse-records';
import {pageQuery} from '../../../../lib/record-page';
import {requireCustomer,requireStaff,checkOrigin} from '../../../../lib/auth';
import {isDemo} from '../../../../lib/demo-config';
import {db,failure} from '../../../../lib/server';
import {customerOrder} from '../../../../lib/order-workflow';
import {loadTestOrders,recordTestOperation,testOrderId} from '../../../../lib/test-operations';
const headers={'Cache-Control':'no-store'};
export async function GET(req:Request){try{
 if(isDemo())return Response.json({error:'Use a real account and Paystack test receipt for this workspace.'},{status:404,headers});
 const url=new URL(req.url),staff=url.searchParams.get('scope')==='staff',id=url.searchParams.get('id');
 const actor=staff?await requireStaff(req):await requireCustomer(req);
 if(!id&&url.searchParams.get('paged')==='true')return Response.json(await browseRecords('test_orders',actor.id,staff,pageQuery(url.searchParams)),{headers});
 const rows=await loadTestOrders(staff?null:actor.id,id??undefined);
 if(id&&!rows.length)return Response.json({error:'Test order not found'},{status:404,headers});
 return Response.json(id?rows[0]:rows,{headers});
}catch(e){return failure(e)}}
export async function POST(req:Request){try{
 if(isDemo())return Response.json({error:'Use Paystack test checkout outside the local demo.'},{status:404,headers});
 checkOrigin(req);const input=await req.json();
 if(input.action==='start'){
  const actor=await requireCustomer(req);const order=await db('rpc/start_test_order',{method:'POST',body:JSON.stringify({target_order:testOrderId(input.order),actor:actor.id})});
  return Response.json(customerOrder(order),{headers});
 }
 const customer=input.action==='request_cancellation',actor=customer?await requireCustomer(req):await requireStaff(req);
 const [order]=await loadTestOrders(customer?actor.id:null,testOrderId(input.id));if(!order)return Response.json({error:'Test order not found'},{status:404,headers});
 // Customers receive a redacted projection, but cancellation preserves private records.
 const [full]=customer?await loadTestOrders(null,order.id):[order];
 const next=recordTestOperation(full,input,new Date().toISOString());
 const saved=await db('rpc/commit_test_order',{method:'POST',body:JSON.stringify({target_run:order.id,actor:actor.id,expected_version:input.expectedVersion,operation:input.action,next_document:next})});
 return Response.json(customer?customerOrder(saved):saved,{headers});
}catch(e){return failure(e)}}
