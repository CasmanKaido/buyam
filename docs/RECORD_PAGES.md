# Full-history record lists

Customer Quotes, Orders and History and staff quotation/order/test-order queues now search and filter before paging. Each response contains at most25 records, a matching total, page count and scoped overview counts. Previous/Next retain active filters; changing filters resets client queues to page1. Customer list filters are shareable URL parameters.

The applied migrations are `20261018013719_record_pagination.sql` and `20261018014347_record_page_service_access.sql`. Remote/local versions match. The second keeps the query SECURITY INVOKER and removes an unnecessary read of the protected Auth users table; verified identity is supplied by the API. It does not broaden database privileges.

## Access and behavior

- All routes verify the current account; staff scope checks assigned database roles. The service-only RPC also checks staff roles and restricts customer rows/related records to the supplied verified identity.
- Direct authenticated/anonymous execution of the internal browse function is denied. Only the server supplies actor/scope. Raw quote hashes and internal operations are removed from customer results and related-record projections.
- Quote status and order queue/stage, attention, active/history filters run across the scoped dataset. Staff cards/queue counts represent that full scope, not the current25 rows.
- Literal, case-insensitive search requires all whitespace-separated terms. It supports product/reference/options and, for orders, quote/tracking/carrier identifiers. Staff can additionally search customer email and purchase/warehouse references. Customer searches exclude those staff-only fields.
- Ordering is newest creation time then ID, both descending. Page size is fixed25. Page inputs are1–100000; searches are bounded to200 characters. Out-of-range pages clamp to the last available page. Search text is bound data, never SQL or an expanded wildcard.
- Offset pages are deterministic for an unchanged dataset. New records or edits between requests can move page boundaries; refresh or search for a specific reference when reconciling live work. Counts and rows within one database call share a statement snapshot.
- Staff search waits200ms, aborts superseded requests, and discards stale responses. Loading, failure/retry, empty results and disabled boundary controls are explicit.

Overview/action/cost/activity panels remain recent-record previews; customer and owner overviews now say so. Inbox pagination and complete aggregate analytics are separate work. Legacy API calls without `paged=true` retain their compatible newest100 array response. Use `paged=true` on `/api/v1/quotes`, `/api/v1/admin/quotes`, `/api/v1/orders`, `/api/v1/test-orders` for full lists.

## Verification

99 unit tests, production build/typecheck, isolated production authentication/privacy tests and the full demo journey passed. Rollback SQL creates127 older requests and verifies final-page reachability, non-overlapping pages, search/status before paging, scope privacy, literal punctuation and private RPC grants. Unit tests separately cover equal-timestamp ordering. That suite now runs query checks as service_role; the initial postgres-only run missed an Auth-table permission mismatch, which the follow-up migration corrected.

Browser checks reached the oldest record on page6, moved Previous, searched it from a middle page, reset staff search to page1 and verified empty order filters/disabled paging at desktop and390px mobile widths. A fresh review identified status-only empty copy that incorrectly implied a first-time account; it was corrected, recaptured on desktop/mobile and the reviewer scored that fix resolved with disposition ship. Live multi-account127-record archive verification passed, including last-page reachability, search/status before paging, private quote projections, customer isolation, order/test-order pages and complete fixture cleanup. The scoped Impeccable documenter confirmed the existing design system can stay unchanged; no new CSS or raster assets were introduced. Disposable local fixtures were removed without modifying the main preview.

Repeat the browser fixture with `npm run preview:recovery -- --pages`, the rollback SQL in `supabase/tests/record_pages.sql`, and live verification with `npm run test:supabase -- PROJECT_REF`.

Database-only RLS/no-policy notices remain intentional for private server tables. The existing [Auth leaked-password protection warning](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection) remains a launch setup item. Broad literal searches and exact counts scan matching scope; large-scale performance tuning and hosting-edge limits remain separate deployment work.
