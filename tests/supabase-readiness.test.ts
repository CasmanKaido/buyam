import test from 'node:test';
import assert from 'node:assert/strict';
import { checkSupabase } from '../lib/supabase/readiness.ts';

const settings = { NEXT_PUBLIC_SUPABASE_URL: 'https://project.supabase.co', NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_example', SUPABASE_SERVICE_ROLE_KEY: 'server-secret-do-not-print', APP_ORIGIN: 'http://localhost:3000' };
const neverFetch: typeof fetch = async () => { throw new Error('Unexpected network access'); };
test('connection check reports missing settings without attempting a connection', async () => {
  const result = await checkSupabase({}, neverFetch);
  assert.equal(result.ready, false); assert.match(result.checks[0].detail, /Missing/);
});
test('connection check refuses unsafe origins and redirects before sending keys', async () => {
  for (const url of ['http://remote.example', 'https://user:password@project.supabase.co', 'https://project.supabase.co/path', 'https://project.supabase.co/?x=secret']) {
    assert.equal((await checkSupabase({ ...settings, NEXT_PUBLIC_SUPABASE_URL: url }, neverFetch)).ready, false);
  }
});
test('server secrets in publishable settings are rejected without disclosing them', async () => {
  const legacySecret = `header.${Buffer.from(JSON.stringify({ role: 'service_role' })).toString('base64url')}.signature`;
  for (const key of [settings.SUPABASE_SERVICE_ROLE_KEY, 'sb_secret_private', legacySecret]) {
    const result = await checkSupabase({ ...settings, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: key }, neverFetch);
    assert.equal(result.ready, false); assert.ok(!JSON.stringify(result).includes(key));
  }
});
test('connection checks use zero-row reads and report auth/schema status without record data', async () => {
  const paths: URL[] = [];
  const transport: typeof fetch = async (input, init) => {
    const url = new URL(String(input)); paths.push(url);
    assert.equal(init?.redirect, 'error'); assert.equal(init?.cache, 'no-store');
    if (url.pathname.startsWith('/rest/')) {
      assert.equal(url.searchParams.get('limit'), '0');
      assert.equal((init?.headers as Record<string,string>).apikey, settings.SUPABASE_SERVICE_ROLE_KEY);
    } else assert.equal((init?.headers as Record<string,string>).apikey, settings.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
    return Response.json({ private: 'must-not-be-displayed' });
  };
  const result = await checkSupabase(settings, transport);
  assert.equal(result.ready, true); assert.equal(paths.length, 13);
  assert.ok(paths.some(url=>url.pathname==='/rest/v1/product_packages'&&url.searchParams.get('select')==='key,version,expires_at,active'));
  assert.ok(!JSON.stringify(result).includes('must-not-be-displayed'));
  assert.ok(!JSON.stringify(result).includes(settings.SUPABASE_SERVICE_ROLE_KEY));
});
test('provider errors are actionable and do not echo provider bodies or network errors', async () => {
  let count = 0;
  const result = await checkSupabase(settings, async () => {
    count++;
    if (count === 1) return Response.json({ secret: settings.SUPABASE_SERVICE_ROLE_KEY }, { status: 401 });
    if (count === 2) throw new Error(settings.SUPABASE_SERVICE_ROLE_KEY);
    return new Response(null, { status: 404 });
  });
  assert.equal(result.ready, false); assert.match(result.checks[1].detail, /Access rejected/);
  assert.match(result.checks[2].detail, /timed out/); assert.match(result.checks[3].detail, /migrations/);
  assert.ok(!JSON.stringify(result).includes(settings.SUPABASE_SERVICE_ROLE_KEY));
});
