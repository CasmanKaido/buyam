# Paystack sandbox checkout

Paystack was selected for fiat payments on17October2026. Crypto and email delivery remain deferred. This implementation deliberately accepts only `sk_test_` keys and only provider results with `domain: test`. Live keys are rejected. No live settlement, purchasing or real refunds are enabled by this change.

## Configuration

Set server-only `PAYSTACK_SECRET_KEY` in ignored `.env.local`. Restart the server after saving. Never prefix it with `NEXT_PUBLIC_`, put it in Git, or paste it into chat. `APP_ORIGIN` must be the exact application origin so Paystack can return the customer correctly. No publishable key or client-side SDK is needed for the hosted redirect flow.

The local demo keeps its existing simulated checkout and does not call Paystack or Supabase. To use Paystack with a real account, run with `BUYAM_DEMO_MODE=false`, create/verify that account, have staff approve its quote, and accept the current version to create an unpaid order. The order page then offers Paystack sandbox checkout when configured.

## Flow and safeguards

1. Authenticated initialization checks order ownership, accepted quote revision, order version, saved amount, cancellation and delay status inside a database transaction.
2. Save a server-generated reference in `paystack_test_payments` before contacting Paystack. Amount, NGN currency and billing email come from saved server records; browser values are ignored.
3. Initialize the hosted checkout. Only HTTPS URLs on `checkout.paystack.com` are accepted. Reopening an existing pending checkout reuses its saved reference/URL. Concurrent initialization cannot reserve another pending reference for the same quote version.
4. On return, the server verifies the reference with Paystack's API using the secret key. A browser redirect alone cannot confirm payment. Customers can also check the status from their order if the redirect is lost.
5. Check returned reference, amount, currency, account email and test domain. Mismatches or changed/cancelled quotations become `review_required`, never success. Failed/abandoned attempts allow another reservation. Provider IDs are unique; successful/review receipts are terminal and repeated events are idempotent.
6. A verified test receipt remains separate from the order's real payment state. The order remains `not_started` / `awaiting_payment`, with purchase and shipping advancement blocked by the existing database checks.

Records/functions are server-only, RLS is enabled and customer/anonymous direct access is denied. Customers receive a narrow receipt projection; full provider payloads, card data and authorization objects are not stored.

If checkout initialization fails before its URL reaches the browser, only the untouched `initializing` row is closed. A confirmed receipt is never overwritten by that cleanup. If the database is unavailable during this recovery, the reference remains pending investigation rather than silently creating another payment.

## Callback and webhook

Vercel was selected for staging on20October2026. Follow [the staging setup](VERCEL_STAGING.md) for environment isolation, stable callback origin, Supabase redirects and the remaining real-provider webhook check. The dedicated staging endpoint is deployed and an independent incoming TEST webhook passed on20October2026; see the staging runbook for evidence and remaining limits.

- Initialization/status/verification: `/api/v1/payments/paystack`
- Browser return: `/payments/paystack/return`
- Webhook: `/api/v1/payments/paystack/webhook`

Configure the webhook in the Paystack **test** settings only once a public HTTPS endpoint exists. Paystack cannot deliver webhooks to localhost. The handler validates HMAC-SHA512 against the exact raw body, rejects malformed/oversized or unsigned requests and re-verifies known references with Paystack rather than trusting the event's amount/status. Unknown/irrelevant signed events are acknowledged without changing records. Transient verification/database failures do not get a success acknowledgement, allowing retries.

Local callback verification works without an inbound public webhook. Real-provider webhook delivery/retries remain a hosted-environment check; mocked signed/duplicate-event HTTP tests do not certify that delivery.

## Verification

`npm test` covers test/live key separation, exact raw signatures, unsafe redirects, saved amounts, malformed/mismatched verification and sanitized provider errors. `npm run test:integration` uses real production routes with isolated fake Auth/Paystack transports: ownership, spoofed browser amounts, reference/URL reuse, forged webhooks, duplicate delivery, authoritative verification and unchanged real order payment state.

`supabase/tests/paystack_test.sql` is rollback-only: reservation reuse, stale versions, wrong amounts, live-domain rejection, idempotent verification, unchanged unpaid orders and private table/function access. Migration `20261017160942_paystack_test_checkout.sql` is applied to BuyAm.

`npm run test:paystack -- sdrdbhqndbhzzjglyevt` is an opt-in, interactive real sandbox check. It creates a temporary non-staff customer and a NGN100 test order, starts an isolated local server and initializes Paystack using the locally saved test key. It prints the temporary browser origin/customer address and waits for browser completion. Use only Paystack's published test cards and the synthetic fixture password specified in the script. Press Enter to verify the receipt and remove the tracked Supabase fixtures/server. External sandbox transaction history remains in Paystack. Do not run this in CI or against an unspecified project. Interrupted tests should be cleaned up using their tracked IDs/marker; do not delete unrelated records.

For the approved hosted site, append `--origin https://buyam-staging.vercel.app`. Other hosted origins are rejected before any fixture is created or token sent. This mode skips the local server and prints the generated TEST checkout URL. Open it while **signed out of BuyAm**; the callback must not authenticate or verify the receipt. After checkout, press Enter: the script first waits up to30seconds for an independently saved successful webhook receipt, then performs authenticated verification and checks real fulfilment is still blocked. The20October2026 hosted check passed this sequence and removed its fixtures. Actual provider-dashboard replay remains pending; do not equate repeated API verification with event re-delivery.

## Before accepting real money

Live mode needs a separate implementation/review for settlement and purchase gating, durable webhook reconciliation, pending/late/duplicate payments, quote/payment expiry, refunds and operational support. Confirm merchant onboarding, business pricing/refund terms and public HTTPS hosting. Enable proper email, abuse protection, capability lifecycle and monitoring before a public pilot. Replacing the key alone will not enable live payments.

References: [initialization/verification API](https://paystack.com/docs/api/transaction/), [verification requirements](https://paystack.com/docs/payments/verify-payments/), [webhook signatures and retries](https://paystack.com/docs/payments/webhooks/), [official sandbox cards](https://paystack.com/docs/payments/test-payments/).

## Acceptance evidence — 17 October 2026

78 unit tests, typecheck and production build passed. Production HTTP checks passed with mocked Paystack transport, including browser-amount spoofing, checkout reference reuse, other-customer denial, raw signature rejection, authoritative provider verification and duplicate webhook delivery. The complete demo HTTP suite passed in14.39s. Live rollback SQL checks passed for wrong amount, live-domain rejection, failed/retried and late successful references, stale order versions, duplicate receipt and private access.

The actual Paystack test key was accepted. Initial provider initialization rejected the `.invalid` synthetic email TLD; the real sandbox fixture now uses a reserved `example.com` address accepted by Paystack. The final interactive check used a temporary Supabase customer, its real cookie sign-in and a saved NGN100 unpaid order. Browser checkout reused the initialized reference, opened the real Paystack TEST screen, selected its built-in Success option, returned to BuyAm and displayed **Paystack test verified**. The order page showed the saved receipt; an independent server verification passed and confirmed `not_started` / `awaiting_payment` remained unchanged. No real funds moved. Temporary Supabase users, quote, order and receipts were removed; the Paystack dashboard retains normal sandbox history.

Default-width browser captures: `.impeccable/review/paystack-test-verified-desktop.jpg` and `paystack-order-test-receipt.jpg`. No separate mobile or real-provider inbound-webhook delivery certification is claimed. Twenty-one production browser JavaScript files were checked; no configured server keys were found. The main preview and the labelled HP quotation remain in local demo mode.

## Signed-in hosted cart acceptance —20October2026

The dedicated Vercel staging site passed `npm run test:staging -- sdrdbhqndbhzzjglyevt --checkout-review`. A cart submitted through the hosted API was clarified, measured, approved, accepted, revised and reaccepted before the browser signed in and opened its saved order. The normal checkout button initialized the actual Paystack TEST page for the saved NGN63,017.50/revision2. Built-in TEST Success returned to **Paystack test verified**; the saved order showed **Paystack test completed** and the matching receipt. Independent script assertions confirmed one receipt, identical repeated verification, other-customer denial and unchanged real fulfilment/purchase blocks. No real funds moved. This adds signed-in browser return coverage to the earlier independently verified incoming webhook; provider-dashboard event replay and live mode remain separate.

## Full TEST refund preparation —23October2026

Owner initiation, saved status, duplicate-dispatch prevention and authoritative refund-event reconciliation are implemented separately from the simulated test-journey refund. Automated/SQL/local-browser checks passed; actual Paystack refund execution and customer-facing provider-status UI still need acceptance. See [TEST_REFUNDS.md](TEST_REFUNDS.md). Live mode remains disabled.
