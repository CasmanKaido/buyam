import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
export const hash = (s:string) => createHash('sha256').update(s).digest('hex');
export const token = () => randomBytes(32).toString('hex');
export function admin(req: Request) {
  const expected = process.env.ADMIN_API_KEY || '';
  const actual = (req.headers.get('authorization') || '').replace(/^Bearer /,'');
  if (expected.length<32 || !timingSafeEqual(Buffer.from(hash(actual)),Buffer.from(hash(expected)))) throw new Error('Unauthorized');
}
export async function db(path: string, init: RequestInit={}) {
  const base = process.env.SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!base || !key) throw new Error('Database is not configured');
  const res = await fetch(`${base}/rest/v1/${path}`,{...init,headers:{apikey:key,Authorization:`Bearer ${key}`,'Content-Type':'application/json',Prefer:'return=representation',...init.headers},cache:'no-store'});
  if(!res.ok) throw new Error('Database operation failed');
  return res.status===204?null:res.json();
}
export function failure(e:unknown) {
  const message=e instanceof Error?e.message:'Request failed';
  const status=message==='Unauthorized'?401:message.includes('not configured')?503:message==='Database operation failed'?503:400;
  return Response.json({error:message},{status,headers:{'Cache-Control':'no-store'}});
}
export async function queueMail(quoteId:string,email:string,subject:string,text:string) {
  // Persist before attempting delivery. Unsent entries remain visible to staff for retry.
  const [mail]=await db('email_outbox',{method:'POST',body:JSON.stringify({quote_id:quoteId,recipient:email,subject,body:text})});
  if(!process.env.RESEND_API_KEY || !process.env.EMAIL_FROM) return false;
  try {
    const r=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:`Bearer ${process.env.RESEND_API_KEY}`,'Content-Type':'application/json','Idempotency-Key':mail.id},body:JSON.stringify({from:process.env.EMAIL_FROM,to:email,subject,text})});
    if(!r.ok)return false;
    await db(`email_outbox?id=eq.${mail.id}`,{method:'PATCH',body:JSON.stringify({sent_at:new Date().toISOString()})});return true;
  }catch{return false}
}
