import { checkSupabase } from '../lib/supabase/readiness.ts';

const result = await checkSupabase(process.env);
for (const check of result.checks) console.log(`${check.ok ? 'PASS' : 'FAIL'} ${check.name}: ${check.detail}`);
console.log('\nThis read-only check does not apply migrations, verify RLS policies, send email or create accounts.');
console.log('Next: follow docs/SUPABASE_SETUP.md for SQL policy tests and the live account walkthrough.');
if (!result.ready) process.exitCode = 1;
