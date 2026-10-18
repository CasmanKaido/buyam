# Shared request limits

The server now reserves usage in Supabase before product lookups, paid extraction, or new quotation creation. Reservations are serialized across application instances; restarts do not reset production allowances. RLS and grants keep counters and the reservation function private to the server. No browser-supplied account IDs or forwarding headers choose a quota identity.

| Operation | Per verified account | Site-wide |
| --- | --- | --- |
| Product lookup | 10/minute and 60/UTC day | 100/minute |
| Paid extraction attempt | 30/UTC day | `FIRECRAWL_DAILY_LIMIT`, default 100/UTC day |
| New quotation | 10/10 minutes and 30/UTC day | 100/minute |

These are aligned fixed windows, not rolling windows. Boundary bursts remain possible. Counters expire by window and inactive rows are removed opportunistically after two days. Stored fields are action, account UUID or `global`, window and count; no raw IP, product link or delivery contact is added.

`FIRECRAWL_DAILY_LIMIT` is server-only, accepts 0–10000, and counts attempts, including unsuccessful provider calls. Zero disables paid extraction; malformed values disable it safely. Configure the same value on every instance. This is an attempt ceiling, not a currency-denominated spending guarantee; provider credit/billing controls still apply.

The paid slot is reserved only when enrichment is needed and a key exists. Budget exhaustion or a quota-check error returns the direct-page result/manual fallback without contacting Firecrawl. Direct lookup quota failures stop before contacting the store. A per-process concurrency cap of three additionally limits simultaneous work on each server; it is not a distributed concurrency guarantee.

Quotation usage is reserved inside the creation transaction. A failed transaction rolls back its allowance. Existing submission IDs are resolved before quota checks, so saved-request recovery and idempotent retries remain available after the new-request quota is exhausted. Changed contents under a saved ID still return a conflict.

Quota denials return HTTP 429 with a positive `Retry-After` in seconds and no-store caching. Database failures return 503 for lookups/new submissions. Import and quotation JSON bodies have streaming byte limits (6000 and 64000), including when Content-Length is missing or understated. Manual cart entry, saved quote reads and existing order operations are unchanged. Local demo mode uses the same policy in its separate file store.

## Verification

94 unit tests, production build/typecheck, production authorization regression and complete demo workflow passed. SQL rollback tests verify account isolation, expired windows, denial without consuming other allowances, paid-extraction caps, server-only access, quote rollback and retry exemption. Live Supabase admitted exactly 10 of 12 concurrent lookup reservations, rejected the next HTTP lookup/new quotation with Retry-After, denied browser counter/RPC access and allowed a saved quotation retry after exhaustion. Full multi-account workflow and cleanup passed. Site-wide counters retain test attempts as usage accounting; synthetic account counters and business fixtures were removed.

Migration: `20261018003758_shared_request_limits.sql`. Tests: `supabase/tests/usage.sql`, `supabase/tests/submissions.sql`, `npm run test:supabase -- PROJECT_REF`.

## Remaining launch work

This is application abuse and extraction-cost protection, not network denial-of-service protection. Configure hosting-edge/IP limits, signup/email bot controls and monitoring before public launch. IP identity is deliberately not inferred from untrusted request headers. Quote-link expiry/revocation, reliable notifications, pagination, email configuration and live payment/fulfilment gates remain separate work.

The database advisor's no-policy notice is expected for this deliberately server-only table; [RLS guidance](https://supabase.com/docs/guides/database/postgres/row-level-security) explains grants and policies. The existing [leaked-password protection warning](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection) remains an Auth setup item.
