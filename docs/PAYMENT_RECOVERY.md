# Paystack TEST payment recovery

The recovery worker independently verifies pending Paystack transactions when a return tab closes or a webhook does not arrive. Existing saved amount/currency/email/revision/order checks still govern settlement. Sandbox success never marks a real order paid or starts purchasing.

## Activation boundary

Migration `20261020175547_payment_reconciliation.sql` is applied and matches remote history. **Hosted scheduling awaits approval to store a new server-only `CRON_SECRET` in `cassidyladdens-projects/buyam-staging`.** The checked-in `vercel.json` intentionally contains no cron jobs. An implemented route is not evidence of an active worker.

After approval, generate a random secret of at least32 characters, save it as a secret for this dedicated staging project's Production environment, and deploy:

```json
{"crons":[{"path":"/api/internal/payments/reconcile","schedule":"*/5 * * * *"}]}
```

Vercel supplies the exact bearer credential. Missing, short and incorrect credentials are rejected; demo mode returns404. Verify unauthenticated denial, authenticated invocation and an actual scheduled execution in Vercel logs. Never commit the secret or prefix it `NEXT_PUBLIC_`.

The current Pro trial supports five-minute scheduling; Hobby supports only daily cron. Revisit scheduling before the trial ends without silently changing billing. [Vercel cron security](https://vercel.com/docs/cron-jobs/manage-cron-jobs), [plan limits](https://vercel.com/docs/cron-jobs/usage-and-pricing).

## Recovery rules

- Only initializing/pending receipts are eligible, initially after five minutes. Confirmed, provider-failed and mismatched receipts are excluded.
- At most three receipts are claimed per invocation using row locks and `SKIP LOCKED`. Random leases last three minutes; expired claims are recoverable. Provider/database calls have bounded timeouts.
- Attempts increment on claim. Subsequent eligibility backs off from ten minutes to six hours. After12 claims or72 hours, automatic checks stop and staff see Needs review. No payment failure is invented.
- Verification outages save only a safe unavailable code. Failed job settlement leaves an expiring lease. Wrong or expired leases cannot settle a new claim.
- Existing settlement transactions preserve a concurrent terminal confirmation. Webhook/customer verification still accept valid late proof after automatic checking stops.
- This is bounded staging capacity. Monitor backlog and invocations, add operational alerting and plan capacity before a live pilot. No provider refunds or purchases are performed.

## Staff view

`/admin/payments` and `/api/v1/admin/payments` require a verified staff/owner role. Status and exact order-ID filters run before count/pagination. Pages contain25 rows and clamp to the final page. Review order opens the staff queue with that order's ID as its search.

The explicit projection excludes emails/customer IDs, checkout URLs, lease tokens and arbitrary provider messages. Recovery exhaustion is Needs review while the receipt remains unconfirmed. The page is read-only; times show eligibility rather than a guaranteed scheduler execution.

## Evidence —20October2026

-148 units, TypeScript, isolated Webpack production build and protected HTTP route regression passed. HTTP tests cover missing-notification recovery through a fake provider, exact cron credentials, staff/customer isolation, repeated webhooks and unchanged original fulfilment.
- Applied-database rollback SQL passed due claims, active-lease exclusion, expired recovery, wrong-token denial, outage backoff, limits, late proof and concurrent webhook outcome preservation. Browser roles cannot execute private claim/settlement functions.
- Real API/database checks with31 disposable receipts passed private projection, exact filters, combined review states, counts, pagination/clamping and customer/anonymous denial. These did not call Paystack.
- Browser desktop1280px/phone390px captures covered populated review reasons, empty and invalid-filter states and recovery links. No390px page overflow. Independent Impeccable review: ship for this narrow extension; no material fixes. Global design tokens were preserved; captures are local evidence, not shipping assets.
- Another actual NGN100 TEST checkout independently saved webhook success before explicit verification. **Provider replay encountered HTTP429 at event lookup; successful provider-requested resend is not established.** Disposable checkout/review records and identities were removed, with independent zero counts. Paystack keeps sandbox history.

When the event API is available, run the interactive scoped replay check:

```sh
npm run test:paystack -- sdrdbhqndbhzzjglyevt --origin https://buyam-staging.vercel.app --replay
```

It creates one disposable checkout, validates the event's TEST domain, exact reference and webhook URL, resends that one event twice, and checks delivered HTTP200, one unchanged receipt and an unpaid original order. It never replays broad filters. See [Paystack event API](https://paystack.com/docs/api/webhook-events/).

Advisors retained the existing disabled leaked-password warning. Private service-only tables intentionally have RLS without browser policies; the new due index has an informational unused-index notice on the empty dataset. No new security warning. [Password guidance](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection), [RLS notice](https://supabase.com/docs/guides/database/database-linter?lint=0008_rls_enabled_no_policy), [index notice](https://supabase.com/docs/guides/database/database-linter?lint=0005_unused_index).
