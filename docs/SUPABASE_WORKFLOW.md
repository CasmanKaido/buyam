# Supabase shopping workflow

Implemented 17 October 2026. Local demo data stays in `.buyam/demo.json`; it is never uploaded or assigned to real customers.

## What is persisted

- Submitted cart line items, listing snapshots, package measurements and per-quote shipping calculations.
- Quote versions, clarification/reply history, rejection reasons, review start/time estimate and current acceptance.
- One unpaid order per quote, its accepted price/cart/address snapshot, customer-facing updates and cancellation decisions.
- Owner-controlled shipping rules and review time, with attributed setting history.
- Customer inbox read markers and attributed staff actions. Inbox content derives from saved customer-facing quote/order history.

Draft cart edits remain in tab storage until submission. There is no cross-device draft-cart sync.

## Access and transactions

`lib/workflow-store.ts` loads a single quote/order, one authenticated customer's records, settings, or a staff list. Customer response projections exclude token hashes, email/address on quote capability reads, approver identity and private operations records. Owning-account authentication is required for order details, inbox changes and cancellation requests. Staff roles come from `staff_roles`; user-editable metadata cannot grant access. Rates/review-time writes and the owner overview require `owner`.

`commit_workflow` is a `SECURITY INVOKER` function executable only by the server's service role. It locks settings and changed records, compares loaded versions and commits quote/order/activity changes atomically. Acceptance creates the order in the same transaction; a unique `orders.quote_id` prevents duplicates. Revision reopens the existing unpaid order, preserves the old quote snapshot and requires current-version acceptance. Stale writes fail and require refresh; they are not silently retried. Owner setting updates also append rate history in the same transaction.

All tables have RLS. New order documents, settings, rate history and staff activity have no browser grants or browser policies: authenticated server endpoints enforce the appropriate roles and return projections. Read-only inbox markers have an ownership policy. New safe quote fields inherit the existing customer ownership policy and column-limited grants. No security-definer function or broad customer JSON grant is used.

List workspaces retain the newest-100 limit (staff activity loads up to 1,000 and displays 50). Pagination and complete aggregate reporting remain pending; current overview counts are for the loaded records. Single-order and single-quote access do not rely on list membership.

## Live payments remain disabled

Live orders cannot contain `demo_verified`, sample-paid state, simulated payment attempts/refunds or paid fulfilment stages. Database checks reject these values even through the service role. There is no live checkout/refund endpoint. A future verified payment provider needs a separate reviewed migration and provider-specific transaction path before purchasing/shipping stages can be enabled. Acceptance is not payment.

The complete purchasing-to-delivery/refund journey remains testable only in the local demo. Operational update history is durable in Supabase, but real paid shipment progression is not enabled yet.

## Migrations and checks

Applied on BuyAm (`sdrdbhqndbhzzjglyevt`):

- `20261017150649_shopping_workflow.sql`
- `20261017151154_order_document_integrity.sql`
- `20261017151848_workflow_conflict_response.sql`
- `20261017152058_workflow_foreign_key_indexes.sql`

These are additive to the original quote/auth migrations, apart from extending the quote status constraint. Historical issued totals are preserved. Existing accepted legacy records are not automatically turned into orders; no such records existed in this project at migration time.

Read-only connectivity: `npm run check:supabase` checks ten Auth/schema endpoints without displaying keys or records. SQL policy/integrity checks: `supabase/tests/auth_rls.sql` and `supabase/tests/shopping_rls.sql` create fixtures inside rollback-only transactions. The shopping suite checks private tables/function execution, inbox ownership, incomplete identities, simulated payments, unpaid purchases, stale settings and transaction rollback on invalid staff attribution.

Opt-in live acceptance: build first, then `npm run test:supabase -- sdrdbhqndbhzzjglyevt`. It creates marked synthetic customer/staff/owner accounts, disables email sending, tests separate sessions, cart/package pricing, quote revision/acceptance races, private order projections, inbox read persistence and unpaid cancellation. Cleanup removes only its tracked quotes/orders/history/users. Temporary setting changes restore the original snapshot only when its expected version still matches; concurrent real setting changes cause an explicit cleanup failure instead of being overwritten. Never run this automatically in CI or against an unspecified project.

Local checks: unit tests, typecheck, build, fake-provider production Auth checks and isolated demo acceptance. Browser preview checks use the existing local demo; these do not certify delivered email, physical devices or a real owner session.

## Still required before a pilot

- Verify the real owner's email and assign its protected owner role. No existing verified real users/staff roles were present at the start of this migration.
- Configure and verify Auth/quotation email, durable outbox retries/visibility and milestone notifications. Approval/outbox insertion is still not atomic.
- Add durable abuse/spend controls, creation idempotency and expiring/revocable capability recovery. Original request capability hashes still lack their own expiry.
- Confirm carrier rates, package/consolidation policy, terms, addresses/recipient phone and accepted pricing/refund policies.
- Verify live eBay retrieval, pagination, hosted deployment, backups and monitoring.
- Rotate credentials previously pasted in chat and confirm replacement locally; no credential values are recorded here.

Security advisor: all public tables have RLS; six informational “RLS enabled, no policy” notices describe deliberately server-only tables. [Supabase explanation](https://supabase.com/docs/guides/database/database-linter?lint=0008_rls_enabled_no_policy). The project also has an existing warning for disabled leaked-password protection; review [Supabase password security](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection) before launch. This work does not change Auth account settings or certify public-launch readiness.

## Verified results

74 unit tests, typecheck and production build passed. Fake-provider production authentication checks passed, as did isolated demo HTTP acceptance (13.25s). The complete opt-in live test passed with four separate temporary customer/staff/owner identities plus an independent second customer session. Concurrent approval and acceptance each produced exactly one success; stale requests returned a conflict. One durable order was reused for the revised quote; the original shipping/price history remained intact. An unpaid purchase attempt and production demo checkout were blocked. Customer-safe notes, inbox read persistence across sessions, cancellation, expiry, staff-role revocation and recovery cookies passed. All tracked synthetic users/quotes/orders/outbox/audit/activity/rate history were removed and original settings restored. No email or funds moved.

Live SQL auth and shopping isolation/integrity suites passed with rollback. Initial concurrency tests exposed intentional `40001` exceptions being automatically retried by the Data API, leading to request timeouts. The follow-up migration uses explicit `PT409` conflicts; the full live test then passed. See [PostgREST custom error statuses](https://docs.postgrest.org/en/stable/references/errors.html#raise-errors-with-http-status-codes). The live harness now snapshots the production build into a private temporary directory so workspace rebuilds cannot change a running test.

Browser inspection confirmed the preserved local-demo account and rates/timing workspaces load correctly. Real multi-account workflows were verified through production HTTP endpoints; no physical-device or live multi-session browser certification is claimed.

After indexing, performance advisors report no unindexed foreign keys. New/empty-table indexes are retained despite informational [unused-index notices](https://supabase.com/docs/guides/database/database-linter?lint=0005_unused_index). Final cleanup verification found zero quotes/orders/test users/staff roles/rate-history records and restored the original unconfigured settings at version0. Production rates therefore still need explicit owner configuration; no sample rate was copied into Supabase.
