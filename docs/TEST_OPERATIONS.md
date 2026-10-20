# Saved test order operations

The application can now exercise purchase-to-delivery operations against Supabase without enabling live money or changing the real order payment state.

## Use

Outside local demo mode, sign in as a verified customer, accept a quotation and complete Paystack sandbox checkout. On the original order, choose **Open test order journey** after the receipt is verified. Repeated opens reuse the same test run for that receipt.

A verified staff account opens `/admin/orders` → **Open test order operations**, or `/admin/test-orders` directly. The test queue reuses the existing order controls and is explicitly labelled. Customers receive their own `/test-orders/ID` tracking page.

The journey supports:

- Purchase reference and actual full-order USD cost.
- US warehouse receipt reference and package weight normalized to integer grams.
- Dispatch carrier/tracking and actual full-order shipping cost.
- Arrival in Nigeria, out for delivery and delivered, in sequence.
- Customer-facing notes, delay/resolution, unavailable-item/cost review and recorded resolution.
- Customer cancellation requests, staff decisions and full **simulated** refunds.

All entries are test records. They do not place store orders, contact carriers, issue provider refunds, collect money or adjust the accepted customer amount. A cost-review resolution records the decision; it does not implement repricing or customer authorization to a new charge.

## Persistence and access

Migration `20261017175048_test_order_operations.sql` adds `test_order_runs` and `test_order_activity`. They are separate from real `orders` and owner financial summaries. The original real-order unpaid database constraint remains intact. No test data is mixed into the real customer inbox or financial reports.

A run starts only from a current accepted quote, a matching server-verified successful Paystack test receipt, and an owned source order without an active delay or pending cancellation. The saved test snapshot has its own ID/version, immutable quote/amount/customer/source identities, and a one-to-one receipt link. It is not a live paid order. Subsequent test actions act on that snapshot, not on later changes to the original quote.

The server authorizes every read/write. Customers see only owned runs; operations costs/review details are stripped from customer responses. Staff permissions come from protected roles, not user metadata. Tables have RLS with browser grants revoked. Internal RPCs are service-role-only, SECURITY INVOKER with empty search path. The commit RPC checks the actor role again, locks the run, compares its version and commits the updated document plus attributed activity atomically. Stale concurrent commits return HTTP409. Database foreign keys are indexed.

API: `GET /api/v1/test-orders?id=ID` or staff `?scope=staff`; `POST` actions `start`, milestone/note/delay/review actions and cancellation decisions. Customer POST access is limited to starting their verified test journey and requesting cancellation. Local demo mode returns404 for this separate API; its existing offline simulation remains available.

## Verification —17October2026

- 84 unit tests, typecheck, production build, production authorization/payment regressions and offline demo acceptance pass.
- Expanded real Supabase walkthrough passed with temporary independent customer/staff/owner sessions: receipt-gated start/retry, customer isolation, direct-table/RPC denial, full purchase-to-delivery, reviews/delays, concurrent purchase updates, hidden costs, cancellation/refund and attributed audit records. Receipt records in this operations harness are explicitly synthetic fixtures, not a new Paystack verification claim; the actual provider sandbox transaction was verified separately in PAYSTACK.md.
- Rollback SQL suite `supabase/tests/test_order_operations.sql` passes: no-receipt denial, idempotent start, immutable amount, stale conflict, atomic audit, unchanged real order, role revocation and browser/anonymous denial.
- Synthetic users, quotes, payments, test runs and audit rows are removed after the harness; original settings are restored. Tests send no email or funds.

To inspect disposable real-account browser fixtures, use an interactive terminal and run `BUYAM_OPERATIONS_REVIEW=1 npm run test:supabase -- YOUR_PROJECT_REF`. The opt-in harness rejects noninteractive input, then pauses after creating/completing test runs and prints synthetic account addresses plus the temporary origin. Its fixture-only password is declared in the script. Press Enter to resume and clean up; the wait has a10-minute timeout. Do not use it with real user records or run it concurrently with rate changes.

Browser evidence: opened the protected staff queue, purchase/warehouse records and customer delivery/history with independent staff/customer sign-ins. Captures are `.impeccable/review/test-operations-staff-desktop.jpg` and `test-operations-customer-desktop.jpg` at desktop1280; no new mobile certification. The secondary browser-review runner was stopped after capture when its input channel closed; its marked records/accounts and temporary build were removed directly and the original settings restored. The harness now rejects noninteractive review before creating fixtures.

Independent visual review returned SHIP for the two desktop test-lane captures, with no material findings. Mixed sample/demo/test wording was noted as nonblocking. This is scoped desktop signoff, not whole-product certification.

Security advisors show intentional RLS-with-no-policy information for the private server-only tables and the existing disabled leaked-password-protection warning. No unindexed foreign-key warning was reported. Existing launch security work remains pending.

## Still unfinished

Live verified settlement, live purchase gating, provider-backed reconciliation/refunds, shipment/carrier integrations, per-item/partial fulfilment, returns, changed-price customer approval, notifications and public-launch readiness remain separate milestones. Structured delivery contacts and full-history queue pagination were implemented in later milestones; see the current README/build plan. This is a saved full-journey test lane; it does not make the application ready to fulfil real orders.

## Hosted provider-backed acceptance modes

The fixed staging host/database runner supports two opt-in terminal modes:

```sh
npm run test:staging -- sdrdbhqndbhzzjglyevt --delivery-review
npm run test:staging -- sdrdbhqndbhzzjglyevt --refund-review
```

Each mode creates its own disposable customer/staff/cart, completes the existing quotation checks and pauses for an actual Paystack TEST checkout in the browser. Follow the normal saved order button, choose the built-in TEST Success option and return to the saved receipt. Optionally open its test journey through the customer button; repeated starts reuse one run. Press Enter only after the receipt is verified. The runner then verifies the saved provider receipt and exercises the separate test lane through the hosted APIs.

Delivery checks unavailable-item/cost reviews, delay holds/resolution, a concurrent purchase update, warehouse weight, carrier/tracking, every shipment milestone, customer-safe views and fixed accepted amount. Refund checks cancellation hold, duplicate pending requests, staff decline/re-request/approval, full simulated refund and duplicate refund rejection. Each checks attributed activity and the unchanged real unpaid order. There are no merchant purchases, carrier calls or provider refunds.

A second ten-minute pause prints the final test-run ID for browser review by customer and staff. Press Enter again to remove only the tracked synthetic rows/accounts. The user's owner, rates and history remain; Paystack retains normal sandbox transaction history. Interruptions/timeouts are failures even if cleanup passes; never report unobserved provider events as successful replay.

## Actual hosted receipt-backed API results —20October2026

Both new modes completed their hosted API assertions from separate actual Paystack TEST Success checkouts at the saved NGN63,017.50/revision2. The normal browser order button initialized each transaction and returned to **Paystack test verified**. The delivery browser also opened its separate test journey through the saved-receipt button; repeated starts reused the same run. No forged successful receipt fixture was inserted in these runs.

Delivery verified unavailable-item and cost-change reviews, customer-visible holds without private review details, delay/resolution, blocked advancement while held, one successful concurrent purchase update, purchase costUSD42.50, warehouse weight2.450kg stored as2450grams, recorded shippingUSD7.25, carrier/tracking, and every customer-visible milestone through Delivered. The quoted shipping remainedUSD2.50 and the accepted NGN total did not change. The seven milestone events, other-customer denial, customer staff-write denial, private-table denial and attributed staff audit passed.

Cancellation verified a pending request pauses advancement, a duplicate pending request is rejected, staff can decline and the customer can request again, approval cancels the run and exposes a pending full simulated refund, one simulated refund records the full accepted amount/reference, and repeat simulation is rejected. Customer history and audit attribution passed. No Paystack refund API or real transfer was called. Both source real orders remained `not_started` / `awaiting_payment` at the original accepted amount. This is test fulfilment coverage, not real settlement/carrier/refund readiness or Paystack event replay.

Browser confirmation used separate verified customer/staff cookie sign-ins on the hosted site. The delivery customer saw Delivered, the synthetic carrier/tracking and all milestone/delay history. Staff search found the exact delivered run; its expanded private records displayed the saved purchase reference/USD42.50, warehouse receipt/2.45kg, actual shippingUSD7.25 and resolved supplier/cost reviews. The cancellation customer saw the declined and approved decisions, full NGN63,017.50 simulated refund, reference and stopped milestones. Captures are ignored local evidence under `.impeccable/review/hosted-fulfilment/`. Milestone/decision mutations in this run used authenticated hosted APIs; this is not a claim that every staff form was submitted manually or that real carrier/refund integrations exist.

Both hosted runners exited0 after browser review and scoped cleanup. Temporary customers/staff roles, quotes, orders, queued email, quota/activity/audit records, receipt rows and separate test runs were removed. Real owner access, shipping settings and rate history were retained; only normal Paystack sandbox transaction history remains at the provider. No new UI or schema change was needed.
