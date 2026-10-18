# Recoverable product lookups

The website can save product lookups in a private Supabase queue and resume them after a page refresh. A separate worker reads listings, so closing the browser does not cancel an already queued read. This is optional until a supervised worker is configured; current synchronous imports remain available when it is off. Local demo mode uses that synchronous path.

## Enable on a trusted server

1. Apply migrations `20261018131243_product_import_jobs.sql` and `20261018131515_scoped_import_claims.sql`. Both are applied to the connected project.
2. Run a supervised worker with the same server-only Supabase/Firecrawl settings and extraction budget as the app. Set `PRODUCT_IMPORT_JOBS_ENABLED=true` in its environment. `npm run imports:work` handles at most one job; `npm run imports:work -- --watch` polls every five seconds when idle until stopped. Logs contain aggregate counts only. It exits without reading listings when disabled or configured for demo mode.
3. Set `PRODUCT_IMPORT_JOBS_ENABLED=true` for the web app and restart it. Enable only once the worker is healthy; otherwise new reads will queue without being processed. Stop/restart workers when changing their environment. No public worker endpoint, scheduler or service key is added to the browser.

No supervised production worker or scheduler was installed in this milestone, and the local environment flag was not enabled. The existing preview keeps working through the synchronous path. Deployment needs worker supervision, health/error monitoring and real-store queue verification before background mode is enabled for customers.

## Customer behavior

`POST /api/v1/products/import-jobs` accepts a supported product URL and an Idempotency-Key UUID. The server derives the customer from verified Auth, canonicalises the URL and atomically reserves a job plus existing lookup quota. A repeated key/URL returns the same job without another quota charge; changed content conflicts. At most three unexpired queued/running jobs are allowed per customer.

The website saves only a canonical URL, request/job IDs, timestamp and optional cart-line ID in this tab. It polls the owning-customer GET endpoint every three seconds, with real queued/reading messages. Refresh resumes the same job, including after details are ready but before confirmation. The UI stops waiting after 60 seconds and offers Resume saved lookup or manual entry. The worker may continue independently. Manual entry abandons local waiting; it does not promise to cancel an already queued store read. Cart changes still require Save/Add confirmation.

Drafts and jobs expire after one hour. Ready/manual results remain private and are unavailable after expiry; workers opportunistically remove records more than seven days past expiry. Confirming or discarding an item clears its pending draft. A missing cart line prevents a reread from silently turning into an extra cart item on refresh.

When background mode is explicitly disabled, the client uses the existing authenticated synchronous import route. Database/queue errors do not silently trigger another extraction. Extension imports retain their existing synchronous endpoint.

## Worker safeguards

- Private RLS table and service-only SECURITY INVOKER functions with empty search paths. Customers cannot read the table or claim/settle jobs directly. Public responses exclude owner IDs, request IDs, lease secrets, attempts and internal result codes.
- Atomic claims use SKIP LOCKED, random lease tokens and 90-second leases. Stale/expired/wrong leases cannot settle a result. A crashed worker's job can be reclaimed, up to three attempts. Worker failures retry after 10 then 20 seconds; the third failure ends the job. Unsupported/blocked pages use the importer's manual fallback rather than repeated paid retries.
- Optional customer-scoped claims constrain both claiming and housekeeping. Rollback/live tests use this to touch only disposable actors; normal workers omit the filter to process their queue.
- Existing fixed-host URL validation, bounded upstream reads and shared paid-provider reservations still apply to each paid attempt. A failed budget reservation prevents a paid call. Retries may repeat a store/provider request after a crash; the daily budget counts attempts, not successful results.
- Saved results must match the exact requested listing/option. No raw provider errors, customer delivery data or provider credentials are stored in these jobs.
- Reopening a saved result signs any price receipt using its original retrieval time. Refreshing never gives an old price a fresh 15-minute lifetime. Estimates and final quotations retain their existing independent safeguards.

## Evidence

129 unit tests, production build/typecheck, protected API regression, full isolated demo journey and the real Supabase multi-account workflow passed. New checks cover idempotent concurrent enqueue, ownership, inaccessible private rows, worker settlement and unchanged old-price expiry. The rollback SQL suite verifies lease exclusion/recovery, wrong-worker rejection, three-attempt and active-job limits, expiry and public-role denial. Independent counts found zero lookup jobs after cleanup.

Browser QA used a separate synthetic queue transport, not real store reads: queued → reading → refresh → ready → refresh → one confirmed cart line, followed by an interrupted second job and manual recovery with the original cart preserved. Fixture counters showed two distinct jobs for those two intentional reads despite refreshes. Desktop/mobile finish review returned ship with no material fixes. The fixture was removed. No new paid extraction, email or payment was used for these queue checks.

An initial rollback test that temporarily rescheduled all existing jobs was rejected by automatic approval and did not run. It was replaced with customer-scoped claims and writes; that narrower suite passed.

Database advisors reported the intentional private-table RLS/no-public-policy INFO and existing unused-index INFO. The pre-existing Auth leaked-password warning remains a deployment setting; [Supabase guidance](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection).
