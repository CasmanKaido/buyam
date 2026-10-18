'use client';
import { useActionState } from 'react';
import { updatePassword } from '../../auth/actions';
export function PasswordForm() {
  const [state, action, pending] = useActionState(updatePassword, {});
  return <section className="auth-panel card"><h1>Choose a new password.</h1><form action={action}>
    <label htmlFor="password">New password</label><input id="password" name="password" type="password" autoComplete="new-password" required minLength={12} maxLength={128}/>
    <label htmlFor="confirm">Confirm new password</label><input id="confirm" name="confirm" type="password" autoComplete="new-password" required minLength={12} maxLength={128}/>
    <p className="field-help">Use at least 12 characters.</p><button disabled={pending || Boolean(state.message)}>{pending ? 'Saving…' : 'Update password'}</button>
    {state.error && <p className="error" role="alert">{state.error}</p>}{state.message && <p role="status">{state.message}</p>}
  </form><p><a href="/account">Return to your account</a></p></section>;
}
