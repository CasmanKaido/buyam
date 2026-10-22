# BuyAm

- [Product requirements](docs/PRD.md)
- [Step-by-step build checklist](docs/BUILD_PLAN.md)
- [Demo acceptance results](docs/DEMO_ACCEPTANCE.md)
- [Vercel staging setup](docs/VERCEL_STAGING.md)
- [Mobile browser acceptance](docs/MOBILE_ACCEPTANCE.md)

A Next.js/TypeScript foundation for assisted US shopping and delivery to Nigeria. The same versioned JSON endpoints can serve a future Expo mobile client.

## Current implementation

- Supabase Auth email/password signup, verification, sign-in/out, confirmation resend and password recovery.
- Account request history, verified-email ownership and server-enforced staff/owner roles.
- Atomic staff approval attribution and database audit events.
- Product-link request form with explicit manual product-detail intake (Amazon.com and eBay.com only).
- Supabase-backed requests with hashed 256-bit capability tokens; no customer secrets stored as plaintext in the quote table.
- Waiting page with elapsed time and polling every 10 seconds.
- Authenticated staff queue; six-part USD breakdown, recorded exchange rate, integer NGN kobo total, 24-hour quote expiry.
- Staff can explicitly apply current owner fees and FX to a verified product total, then confirm package measurements and charges before approval. [Staff pricing preparation](docs/STAFF_QUOTE_PRICING.md).
- Approval updates visible to the customer; optional Resend email containing a separate secure continuation token.
- Persistent email outbox; unsuccessful sends remain pending for operational recovery. No scheduled retry worker yet.
- Owner-only `/admin/email-status`: read-only notification status, attempts, filters, pagination and review guidance. Recipients, bodies and private links stay hidden; delivery remains paused.
- Server-validated acceptance; payment is deliberately unavailable.

## Local demo

To build and try the shopping flow without Supabase, set `BUYAM_DEMO_MODE=true` in `.env.local` and run `npm run dev`. No Supabase credentials are required in this mode.

- `/`: link-first intake, then editable item confirmation and delivery details. Use **Try a sample item** for sample details under Amara Okafor’s account.
- `/account/updates`: customer updates inbox for the latest 100 quote approvals/revisions, staff questions and order/shipment/cancellation/refund events. Filter unread updates, mark individual or shown items read, and reopen the relevant quotation/order. Read markers persist locally per customer; no email or push is sent.
- `/account`: customer dashboard with next steps, quotations, active orders and completed/cancelled history. Acceptance/reply/demo-checkout links are highlighted; cancellation, refund and tracking status are visible at a glance.
- `/admin`: configurable USD/kg shipping rules and staff-confirmed package measurements for cart quotations; saved calculations carry to customer/order/checkout. See [weight-based shipping](docs/WEIGHT_BASED_SHIPPING.md). Also a searchable quotation workspace with status filters, clear next actions and expandable pricing forms.
- `/admin/overview`: owner demo overview of outstanding stages, pending cancellations/refunds, attention links, accepted-quote versus recorded product/shipping costs in USD, and new attributed staff actions. Missing costs stay explicit; comparisons are not profit. Refresh the snapshot for updates. This shares the sample staff identity and is unavailable in production.
- Order queues group awaiting-customer, purchase, shipment, refund and closed work. Search items/IDs/store references/tracking, filter status or Needs attention, and open controls for the next step. Pending cancellations, unresolved issues and pending refunds appear first. Queue links support `?queue=purchases`, `shipments` or `refunds`.
- `/admin/orders`: sample purchase/shipment controls, tracking details, customer notes and delay resolution. Record store order references and full-order USD purchase costs, warehouse receipts/package weight, and actual USD shipping costs. Pause unavailable items or cost changes for review; fulfilment resumes only after a recorded resolution. Internal records stay out of customer responses.
- Customers can request cancellation on undelivered sample orders. Requests pause checkout/fulfilment until staff approve or decline with an explanation. Approval stops the order; staff can record one full simulated refund for a paid sample order. No real funds move.
- On an accepted order, **Review demo checkout** shows the saved NGN total and address. Simulate success, failure or cancellation; success enters the sample purchase queue. No payment provider or card details are involved.
- Accepted quotes create an order under `/account`. New orders await payment; the seeded SSD order has explicitly simulated payment for testing the purchase-to-delivery timeline. No funds are collected.
- Staff can request clarification; customers reply on the quote page, which returns the request to review.
- Staff can decline a request awaiting review or customer details with a required customer-facing reason. The closed request retains its conversation and decision time, appears in the account/inbox and offers a new-item link. Approved quotations/orders use their existing revision/cancellation paths instead. Declines also appear in the owner activity log.
- Staff can revise approved/accepted quotations with a required reason. Customers see each price version and must accept the current version; an earlier acceptance cannot carry over.
- Request, approve and accept quotations using the same application flow. New demo requests persist across reloads/restarts in ignored `.buyam/demo.json`.
- Use **Reset sample data** in the demo banner to start again. Reset affects only the local demo file.

Product details and the current intake step survive reloads in this tab; addresses, account emails and tokens are not saved in that draft. The same link import, cart quotation, history and unpaid-order flow now runs with Supabase outside demo mode. Draft cart items remain in this browser tab until submission; submitted cart snapshots are stored in the database.

Demo mode works only under `next dev`; production builds always enforce real authentication. Demo calls do not access Supabase or send email. Sample people, addresses, prices and rates are illustrative. Payment collection remains disabled.

`npm run test:demo` starts a temporary development server and checks this flow with unusable provider credentials, including concurrent approval/acceptance, order creation, revision acceptance, simulated checkout outcomes/retries, shipment tracking and payment guards. The suite creates a temporary application snapshot and does not stop the preview server.

Set `BUYAM_DEMO_MODE=false` and restart development to return to Supabase.

## Local setup

1. Install Node.js 24 and run `npm ci` using the committed lockfile.
2. Follow [Supabase connection and authentication setup](docs/SUPABASE_SETUP.md) using your existing project: apply all migrations, configure Auth email templates, populate `.env.local`, and grant the first verified staff account.
3. Set APP_ORIGIN to your web origin. For quotation email, configure Resend, verify a sending domain, and set EMAIL_FROM and RESEND_API_KEY. Supabase signup/recovery email uses its separate Auth sender settings.
4. Run `npm run dev` (Webpack development server). Sign in/create an account: `/login`. Customer history: `/account`. Staff: `/admin`.
5. Run `npm test`, `npm run typecheck`, `npm run build`, then `npm run test:integration` before deployment. Run the database policy checks and live account walkthrough in the setup guide after connecting Supabase.

## API v1

- POST /api/v1/quotes: verified session or bearer Supabase access token; url, product, quantity, variation, address. Notification email and customer ID come from verified Auth identity. Returns id and capability token once.
- GET /api/v1/quotes?id=UUID: owning account or bearer quotation token. Without id, returns the signed-in customer’s last 100 requests. Returns customer-safe quote fields.
- GET /api/v1/admin/quotes: verified staff/owner session or bearer Supabase access token; last 100 requests.
- POST /api/v1/admin/quotes: verified staff/owner session or bearer Supabase access token; id, expectedVersion, fx, confirmed package shipping inputs for carts and breakdown `{product,usDelivery,international,customs,localDelivery,service}`. All charges are totals for the full quantity in USD. Approves a requested quotation once and attempts email.
- POST /api/v1/accept: owning account or bearer quotation token; body `{id, revision}`. Atomically accepts only the current unexpired approved quotation and creates or refreshes its unpaid order.

Capability links use a URL fragment so their secret is not sent in the initial page URL. API reads are no-store. Never add third-party scripts to quotation pages without reviewing token exposure.

## Required before public launch

- Apply and verify the Auth migration, email configuration, staff roles and customer isolation against the live Supabase project.
- Add request throttling and bot protection, and verify the configured Auth email flow before accepting untrusted traffic.
- Independent product import and multi-item quotations now support both demo and Supabase persistence. See [product import setup and limitations](docs/PRODUCT_IMPORT.md). Production payment collection and paid fulfilment remain unavailable.
- Connect a shipping partner and real price rules; obtain business terms for customs, changes, refunds and quote expiry.
- Extend the verified Paystack sandbox into live settlement, reconciliation and refunds after merchant/hosting readiness. Acceptance is not payment; test receipts never start purchasing.
- Connect verified payment handling before enabling live purchase/shipment transitions; the full paid fulfilment/refund journey remains demo-only. Add milestone notifications.
- Add automated outbox retries and monitoring; email dispatch currently reports delivery submission only, not inbox receipt.
- Verify account recovery across browsers/devices and implement the native client auth UI before native rollout.
- Complete live database integration, Auth email delivery and multi-session browser QA.

## Deployment state

The earlier browser-only prototype remains in `dist/index.html` with its existing Sites identity in `.openai/hosting.json`. It is not this server application. The Next.js application needs server hosting (e.g. Vercel); do not deploy only `dist/` expecting the API to work. If using Sites hosting, migrate through its supported Vinext server starter and revalidate the API first. No production backend is live yet.

Dependencies are installed and locked. Auth implementation includes unit and isolated HTTP integration checks; the live Supabase migrations and SQL isolation tests passed. Server credentials and the live synthetic-account request/approval/acceptance and recovery-callback walkthrough are verified. Real owner setup, delivered email, waiting-page browser checks and abuse controls remain pending. See [BUILD_PLAN](docs/BUILD_PLAN.md) for milestone evidence.

CI runs tests, type checking, the production build, authentication integration and isolated demo checks on pushes and pull requests. Use `npm run typecheck` locally.

## Persistent shopping workflow — 17 October 2026

Supabase now stores submitted multi-item carts, customer conversations, quote versions, weight-based shipping snapshots, unpaid orders, customer inbox read markers, owner rate history and staff activity. Acceptance and order creation commit together with version checks. Rate and review-time writes require the owner role; staff can read settings and prepare quotes. Internal order JSON is server-only; customer endpoints remove operations records. See [persistence and verification](SUPABASE_WORKFLOW.md).

Stable endpoints: `/api/v1/quotes/actions`, `/api/v1/orders`, `/api/v1/orders/cancellations`, `/api/v1/inbox`. Older `/api/v1/demo/*` aliases remain available only in local demo mode. Simulated checkout/refunds cannot operate on Supabase records. Live orders stay unpaid and purchasing is blocked until a payment provider is integrated.

## Paystack sandbox — 17 October 2026

Paystack hosted test checkout is implemented for Supabase-backed unpaid orders. Configure the server-only `PAYSTACK_SECRET_KEY` with an `sk_test_` key. Quotes keep their saved NGN kobo amount; initialization is authenticated and idempotent, return verification calls Paystack from the server, and the webhook validates exact-body signatures and duplicate delivery. Sandbox receipts are separate from real order payment state and never start purchasing. Live keys are rejected. The local demo retains its existing simulation. See [Paystack setup and checks](docs/PAYSTACK.md). Crypto and email remain deferred.

## Browser extension

An unpacked Chrome extension adds a BuyAm product panel and cart overlay to Amazon/eBay pages, then hands confirmed items into the website quotation flow. Run `npm run build:extension`, then load `extension/unpacked` at `chrome://extensions`. See [extension setup, evidence and remaining store checks](docs/EXTENSION.md). A local component preview is available with `npm run preview:extension`; installed Chrome testing and Web Store publication remain pending.

## Persistent test order operations —17October2026

Verified Paystack test receipts can open a separate saved test journey. Staff use `/admin/test-orders` for purchase costs/references, warehouse receipts/weight, dispatch/tracking, delivery, delays/reviews and cancellation/simulated refunds. Real orders remain unpaid and no funds or physical fulfilment occur. Migration `20261017175048_test_order_operations.sql` is applied. The expanded real Supabase multi-account walkthrough and rollback permission tests passed. See [test operations scope and checks](docs/TEST_OPERATIONS.md). Live settlement/refunds and public launch remain pending.

## Structured delivery contacts —17October2026

New requests require recipient name, Nigerian mobile, state/FCT, city and street address, validated server-side and saved through quote/order/test-fulfilment snapshots. Staff and owning customers see the contact; shared capability-only responses do not expose it. Old requests retain their saved addresses. Migration `20261017185125_delivery_contacts.sql` is applied. See [delivery scope, privacy and verification](docs/DELIVERY_CONTACTS.md). This validates format, not phone reachability or courier coverage.

## Quotation retry protection —18October2026

Quotation creation now saves a customer-scoped submission key in the same transaction as the request. Retries reuse the saved quotation; conflicting details cannot overwrite it. The website can recover an unfinished submission after refresh and offers an explicit choice to start another request. See [request retry behavior and verification](docs/REQUEST_RETRIES.md). Live payment remains disabled.

## Shared request limits —18October2026

Product imports and new quotations now have persistent account/site quotas. Paid extraction has a shared daily attempt ceiling, configured with server-only `FIRECRAWL_DAILY_LIMIT` (default100; zero disables paid extraction). Saved quotation retries bypass the new-request quota, and extraction exhaustion preserves direct/manual fallback. See [limits, verification and remaining edge controls](docs/REQUEST_LIMITS.md).

## Quote link lifecycle —18October2026

Original request links now have a seven-day lifetime and owning customers have a **Shared quote links → Turn off shared links** control. Account access remains available. Supabase migration `20261018012706_quote_link_lifecycle.sql` is applied. Local checks, all rollback SQL regressions and real multi-account link/quotation/order checks passed. Temporary test data was removed. See [status and verification steps](docs/QUOTE_LINKS.md).

## Full-history lists —18October2026

Customer quote/order/history and staff request/order/test-order lists now search and filter the full scoped database, with25 results per page and Previous/Next controls. Overview panels remain labelled previews. See [record-list scope and checks](docs/RECORD_PAGES.md) for API compatibility, privacy and verification.

## Durable quotation notifications —18October2026

Approval/revision and their private email jobs now commit together. A separate, explicitly enabled worker supports leased claims, stable provider deduplication, bounded retries and stale-quote suppression. Sending remains paused and no scheduler is installed. Real sender/inbox verification, staff outbox UI, bounce handling and order milestone mail remain outstanding; F05 is partially resolved, not launch-complete. See [notification operation and checks](docs/EMAIL_OUTBOX.md).

## Import identity and package accuracy —18October2026

Preserve validated eBay selected-option links, match the requested structured product/offer, withhold ambiguous/aggregate prices, prefill explicit item options and prevent separate measurement reads from forming a fake complete package. Provider error-page and listing-identity checks retain safe direct/manual fallback. No new paid provider calls or database changes are part of this milestone. See [scope and remaining live coverage](docs/PRODUCT_IMPORT.md). F09 remains partially open for fresh store coverage, customer confirmation and durable background retrieval.

## Live import sample checks —18October2026

Budgeted live Amazon/eBay reads now have a reproducible `test:imports:live` command. A measurement returned by the extraction service must match a quoted, explicitly labelled/unit-bearing line in the scraped page before BuyAm retains it. The sample imported an Amazon price/colour and an eBay selected size/price; another eBay price and all shipping-package measurements remained unknown. See [observed results and remaining coverage](docs/PRODUCT_IMPORT.md).

## Reusable standard packages —18October2026

Staff can explicitly save verified per-unit packages from approved quotes, with exact product/option matching, source notes, private versioned audit,90-day expiry and disable/reverify controls. Matching future admin quote preparation prefills measurements and recalculates shipping with current rules. Existing prices are not reused, and staff still confirms suitability before issuing quotes. Migration `20261018074423_reusable_packages.sql` is applied. See [workflow, checks and remaining automation](docs/REUSABLE_PACKAGES.md).

## Owner pricing and cart estimates — 18 October 2026

Owner-managed FX expiry, explicit allowances and service fees now support a non-binding customer delivered estimate using recent signed USD prices, exact verified packages and current shipping rules. Missing, edited or expired inputs require staff review. Actual pricing remains unset; approved quotes and payments remain independent. Migration `20261018080549_estimate_pricing.sql` is applied. 118 unit tests, build/typecheck, protected API, rollback SQL, full demo and live Supabase workflow passed; synthetic records were removed. See [setup, safeguards and remaining automation](docs/CART_ESTIMATES.md).

## Automatic reference rate and listing recovery — 18 October 2026

Owner pricing supports an opt-in daily USD/NGN reference plus an explicit fixed NGN addition per dollar. Source, publication time and resulting rate are visible; server-derived values reject browser-supplied feed data, stale inputs fall back to review, and existing quotes/payments stay fixed. Cart items can reread their listing, then explicitly save refreshed details or cancel without losing the line/quantity. Actual business pricing remains unset. See [setup, caching, limits and verification](docs/AUTOMATIC_EXCHANGE_RATE.md).

## Recoverable product lookups — 18 October 2026

Optional private product jobs now support idempotent submission, customer-scoped reads, bounded leased worker recovery and refresh-safe website confirmation. Reopening results preserves the original listing-price lifetime; blocked pages retain manual fallback. Both migrations are applied. 129 unit tests, build/typecheck, API regression, full demo, scoped rollback SQL and live multi-account checks passed. Desktop/mobile review: ship. No worker/scheduler is installed or background flag enabled; current synchronous reads continue until supervised deployment. See [operation and evidence](docs/PRODUCT_LOOKUP_JOBS.md).

## Payment recovery —20October2026

Staff can inspect private TEST receipts at `/admin/payments`. Bounded recovery verifies pending Paystack transactions with leases, backoff and explicit review after retry exhaustion.148 units, build, protected API, real database checks and desktop/phone UI review passed. Hosted scheduling awaits its server-only secret approval; provider-requested replay remains unverified after HTTP429. See [operation and limits](docs/PAYMENT_RECOVERY.md).

## Provider replay acceptance —22October2026

Actual Paystack TEST webhook replay now passes: two provider resends, one unchanged receipt, unchanged unpaid order and no fulfilment duplication. The scoped runner handles Paystack's resend counter reset;148 units and TypeScript passed, and temporary records were removed. Automatic recovery remains paused by user choice. See [payment evidence](docs/PAYMENT_RECOVERY.md).
