import { isDemo } from '../../../lib/demo-config';
import { NextResponse } from 'next/server';
import { authClient } from '../../../lib/supabase/server';
import { safeNext } from '../../../lib/auth-policy';
import { callbackFailure } from '../../../lib/auth-feedback';
export async function GET(req: Request) {
  if (isDemo()) return NextResponse.redirect(new URL('/account',req.url),{headers:{'Cache-Control':'no-store'}});
  const url = new URL(req.url);
  let next = '/login?error=link';
  try {
    const code = url.searchParams.get('code');
    if (code) {
      const client = await authClient();
      const { error } = await client.auth.exchangeCodeForSession(code);
      if (!error) next = safeNext(url.searchParams.get('next'));
      else next = `/login?error=${callbackFailure(error)}`;
    }
  } catch(error) { next = `/login?error=${callbackFailure(error)}`; }
  return NextResponse.redirect(new URL(next, process.env.APP_ORIGIN || url.origin), { headers: { 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' } });
}
