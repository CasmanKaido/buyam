import {UsageLimitError} from './usage-policy';
import { isDemo } from './demo-config';
import { createHash, randomBytes } from 'node:crypto';
export const hash = (s:string) => createHash('sha256').update(s).digest('hex');
export const token = () => randomBytes(32).toString('hex');
export async function db(path: string, init: RequestInit={}) {
  if (isDemo()) throw new Error('Live database access is disabled in demo mode');
  const base = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL), key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!base || !key) throw new Error('Database is not configured');
  const res = await fetch(`${base}/rest/v1/${path}`,{...init,headers:{apikey:key,Authorization:`Bearer ${key}`,'Content-Type':'application/json',Prefer:'return=representation',...init.headers},cache:'no-store'});
  if(!res.ok) {
    const error = await res.json().catch(() => null);
    if (res.status === 409 || ['40001', '23505'].includes(error?.code)) throw new Error('This record has changed. Refresh before continuing.');
    throw new Error('Database operation failed');
  }
  return res.status===204?null:res.json();
}
export function failure(e:unknown) {
  if(e instanceof UsageLimitError)return Response.json({error:e.message},{status:429,headers:{'Retry-After':String(e.retryAfter),'Cache-Control':'no-store'}});
  const message=e instanceof Error?e.message:'Request failed';
  const status=message==='Unauthorized'?401:message==='Forbidden'||message==='Verify your email before continuing'?403:message==='This record has changed. Refresh before continuing.'?409:message.includes('not configured')?503:message==='Database operation failed'?503:400;
  return Response.json({error:message},{status,headers:{'Cache-Control':'no-store'}});
}
