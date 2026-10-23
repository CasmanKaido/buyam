# Paystack TEST refunds

Implemented 23 October 2026. Sandbox only; live payments and live refunds remain disabled.

## Owner workflow

1. Use a verified Paystack TEST receipt to start a test journey.
2. Review and approve its cancellation in the test operations workspace. It must still have a pending full refund, rather than a completed simulation.
3. Open **Payments** as the owner and find that receipt, optionally filtering by its original order ID. **Request full TEST refund** appears beneath an eligible payment.
4. Read the result and use **Check TEST refund status** when needed. `processed` means Paystack confirmed processing, not a promise about a live customer's bank-credit timing.

Staff and customers cannot initiate or check provider refunds. Customers can read their own saved refund status through `GET /api/v1/payments/paystack/refunds?run=RUN_ID`; it omits actor and provider transaction identifiers. Dedicated customer refund UI is still pending. Existing test-journey refund text describes the separate simulation, not provider settlement.

The API accepts owner-only POST actions `start` with `run`, or `check` with `id`, at the same path. Amount/currency/transaction identity come from the saved receipt, never browser-supplied amounts. No bank details are collected; needs-attention and failed cases require dashboard investigation. Partial refunds and provider retry-with-bank-details are outside this implementation.

## Durable one-shot dispatch

`reserve_paystack_test_refund` checks the database owner role, locks the test run, verifies the confirmed TEST receipt and approved cancellation, then inserts one private row per run/payment before any provider request. The initial status is `uncertain`. Only the call that created the reservation may POST to Paystack. Repeated/concurrent starts return that row, including after an HTTP failure, provider failure or lost acknowledgement. There is deliberately no automatic POST retry or reservation reset.

A status check fetches the recorded provider refund ID. If the ID was lost, it searches one bounded transaction-filtered list for the exact saved operation marker. Missing/ambiguous/mismatched results never authorize another refund. An unknown request can remain uncertain indefinitely and needs manual investigation; the system favours preventing duplicate financial instructions over automatic retry.

Only validated TEST domain, exact transaction ID, NGN amount, operation note and supported statuses may be persisted. Version checks ignore stale responses and processed results cannot regress. Signed refund webhooks only wake an authoritative provider read; event status is not copied into the database. Unknown events/refunds do not create records. The existing test receipt and original unpaid order remain unchanged. A database trigger blocks a competing simulated refund after a provider reservation; run locking serializes reservation against simulation updates.

The private table uses RLS with browser privileges revoked and service-only RPC execution. Actor, creation/check timestamps and version retain the operation's attribution. No cron or recovery worker has been enabled.

## Verification and limits

- Four dedicated provider-contract tests cover strict identity, malformed/live proofs, a single POST on network failure, safe errors, bounded discovery and GET-only checks.
- Real Next.js HTTP checks with fake providers cover owner/staff/customer permissions, cross-origin denial, private projections, concurrent repeated starts after a lost response, read-only recovery and late webhook replay. They do not move funds.
- Applied migration `20261022235355_paystack_test_refunds.sql`; local and remote versions match. `tests/sql/paystack-test-refunds.sql` passed against the project in one rolled-back transaction, covering eligibility, owner denial, reservation reuse, proof mismatch, stale/terminal status, simulation conflict and unchanged original payment. No fixtures persist from this SQL check. Do not confuse sequential reservation SQL checks with a separate two-session database concurrency test.
- All154 unit tests, TypeScript, production Webpack build and isolated API regression passed.
- Local owner browser review used a disposable identity and fabricated receipt at1280px and390px. It confirmed initial action and uncertain/check-only state, with no phone page overflow. No provider action was clicked. The synthetic owner and records were removed; captures stay ignored in `.impeccable/review/test-refunds/`.
- Actual Paystack refund creation, lifecycle webhooks/replay and customer UI remain unverified/unfinished. This is not live-refund certification. Run a fresh opt-in sandbox checkout/refund acceptance before relying on provider behaviour.

Security advisor review found only the existing leaked-password-protection warning plus informational private-table/no-policy notices. Browser grants were independently confirmed absent. [Password protection guidance](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection) and [private RLS advisory explanation](https://supabase.com/docs/guides/database/database-linter?lint=0008_rls_enabled_no_policy). No security setting was changed as part of this milestone.

Provider reference: [Paystack refund API](https://paystack.com/docs/api/refund/).
