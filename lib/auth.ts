import { isDemo, demoCustomer, demoStaff } from './demo-config';
import { createClient } from '@supabase/supabase-js';
import { authClient } from './supabase/server';
import { authConfigured, supabaseConfig } from './supabase/config';
import { requireVerified, staffRole } from './auth-policy';
import { db } from './server';

export async function currentUser() {
  if (isDemo()) return demoCustomer;
  if (!authConfigured()) return null;
  const client = await authClient();
  const { data, error } = await client.auth.getUser();
  if (error) return null;
  return data.user;
}
export async function requireCustomer(req?: Request) {
  if (isDemo()) return demoCustomer;
  const bearer = req?.headers.get('authorization');
  if (bearer) {
    const { url, key } = supabaseConfig();
    const client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data, error } = await client.auth.getUser(bearer.replace(/^Bearer /, ''));
    if (error) throw new Error('Unauthorized');
    return requireVerified(data.user);
  }
  return requireVerified(await currentUser());
}
export async function requireStaff(req?: Request) {
  if (isDemo()) return demoStaff;
  const user = await requireCustomer(req);
  staffRole(await db(`staff_roles?user_id=eq.${user.id}&select=role`));
  return user;
}
export async function requireOwner(req?: Request) {
  if (isDemo()) return demoStaff;
  const user = await requireCustomer(req);
  const roles = await db(`staff_roles?user_id=eq.${user.id}&select=role`);
  if (roles[0]?.role !== 'owner') throw new Error('Forbidden');
  return user;
}
export function checkOrigin(req: Request) {
  // Native clients use bearer JWTs; cookie-authenticated mutations must be same-origin.
  const origin = req.headers.get('origin');
  const expected = process.env.APP_ORIGIN;
  if (origin && origin !== (expected ? new URL(expected).origin : new URL(req.url).origin)) throw new Error('Forbidden');
  if (req.headers.get('sec-fetch-site') === 'cross-site') throw new Error('Forbidden');
}
