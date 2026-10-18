import {staffQuote} from '../../../../../lib/quotes';
import {checkOrigin,requireCustomer,requireStaff} from '../../../../../lib/auth';
import {limitedJSON} from '../../../../../lib/request-body';
import {db,failure} from '../../../../../lib/server';
import {isDemo} from '../../../../../lib/demo-config';
import {withDemoStore} from '../../../../../lib/demo-store';
export async function POST(req:Request){
 try{
  checkOrigin(req);const actor=await requireCustomer(req);const input=await limitedJSON(req,1000);
  if(typeof input.id!=='string'||!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(input.id)||!Number.isInteger(input.version))throw new Error('Invalid quotation');
  if(isDemo())withDemoStore(data=>{const q=data.quotes.find(q=>q.id===input.id&&q.customer_id===actor.id);if(!q)throw new Error('Quotation not found');if(q.links_revoked_at)return;if(q.state_version!==input.version)throw new Error('This record has changed. Refresh before continuing.');q.links_revoked_at=new Date().toISOString();q.state_version++;});
  else {const q=await staffQuote(input.id);if(!q)throw new Error('Quotation not found');if(q.customer_id!==actor.id)await requireStaff(req);await db('rpc/revoke_quote_links',{method:'POST',body:JSON.stringify({target_quote:input.id,actor:actor.id,expected_version:input.version})});}
  return Response.json({revoked:true},{headers:{'Cache-Control':'no-store'}});
 }catch(error){return failure(error)}
}
