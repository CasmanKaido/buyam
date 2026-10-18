# Durable quotation notifications

Approval and revision now insert their `quote.ready/<quote-id>/<revision>` email job inside `commit_workflow`, alongside the quotation, audit and related order changes. An outbox insertion failure rolls back that operation. No provider call runs inside a customer/staff request. The recipient comes from the saved quotation; the continuation secret is supplied only by trusted server code and retained privately in the queued body. Revoked links are never recreated.

The applied migration is `20261018015124_durable_email_outbox.sql`. Existing unsent rows are marked `failed/legacy_review_required`, because an earlier delivery may have reached the provider without its database acknowledgement. Existing sent rows stay sent. The migration neither sends nor backfills mail.

## Delivery remains paused

`EMAIL_DELIVERY_ENABLED` defaults to false. No scheduler is installed and no real email was sent during verification. Demo approvals do not create live jobs. Configuring a verified sender/domain, testing an actual inbox, and arranging a scheduled worker remain deferred.

When email setup is authorized, configure the server-only `RESEND_API_KEY`, `EMAIL_FROM`, and `EMAIL_DELIVERY_ENABLED=true`, then run `npm run mail:deliver` from a trusted server environment. Each invocation claims at most one sendable job; a future scheduler can invoke repeatedly. Do not enable it casually: it processes the pending customer queue. The delivery command prints only aggregate progress, never recipients, bodies or secrets.

## Recovery rules

- Claim uses row locks with SKIP LOCKED, a random lease token and a two-minute lease. An expired worker can be recovered; a stale/incorrect lease cannot acknowledge a job.
- Provider HTTP requests time out after15 seconds. The job ID is the stable provider idempotency key. Sender is frozen at first claim so configuration changes cannot alter the retry payload.
- Network failures, malformed success replies, HTTP429 and5xx retry with exponential backoff, capped at one hour. Other provider HTTP errors fail for private operational review. Attempts stop at six or23 hours after first attempt, within [Resend's24-hour idempotency window](https://resend.com/docs/dashboard/emails/idempotency-keys).
- Expired, superseded, revoked or no-longer-approved quotes become obsolete instead of sending a stale offer. A lease only covers a short delivery attempt; a simultaneous quote change can still occur after claim. Link expiry/revocation and acceptance checks remain authoritative when the customer opens it.
- `sent` records provider acceptance, not inbox delivery. Delivery/bounce webhooks, real-inbox verification and alerting remain outstanding.
- Queue access and claim/settle RPCs are service-role only, with RLS retained and SECURITY INVOKER functions. Customer/staff list responses never expose queued bodies. Owners can inspect private status summaries at `/admin/email-status`, filtering by recorded status or exact quotation ID and paging through25 records. Operations staff and customers cannot access this screen or its endpoint. It hides recipients, subjects, bodies, sender addresses and lease tokens; provider acceptance is explicitly distinct from inbox delivery. Refresh, filters and quotation links only read records. Manual retry remains unimplemented; trusted operators must review provider records before any recovery action. Do not blindly reset failed jobs or replay a previously attempted message outside the deduplication window.

Safe private status inspection (no message body or recipient):

```sql
select id,quote_id,quote_revision,status,attempts,next_attempt_at,
       lease_until,last_result,created_at,sent_at
from public.email_outbox order by created_at desc limit 100;
```

## Verification

`npm test` covers disabled/configuration gates, provider success/retry/permanent failure, network/malformed responses, acknowledgement failure and revoked-link message generation. The production API regression checks notification payload and approval are in the same RPC and no separate outbox insert occurs.

`supabase/tests/email_outbox.sql` is rollback-only and asserts atomic failure, one job per approval revision, optimistic conflict protection, lease exclusion, stale/expired acknowledgement rejection, crash recovery, fixed retry sender, backoff, success, attempt/time limits, expiry/supersession/revocation and public-role denial. It temporarily moves existing pending jobs out of claim scope within the transaction, then rolls back everything. It performs no external HTTP calls.

The live synthetic multi-account journey also checks the queued approval's pending state, event key, zero attempts and working continuation link, then removes its temporary users and business records. Email sender/inbox checks are deliberately deferred.

Advisor review found no new security warnings: the11 existing RLS/no-policy notices are intentional for server-only tables. The existing Auth leaked-password-protection warning remains a deployment task ([remediation](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection)). Performance review reports the existing staff-activity index and the new due-job index unused at this small test volume ([advisor explanation](https://supabase.com/docs/guides/database/database-linter?lint=0005_unused_index)); retain the due-job index for scheduled queue scans.

Verified result:103 units, production build/typecheck, API regression (same-transaction notification), complete demo journey, new outbox rollback suite, live multi-account Supabase walkthrough and zero-row connection checks passed. The demo test's outdated empty-list copy expectation was updated to match the existing filter UI. The supplemental legacy SQL rerun passed auth/shopping before the connector began returning `Invalid or expired requestState` on the Paystack SQL request; that supplemental run is incomplete. The actual live Paystack/test-operations application journey passed. No actual email provider call was made.


## Owner status screen —18October2026

`GET /api/v1/admin/email-status` requires an authenticated owner before any status query. Exact UUID and status filters apply before counting and paging; pages sort by creation time plus job ID and clamp requests beyond the final page. The query selects only whitelisted fields and applies a second projection before returning them; unknown result strings are omitted. No new database grants or migrations were needed. The owner sidebar exposes the screen; normal demo remains empty because demo approvals do not create email jobs.

The banner reports paused, missing configuration, enabled or demo mode from server settings. Enabled means configured flags, not a worker heartbeat or proven delivery. A separate supervised worker is still necessary. Rows distinguish queued/retrying, active delivery leases, expired leases waiting for recovery, provider acceptance, stopped attempts, uncertain legacy history and obsolete quotes. Failed rows provide review guidance rather than a replay button.

A disposable browser fixture is available through `npm run preview:recovery -- --email-status`. Its saved statuses are synthetic previews in a copied app; it never invokes a provider or touches the real queue.
