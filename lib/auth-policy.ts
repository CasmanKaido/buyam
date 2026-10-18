export function safeNext(value: unknown, fallback = '/account') {
  // An allowlist also prevents encoded separators, backslashes and nested redirects.
  return value === '/' || value === '/account' || value === '/admin' || value === '/account/password' ? value : fallback;
}
export function requireVerified(user: { id: string; email?: string; email_confirmed_at?: string } | null) {
  if (!user) throw new Error('Unauthorized');
  if (!user.email || !user.email_confirmed_at) throw new Error('Verify your email before continuing');
  return user as { id: string; email: string; email_confirmed_at: string };
}
export function staffRole(rows: { role: string }[]) {
  if (!rows.some(row => row.role === 'staff' || row.role === 'owner')) throw new Error('Forbidden');
}
