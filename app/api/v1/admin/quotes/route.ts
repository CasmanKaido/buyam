import { totalNaira } from '../../../../../lib/domain';
import { db,admin,failure,hash,token,queueMail } from '../../../../../lib/server';
export async function GET(req:Request){try{admin(req);return Response.json(await db('quotes?select=id,product,email,url,quantity,variation,address,status,created_at,total_minor,tracking,note&order=created_at.desc&limit=100'),{headers:{'Cache-Control':'no-store'}})}catch(e){return failure(e)}}
export async function POST(req:Request){try{
 admin(req);const v=await req.json();if(!/^[0-9a-f-]{36}$/.test(v.id))throw new Error('Invalid quotation');
 const [existing]=await db(`quotes?id=eq.${v.id}&select=*`);if(!existing)throw new Error('Quotation not found');
 if(existing.status!=='requested')throw new Error('Only a pending quotation can be approved');
 const origin=process.env.APP_ORIGIN;if(!origin)throw new Error('APP_ORIGIN is not configured');
 const total=totalNaira(v.breakdown,Number(v.fx));const secret=token();
 const expires=new Date(Date.now()+24*60*60*1000).toISOString();
 const rows=await db(`quotes?id=eq.${v.id}&status=eq.requested`,{method:'PATCH',body:JSON.stringify({status:'approved',breakdown:v.breakdown,fx:Number(v.fx),total_minor:total,approved_at:new Date().toISOString(),expires_at:expires,continuation_hash:hash(secret)})});
 if(!rows.length)throw new Error('Quotation was already updated');
 const link=`${origin}/quote/${v.id}#${secret}`;
 let emailSent=false;try{emailSent=await queueMail(v.id,existing.email,'Your BuyAm quotation is ready',`Your quotation is ready. Review the breakdown and expiry before accepting: ${link}`)}catch{}
 return Response.json({approved:true,emailSent,emailWarning:emailSent?null:'Email not delivered. Check email configuration and outbox.'});
}catch(e){return failure(e)}}
