import { requireCustomer, checkOrigin } from '../../../../lib/auth';
import { withWorkflowStore } from '../../../../lib/workflow-store';
import { customerInbox, setInboxRead } from '../../../../lib/customer-inbox';
import { failure } from '../../../../lib/server';
export async function GET(req:Request){
 try{const user=await requireCustomer(req);return Response.json(await withWorkflowStore({customerId:user.id},data=>customerInbox(data,user.id)),{headers:{'Cache-Control':'no-store'}})}catch(e){return failure(e)}
}
export async function POST(req:Request){
 try{checkOrigin(req);const user=await requireCustomer(req),input=await req.json();
  const items=await withWorkflowStore({customerId:user.id},data=>{setInboxRead(data,user.id,input.ids,input.read);return customerInbox(data,user.id)});
  return Response.json(items,{headers:{'Cache-Control':'no-store'}});
 }catch(e){return failure(e)}
}
