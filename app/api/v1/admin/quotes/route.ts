import {isDemo} from '../../../../../lib/demo-config';
import {browseRecords} from '../../../../../lib/browse-records';
import {pageQuery} from '../../../../../lib/record-page';
import { staffQuotes, staffQuote, approvePending } from '../../../../../lib/quotes';
import { checkOrigin, requireStaff } from '../../../../../lib/auth';
import { failure,hash,token } from '../../../../../lib/server';
export async function GET(req:Request){try{const actor=await requireStaff(req);const params=new URL(req.url).searchParams;return Response.json(params.get('paged')==='true'?await browseRecords('quotes',actor.id,true,pageQuery(params)):await staffQuotes(),{headers:{'Cache-Control':'no-store'}})}catch(e){return failure(e)}}
export async function POST(req:Request){try{
 checkOrigin(req);const actor=await requireStaff(req);const v=await req.json();if(!/^[0-9a-f-]{36}$/.test(v.id))throw new Error('Invalid quotation');
 const existing=await staffQuote(v.id);if(!existing)throw new Error('Quotation not found');
 if(existing.status!=='requested')throw new Error('Only a pending quotation can be approved');
 const origin=process.env.APP_ORIGIN;if(!origin)throw new Error('APP_ORIGIN is not configured');
 const secret=token();
 const expires=new Date(Date.now()+24*60*60*1000).toISOString();
 const rows=await approvePending(v.id,{status:'approved',approved_by:actor.id,breakdown:v.breakdown,fx:Number(v.fx),approved_at:new Date().toISOString(),expires_at:expires,continuation_hash:hash(secret)},v.expectedVersion,v.shipping,secret);
 if(!rows.length)throw new Error('Quotation was already updated');
 return Response.json({approved:true,emailSent:false,emailQueued:!isDemo(),emailWarning:isDemo()?'Sample approval saved. No email is sent.':'Quotation saved. Email is queued; you can also open it from your account.'},{headers:{'Cache-Control':'no-store'}});
}catch(e){return failure(e)}}
