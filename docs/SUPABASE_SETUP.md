# Supabase connection and authentication

Use the existing BuyAm Supabase project. Never commit keys or paste the service-role key into chat.

## Connect the assistant for automated setup

Install and connect the Supabase plugin suggested in chat, sign in to Supabase, and authorise access to the organisation containing the BuyAm project. Tell the assistant which project to use. This enables project inspection and supported migration/SQL operations; it does not automatically configure the running application’s credentials. Keep application keys in `.env.local`.

## Current BuyAm connection

Verified on 16 October 2026: project **BuyAm** (`sdrdbhqndbhzzjglyevt`) is connected. Both migrations below are already applied, and the live SQL isolation/permission tests passed with all test records rolled back. Do not reapply the migrations. The URL, publishable key and server-only credential are saved in ignored `.env.local`, and connection checks pass. The live synthetic-account request/approval/acceptance and recovery-callback walkthrough also passed. The first real owner was configured with explicit user authorization on20October2026; email-delivery and remaining browser/pilot checks are still separate acceptance work. Rotate any credential supplied through chat and replace its local value.

## 1. Environment

Copy `.env.example` to `.env.local` and populate:

- `NEXT_PUBLIC_SUPABASE_URL`: project URL from the project's Connect dialog.
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`: publishable key (or the legacy anon key).
- `SUPABASE_SERVICE_ROLE_KEY`: server-only service-role key. This bypasses RLS; never put it in a public variable.
- `APP_ORIGIN`: exact trusted web origin, initially `http://localhost:3000`.

Server-only `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` are also supported and take precedence over the public equivalents; use values from the same project. This lets the isolated test suite override build-time public settings without contacting the live project.

The old `ADMIN_API_KEY` is no longer accepted. The URL and publishable key may be public; the service-role key must stay private. Restart the server after changing configuration; rebuild when public environment variables change.

Run `npm run check:supabase` after saving the environment. It makes read-only Auth and zero-row schema checks, prints no keys or customer records, and reports missing configuration. A passing result does not prove RLS policies or email delivery.

## 2. Apply database migrations

In the project's SQL editor, run these files in order:

1. `supabase/migrations/20261016001027_quotes.sql` — skip if already applied.
2. `supabase/migrations/20261016001039_auth.sql` — ownership, roles, safe customer read policies and approval audit trigger.

These migrations are intended to run once. Existing requests stay unowned and accessible through their existing secure links. The application never claims historic requests simply because an account has a matching email.

The server uses its service key for mutations, with verified Auth identity and explicit owner filters on customer operations. Direct authenticated database reads are additionally restricted by RLS and column grants; customers cannot read addresses, emails, access hashes, continuation hashes, the outbox or audit events directly, and cannot write quotes or staff roles directly. Staff roles come only from `staff_roles`, never user-editable metadata.

## 3. Configure Supabase Auth

Enable the Email provider with **Confirm email** enabled. Set minimum password length to 12. Configure an SMTP sender for real signup/recovery mail; the quotation emails in the Resend outbox are separate from Auth emails. Review Supabase Auth rate limits and bot protection before inviting public traffic.

Under Authentication → URL Configuration:

- Site URL: the same origin as `APP_ORIGIN`.
- Redirect URLs: `http://localhost:3000/auth/callback` and `http://localhost:3000/auth/callback?next=/account/password` for local testing; add the exact production equivalents when deploying.

For reliable server-side confirmation, including opening mail on a different device, replace each template's confirmation link with the appropriate link below. Preserve the surrounding email content.

**Confirm signup:**

```html
<a href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=signup">Confirm your BuyAm email</a>
```

**Reset password:**

```html
<a href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery">Reset your BuyAm password</a>
```

`/auth/callback` also supports Supabase's default PKCE redirect in the original browser. Template token-hash links are preferable for cross-device recovery. No arbitrary external `next` destination is accepted. Sessions use HTTP-only SameSite=Lax cookies (Secure in production), refresh through the Next.js proxy, and are verified with Auth `getUser()` on protected operations.

## 4. Grant the first staff account

Create an account through `/login`, verify its email and find its UUID under Authentication → Users. As a trusted project operator, run this SQL with the actual UUID:

```sql
insert into public.staff_roles (user_id, role)
values ('REPLACE_WITH_VERIFIED_AUTH_USER_UUID', 'owner')
on conflict (user_id) do update set role = excluded.role;
```

Use `staff` for operations accounts. Both roles grant quotation review/approval. Owner access additionally controls business shipping/pricing/review settings and private email status; operations staff cannot edit these owner settings. Revoke immediately with:

```sql
delete from public.staff_roles where user_id = 'REPLACE_WITH_AUTH_USER_UUID';
```

Role checks run on each staff API call, so revocation does not wait for a new JWT. Account deletion may require resolving quote/audit references under the future retention policy.

## 5. Verify before marking phase 1 complete

Run `npm test`, `npm run typecheck`, `npm run build`, then `npm run test:integration`. The HTTP suite uses the real production Next.js routes and SDK with an isolated fake Supabase transport; it cannot prove live database policies or email delivery.

Run `supabase/tests/auth_rls.sql` in the SQL editor after the migrations. It uses synthetic records inside a transaction and rolls them back; any failed assertion raises an error. Run against a development project first. This checks customer isolation, forbidden columns/mutations, staff self-promotion, private tables and atomic approval attribution.

For an automated live check, run `npm run test:supabase -- PROJECT_REF` after building. This deliberately creates temporary preverified test users and requests in the specified project, disables quotation email sending, tests the real Auth/API/RLS/approval/recovery flow and cleans up its records. It is opt-in and is not included in CI. It passed against BuyAm; it does not verify delivered signup/recovery email or browser polling.

Then exercise the remaining real-user flow with two customer accounts and one staff account:

1. Sign up, verify email, sign in, sign out, and request/complete a password reset. Test expired/reused email links.
2. Customer A requests a quotation; submit a different email in a direct API request and confirm the saved notification email is still the verified account email.
3. Sign in as A in a second browser session; the request is listed under `/account` and opens without a capability fragment. Waiting time survives reload.
4. Customer B cannot list, open or accept A's quote using account credentials. A shared capability link intentionally grants access to that quote only.
5. Customers cannot load the staff queue. Grant a role, approve as staff, confirm the audit event, then revoke the role and retry.
6. Confirm approval appears on the customer's waiting page, email continuation works, expired continuation links fail and an expired quote cannot be accepted.

Public request throttling, CAPTCHA, scheduled email retries, live quote email configuration and mobile recovery UI remain separate work. Do not open public traffic before the remaining launch gates in the PRD pass.

References: [Supabase Next.js server-side clients](https://supabase.com/docs/guides/auth/server-side/creating-a-client?framework=nextjs), [password authentication and recovery](https://supabase.com/docs/guides/auth/passwords).

## Recovery feedback —23October2026

The real owner recovery attempt exposed `bad_code_verifier`, while the page described every failure as an expired link. The callback now maps known browser-flow errors (including the SDK's missing-verifier error) to a fixed browser-mismatch screen. It opens password reset directly and explains requesting one link and opening only the newest email in the same browser. Invalid/expired tokens keep the invalid-link screen. No code, verifier, provider body or arbitrary query text is rendered.

Reset sends distinguish provider email/request limits and the built-in sender's unauthorized-address restriction from generic failure, without confirming account existence or echoing provider messages. No automatic retry, email send or password update is added. This is recovery guidance hardening, not a fix for cross-device PKCE or an email delivery guarantee. Custom SMTP/domain setup, link-scanner protection and delivered recovery acceptance remain launch gates.

150 units, TypeScript, production build and isolated production Auth/API regression passed. The route test reproduces a callback without its browser verifier and checks its fixed destination, no-store and no-referrer headers. Desktop/mobile browser review covered the reset screen with no form submission and no390px horizontal overflow. Ignored evidence: `.impeccable/review/recovery-feedback/`.

## Shopping workflow migration (17 October 2026)

Existing project setup now also requires the four shopping-workflow migrations through `20261017152058`. These are applied to BuyAm. Supabase-backed carts/versions, kg shipping settings, unpaid orders, inbox reads and staff activity replace the earlier single-item-only live path. See [workflow schema, permissions and verification](SUPABASE_WORKFLOW.md). Do not use simulated checkout on real records or mark a live order paid manually.
