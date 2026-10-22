import { isDemo } from '../../lib/demo-config';
import { AuthForm } from './auth-form';
import { safeNext } from '../../lib/auth-policy';
import { authConfigured } from '../../lib/supabase/config';
export default async function Login({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  if (isDemo()) return <section className="auth-panel card"><h1>Explore BuyAm.</h1><p>Your sample customer is Amara Okafor. Try requesting a quotation, reviewing it as staff and accepting it as the customer.</p><a className="button" href="/">Request a quotation</a><div className="auth-links"><a href="/account">View sample requests</a><a href="/admin">Open staff workspace</a></div></section>;
  const params = await searchParams;
  return <AuthForm next={safeNext(params.next)} configured={authConfigured()} expired={params.error === 'link'} browserMismatch={params.error==='browser'}/>;
}
