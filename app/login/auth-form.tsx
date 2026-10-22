'use client';
import { useActionState, useState } from 'react';
import { authenticate } from '../auth/actions';

type Mode = 'login' | 'signup' | 'reset' | 'resend';
export function AuthForm({ next, configured, expired, browserMismatch=false }: { next: string; configured: boolean; expired: boolean; browserMismatch?:boolean }) {
  const [mode, setMode] = useState<Mode>(browserMismatch?'reset':'login');
  const [state, action, pending] = useActionState(authenticate, {});
  const labels = { login: 'Sign in', signup: 'Create an account', reset: 'Reset your password', resend: 'Resend confirmation' };
  return <section className="auth-panel card">
    <h1>{labels[mode]}</h1>
    <p>{mode === 'signup' ? 'Keep your requests together, from quotation to delivery.' : mode === 'reset' ? 'We’ll email you a link to choose a new password.' : mode === 'resend' ? 'Get a fresh link to verify your email address.' : 'Welcome back. Your shopping journey is here.'}</p>
    {!configured && <p className="notice" role="status">Accounts are being set up. Sign-in will be available once Supabase is connected.</p>}
    {expired && <p className="notice">That email link is invalid or has expired. Request a fresh confirmation or password reset below.</p>}
    {browserMismatch && <p className="notice" role="status">We couldn’t match that link to this browser’s reset request. Request one new link here, then open the newest email in this same browser. Avoid requesting another link before opening it.</p>}
    {mode==='reset'&&!browserMismatch&&<p className="field-help">Request one link, then open the newest email in this same browser. A newer request can replace an earlier link.</p>}
    <form action={action} key={mode}>
      <input type="hidden" name="mode" value={mode}/><input type="hidden" name="next" value={next}/>
      <label htmlFor="email">Email address</label><input id="email" name="email" type="email" autoComplete="email" required maxLength={254}/>
      {(mode === 'login' || mode === 'signup') && <><label htmlFor="password">Password</label><input id="password" name="password" type="password" autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} required minLength={mode === 'signup' ? 12 : undefined} maxLength={128}/>{mode === 'signup' && <p className="field-help">Use at least 12 characters. We’ll ask you to verify your email.</p>}</>}
      <button disabled={pending || !configured}>{pending ? 'Please wait…' : labels[mode]}</button>
      <div aria-live="polite">{state.error && <p className="error" role="alert">{state.error}</p>}{state.message && <p role="status">{state.message}</p>}</div>
    </form>
    <div className="auth-links">{(Object.keys(labels) as Mode[]).filter(item => item !== mode).map(item => <button className="text-button" type="button" key={item} disabled={pending} onClick={() => setMode(item)}>{labels[item]}</button>)}</div>
  </section>;
}
