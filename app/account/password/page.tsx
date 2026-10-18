import { isDemo } from '../../../lib/demo-config';
import { redirect } from 'next/navigation';
import { currentUser } from '../../../lib/auth';
import { PasswordForm } from './password-form';
export default async function PasswordPage() {
  if (isDemo()) redirect('/account');
  if (!(await currentUser())?.email_confirmed_at) redirect('/login?next=/account/password');
  return <PasswordForm/>;
}
