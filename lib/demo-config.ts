export function demoEnabled(env: Record<string, string | undefined>) {
  return env.BUYAM_DEMO_MODE === 'true' && env.NODE_ENV === 'development';
}
export const isDemo = () => demoEnabled(process.env);
export const demoCustomer = { id: 'd0000000-0000-4000-8000-000000000001', email: 'amara@example.test', email_confirmed_at: '2026-10-16T00:00:00Z' };
export const demoStaff = { id: 'd0000000-0000-4000-8000-000000000002', email: 'operations@example.test', email_confirmed_at: '2026-10-16T00:00:00Z' };
