'use server';

import { redirect } from 'next/navigation';
import { isDemo } from '../../lib/demo-config';
import { authClient } from '../../lib/supabase/server';
import { currentUser } from '../../lib/auth';
import { safeNext } from '../../lib/auth-policy';
import { recoveryFailure } from '../../lib/auth-feedback';

export type AuthState = { error?: string; message?: string };
function appOrigin() {
  if (!process.env.APP_ORIGIN) throw new Error('APP_ORIGIN is not configured');
  return new URL(process.env.APP_ORIGIN).origin;
}
export async function authenticate(_previous: AuthState, form: FormData): Promise<AuthState> {
  if (isDemo()) redirect(safeNext(form.get('next')));
  const mode = String(form.get('mode'));
  const email = String(form.get('email') || '').trim();
  const password = String(form.get('password') || '');
  const next = safeNext(form.get('next'));
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) return { error: 'Enter a valid email address.' };
  if ((mode === 'signup' || mode === 'login') && (!password || password.length > 128 || (mode === 'signup' && password.length < 12))) return { error: 'Use a password of 12–128 characters when creating an account.' };
  try {
    const client = await authClient();
    if (mode === 'signup') {
      const { error } = await client.auth.signUp({ email, password, options: { emailRedirectTo: `${appOrigin()}/auth/callback` } });
      if (error) return { error: 'Unable to create an account. Try again later, or sign in if you already have one.' };
      return { message: 'Check your email to confirm your account, then return here to sign in.' };
    }
    if (mode === 'reset') {
      const { error } = await client.auth.resetPasswordForEmail(email, { redirectTo: `${appOrigin()}/auth/callback?next=/account/password` });
      if (error) return { error: recoveryFailure(error) };
      return { message: 'If an account exists for this address, a password reset link is on its way. Open only the newest email in this same browser.' };
    }
    if (mode === 'resend') {
      const { error } = await client.auth.resend({ type: 'signup', email, options: { emailRedirectTo: `${appOrigin()}/auth/callback` } });
      if (error) return { error: 'Unable to resend right now. Please wait and try again.' };
      return { message: 'If your account needs confirmation, a new email is on its way.' };
    }
    if (mode !== 'login') return { error: 'Choose a sign-in option.' };
    const { data, error } = await client.auth.signInWithPassword({ email, password });
    if (error || !data.user?.email_confirmed_at) return { error: 'Sign-in failed. Check your email and password, and confirm your email first.' };
  } catch {
    return { error: 'Sign-in is unavailable. Please try again later. The team may need to finish the Supabase setup.' };
  }
  redirect(next);
}
export async function signOut() {
  if (isDemo()) redirect('/login');
  const client = await authClient();
  const { error } = await client.auth.signOut();
  if (error) redirect('/account?error=signout');
  redirect('/login');
}
export async function updatePassword(_previous: AuthState, form: FormData): Promise<AuthState> {
  if (isDemo()) return { error: 'Password changes are unavailable for sample accounts.' };
  const password = String(form.get('password') || '');
  if (password.length < 12 || password.length > 128) return { error: 'Use a password of 12–128 characters.' };
  if (password !== form.get('confirm')) return { error: 'The passwords do not match.' };
  try {
    if (!(await currentUser())?.email_confirmed_at) return { error: 'Your session has expired. Request another password reset link.' };
    const client = await authClient();
    const { error } = await client.auth.updateUser({ password });
    if (error) return { error: 'Unable to update your password. Try a new recovery link or a different password.' };
    return { message: 'Password updated. You can return to your account.' };
  } catch { return { error: 'Unable to update your password. Please try again later.' }; }
}
