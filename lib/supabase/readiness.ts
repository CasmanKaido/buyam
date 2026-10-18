type Check = { name: string; ok: boolean; detail: string };
type Environment = Record<string, string | undefined>;

function publicKeyIsSecret(key: string, serviceKey: string) {
  if (key === serviceKey || key.startsWith('sb_secret_')) return true;
  try {
    const claims = JSON.parse(Buffer.from(key.split('.')[1], 'base64url').toString());
    return claims.role === 'service_role';
  } catch { return false; }
}

export async function checkSupabase(env: Environment, transport: typeof fetch = fetch) {
  const checks: Check[] = [];
  const url = (env.SUPABASE_URL || env.NEXT_PUBLIC_SUPABASE_URL || '').trim();
  const publishableKey = (env.SUPABASE_PUBLISHABLE_KEY || env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || '').trim();
  const serviceKey = (env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  const missing = [!url && 'Supabase project URL', !publishableKey && 'publishable key', !serviceKey && 'server-only service-role key', !env.APP_ORIGIN && 'APP_ORIGIN'].filter(Boolean);
  if (missing.length) return { ready: false, checks: [{ name: 'Environment', ok: false, detail: `Missing: ${missing.join(', ')}. Populate .env.local; keep secret values out of chat.` }] };
  try {
    const base = new URL(url), origin = new URL(env.APP_ORIGIN!);
    const valid = (value: URL) => !value.username && !value.password && (value.protocol === 'https:' || (value.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(value.hostname)));
    if (!valid(base) || base.pathname !== '/' || base.search || base.hash || !valid(origin) || origin.pathname !== '/' || origin.search || origin.hash) throw new Error('Invalid origin');
  } catch {
    return { ready: false, checks: [{ name: 'Environment', ok: false, detail: 'Use HTTPS origins without paths, credentials, query strings or fragments. HTTP is allowed only for local development.' }] };
  }
  if (publicKeyIsSecret(publishableKey, serviceKey)) return { ready: false, checks: [{ name: 'Environment', ok: false, detail: 'The publishable-key setting contains a server secret. Replace it with a publishable/anon key before building. Rotate the secret if it has already been exposed.' }] };
  checks.push({ name: 'Environment', ok: true, detail: 'Required settings present; no key values displayed.' });
  const base = new URL(url).origin;
  const probes = [
    { name: 'Supabase Auth', path: '/auth/v1/settings', key: publishableKey, detail: 'Auth responds using the publishable key.' },
    { name: 'Quotes schema', path: '/rest/v1/quotes?select=id,customer_id,approved_by,items,state_version,revisions,shipping,order_id&limit=0', key: serviceKey, detail: 'Quote ownership and approver columns are available.' },
    { name: 'Shopping settings schema', path: '/rest/v1/workflow_settings?select=id,version&limit=0', key: serviceKey, detail: 'Persistent shipping and review settings are available.' },
    { name: 'Orders schema', path: '/rest/v1/orders?select=id,quote_id,customer_id,version&limit=0', key: serviceKey, detail: 'Persistent order records are available.' },
    { name: 'Customer updates schema', path: '/rest/v1/inbox_reads?select=customer_id,version&limit=0', key: serviceKey, detail: 'Persistent inbox read markers are available.' },
    { name: 'Staff activity schema', path: '/rest/v1/staff_activity?select=id,actor_id&limit=0', key: serviceKey, detail: 'Persistent staff activity is available.' },
    { name: 'Rate history schema', path: '/rest/v1/rate_history?select=id,actor_id,version&limit=0', key: serviceKey, detail: 'Owner rate history is available.' },
    { name: 'Staff roles schema', path: '/rest/v1/staff_roles?select=user_id,role&limit=0', key: serviceKey, detail: 'Staff role table is available.' },
    { name: 'Approval audit schema', path: '/rest/v1/audit_events?select=id,quote_id,actor_id,action&limit=0', key: serviceKey, detail: 'Audit table is available.' },
    { name: 'Estimate pricing schema', path: '/rest/v1/estimate_pricing?select=version&limit=0', key: serviceKey, detail: 'Private owner estimate pricing is available.' },
    { name: 'Product lookup jobs schema', path: '/rest/v1/product_import_jobs?select=id,status,expires_at&limit=0', key: serviceKey, detail: 'Private recoverable product lookups are available.' },
    { name: 'Reusable package schema', path: '/rest/v1/product_packages?select=key,version,expires_at,active&limit=0', key: serviceKey, detail: 'Private reusable package records are available.' },
    { name: 'Email outbox schema', path: '/rest/v1/email_outbox?select=id,quote_id,sent_at,event_key,status,attempts,lease_until&limit=0', key: serviceKey, detail: 'Durable email queue and retry columns are available.' },
  ];
  for (const probe of probes) {
    try {
      const response = await transport(`${base}${probe.path}`, {
        headers: { apikey: probe.key, Authorization: `Bearer ${probe.key}` },
        cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(10000),
      });
      // Never print provider bodies, which can contain project or record details.
      await response.body?.cancel();
      checks.push({ name: probe.name, ok: response.ok, detail: response.ok ? probe.detail : response.status === 401 || response.status === 403 ? `Access rejected (HTTP ${response.status}). Check that the keys belong to this project.` : `Unavailable (HTTP ${response.status}). Check migrations and the Supabase project status.` });
    } catch {
      checks.push({ name: probe.name, ok: false, detail: 'Connection failed or timed out. Check the project URL, network access and project status.' });
    }
  }
  return { ready: checks.every(check => check.ok), checks };
}
