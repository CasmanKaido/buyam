import { isDemo } from '../../../lib/demo-config';
import { NextResponse } from 'next/server';
import { authClient } from '../../../lib/supabase/server';
import { safeNext } from '../../../lib/auth-policy';
export async function GET(req: Request) {
  if (isDemo()) return NextResponse.redirect(new URL('/account',req.url),{headers:{'Cache-Control':'no-store'}});
  const url = new URL(req.url);
  const token_hash = url.searchParams.get('token_hash');
  const type = url.searchParams.get('type');
  let next = '/login?error=link';
  try {
    if (token_hash && (type === 'signup' || type === 'email' || type === 'recovery')) {
      const client = await authClient();
      const { error } = await client.auth.verifyOtp({ token_hash, type });
      if (!error) next = type === 'recovery' ? '/account/password' : safeNext(url.searchParams.get('next'));
    }
  } catch { /* Expired or unavailable provider: offer recovery. */ }
  return NextResponse.redirect(new URL(next, process.env.APP_ORIGIN || url.origin), { headers: { 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' } });
}
