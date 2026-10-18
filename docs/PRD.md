# BuyAm — Product Requirements Document

**Version:** 1.0 · **Date:** 15 October 2026 · **Status:** Working specification  
**Working name:** BuyAm (replaceable) · **Market:** Nigeria · **Product:** Assisted international shopping

> Paste a US product link, understand the delivered cost, approve a quotation, and follow the order home.

## 1. Product objective

Help customers in Nigeria buy from supported US stores without coordinating foreign payment, purchasing and shipping themselves. BuyAm collects the request, prepares a transparent naira quotation, collects payment and records progress. Staff manually purchase and manage fulfilment.

The first release is a mobile-friendly web application and desktop-friendly staff dashboard. A future Expo application will reuse the same backend, data and business rules. AI is optional and is not a launch dependency.

## 2. Decisions and boundaries

| Topic | Decision |
|---|---|
| Launch platform | Responsive web app; native iOS and Android later |
| Application | Next.js and TypeScript |
| Data and accounts | Supabase / PostgreSQL |
| Mobile path | React Native / Expo, sharing versioned backend APIs |
| Currency | Customer quotations in NGN; source prices and conversion recorded explicitly |
| Purchasing | Manual by staff after server-confirmed payment |
| Tracking | Manual staff updates with history |
| Store support | Start with Amazon.com and eBay.com; expand per approved integration |
| Store catalogue | Later phase; not required for paste-link launch |
| AI | Deferred |
| Shipping rates | Admin-controlled USD per kg; actual or higher-of actual/volumetric package weight, configurable divisor/increment; carrier validation and production persistence pending |
| Payments | Paystack selected for fiat; hosted sandbox checkout implemented. Live settlement/onboarding and crypto provider/integration remain deferred |
| Hosting | Commercially suitable server hosting; verify pricing and runtime compatibility before purchase |

API access and store data permissions must be verified for the actual assisted-purchase model. No promise of universal scraping or automatic store checkout is made.

## 3. Users and responsibilities

**Customer:** supplies a product link and exact variation, reviews a quotation, accepts terms, pays, and follows delivery.

**Operations staff:** checks listings, prices and shipping inputs; approves quotes; buys products; records shipment milestones and resolves exceptions.

**Owner:** manages staff roles, rates, service fees and operational policy; reviews transactions and audit history.

## 4. End-to-end customer journey

1. Paste a supported product URL. Validate it and start an asynchronous retrieval job.
2. Show real processing stages: queued, retrieving details, ready for confirmation, or needs manual information. Never simulate successful extraction.
3. Display title, image, source price, seller, condition, availability and selectable variations where the source supplies them. Identify unavailable weight/dimensions as unknown.
4. Customer confirms variation, quantity, email and Nigerian destination. When retrieval fails, allow manual details and retain the original link for staff review.
5. Calculate a planning estimate only if the required pricing inputs are configured. Label uncertain charges. If essential inputs are missing, show “Quote required” instead of a misleading total.
6. Customer requests a confirmed quotation. Save the request and show elapsed waiting time, request reference and email notification expectation.
7. Staff reviews and approves or requests clarification. An open customer page updates without manual refresh. Email delivery is attempted regardless of whether the page is open.
8. Customer opens the secure continuation link, sees the approved breakdown, changes from the estimate, expiry and applicable terms, and accepts.
9. Customer pays. Only verified payment events move the order to paid.
10. Staff purchases and records the outcome; shipment updates remain available in the account/order page and important milestones trigger email.
11. Record delivery or resolve cancellation/refund with a visible history.

### Timers

The waiting timer uses server-created timestamps and continues across reloads. It measures elapsed time, not an approval promise. A countdown to an operational response target may be added only after the business defines and can meet it. Quote expiry is a separate server-enforced deadline.

## 5. MVP functional requirements

| ID | Requirement | Acceptance criteria |
|---|---|---|
| R01 | Safe product-link intake | Supported HTTPS URL accepted; unsupported/private/local destinations and unsafe redirects rejected server-side before any remote fetch |
| R02 | Product retrieval | Available fields are populated with source and fetch time; errors/timeouts produce a manual fallback; duplicate jobs do not create duplicate requests |
| R03 | Product confirmation | Exact seller/condition/variation and quantity are confirmed; unknown values are visible |
| R04 | Request creation | Valid request is durably stored; customer receives a reference and recoverable access path |
| R05 | Planning estimate | Uses configured rules; clearly distinguishes known, estimated and unconfirmed costs |
| R06 | Review queue | Authorised staff can filter pending requests, inspect source details and request clarification |
| R07 | Quote approval | Records complete breakdown, rate, approver, time, terms version and expiry; concurrent approvals cannot overwrite one another |
| R08 | Live waiting page | Elapsed time survives reload; approved/rejected/clarification state appears within 15 seconds while connected |
| R09 | Email continuation | Approval queues an email with an expiring, revocable secure link; failed sends retry and are visible to staff |
| R10 | Acceptance | Only the current unexpired quote version can be accepted; amount is generated by server rules |
| R11 | Payment | Amount, NGN currency, reference and provider signature are verified; duplicate callbacks cause no duplicate fulfilment |
| R12 | Manual purchase | Staff records purchase reference and actual outcome; changed price or substitute requires customer approval |
| R13 | Tracking | Staff adds milestone, timestamp, carrier/reference and customer-facing note; customer sees chronological history |
| R14 | Accounts and roles | Customers see only their records; staff roles are enforced by the server; account/email recovery exists |
| R15 | Exceptions | Expired quote, unavailable product, clarification, cancelled order and refund have explicit recoverable states |
| R16 | Notifications | Approval and important order milestones send email with deduplication and delivery-error visibility |

## 6. Pricing specification

A quotation must capture a complete snapshot, not refer to mutable current settings.

**Customer total = source purchase charges converted at the recorded exchange rate + international shipping + customs/import allowance or confirmed charges + Nigerian delivery + service fee + any separately disclosed payment charge.**

Rounding policy: new USD charges must use whole cents. Decimal USD amounts and the recorded FX rate are converted exactly; the aggregate NGN total rounds half-up to one kobo. Displayed charge rows receive whole kobo using largest-remainder allocation (ties use product, US delivery, international shipping, customs, Nigerian delivery, service order), so they always sum to the saved total. Existing quotation versions keep their saved total; rendering never reprices an issued quote.

Each charge stores its own currency, amount and whether it is estimated or confirmed. Never convert a Nigerian delivery charge twice. Percentage fees identify the precise base used. Monetary amounts use integer minor units with a documented rounding policy; never trust a browser-provided total.

Required inputs include quantity, selected variation, unit price, source delivery and tax, origin/destination, packed actual weight, dimensions, shipping method, rate version and applicable fees. Missing essential information blocks a fixed quote or explicitly makes it provisional.

Where a partner charges volumetric weight, calculate billable weight as the greater of actual and volumetric weight using that partner's documented divisor, units, minimums and rounding. Do not invent these settings.

**Policy decision required before launch:** all-inclusive fixed price versus provisional shipping with an agreed adjustment process. The customer must see and accept whichever policy is selected before payment. Never silently charge an increase.

## 7. State and version model

Keep quotation, payment and fulfilment states separate.

| Entity | States |
|---|---|
| Retrieval job | queued, running, ready, needs_manual_review, failed |
| Quotation | requested, needs_information, approved, accepted, expired, rejected, superseded, cancelled |
| Payment | not_started, pending, verified, failed, refund_pending, refunded |
| Fulfilment | awaiting_purchase, purchased, us_warehouse, shipped, arrived_nigeria, out_for_delivery, delivered, exception, cancelled |

Rules:

- Accept only the latest approved quotation, before server expiry.
- Editing an approved price creates a new quotation version and requires fresh customer acceptance.
- Start purchasing only after payment verification and required operational checks.
- Every transition records actor, timestamp and reason where appropriate.
- Duplicate payment events, email retries and job retries must be safe.
- A tracking number does not itself prove shipment or delivery.

## 8. Screens

**Customer:** landing/link intake; extraction progress; product confirmation; estimate; waiting/clarification; approved quotation; payment result; account/orders; order detail and tracking; expired-link recovery.

**Staff:** sign-in; request queue; quote editor; purchase queue; order/shipment detail; notification failures; exception/refund queue.

**Owner:** rates/settings; staff access; transaction/audit overview.

Use a calm mobile-first design, clear naira totals, readable breakdowns and one main action per step. Product fields are editable before request; approved totals are not editable by customers.

## 9. Technical architecture and cost controls

- One Next.js application for web pages and versioned JSON APIs; no unnecessary microservices.
- Supabase PostgreSQL for durable data, authentication and server-enforced permissions.
- Shared TypeScript domain types and validation suitable for extraction into a package consumed by Expo later.
- A durable database-backed job/outbox mechanism with a scheduled worker for retrieval and email. Long-running work must not depend on a browser tab or an unawaited web request.
- Begin with short polling for open request pages; stop or slow polling when hidden, offline or terminal. Realtime may follow if measured needs justify it.
- Official store adapters where approved; permitted extraction adapters and staff fallback elsewhere. Cap retries, execution time and paid lookup spend.
- Email provider behind an interface; use idempotency and record attempts.
- Paystack behind server-side payment endpoints; hosted payment UI avoids storing card details.
- Use a hosting adapter compatible with the deployed runtime; the existing static dist folder cannot run the Next.js backend.
- Record actual monthly hosting, database, email, product-lookup and payment costs. No free-plan or pricing assumptions are guaranteed.

## 10. Core records

Customers; staff roles; product snapshots; retrieval jobs; quote requests; quotation versions and line items; rate versions; acceptance records; payments; orders; purchase records; shipment events; notifications/outbox attempts; audit events; policy/terms versions.

Sensitive supplier or staff notes are separate from customer-facing records. Customer continuation links reveal only the intended quotation; authentication is required for address/account changes and sensitive actions.

## 11. Security and reliability gates

- Staff accounts and least-privilege roles; the existing shared development key is not a production solution.
- Verify email ownership; throttle anonymous requests and prevent abusive outbound email.
- URL allowlists, DNS/IP validation, redirect validation, bounded responses and timeouts for extraction; no arbitrary URL fetching.
- No service keys or payment secrets in browser bundles, Git or logs.
- Secure continuation tokens stored hashed, scoped, expiring and revocable; no token-bearing analytics or third-party scripts on sensitive pages.
- Payment signatures and server-side verification; idempotent processing with durable event records.
- Database policies tested for customer-to-customer isolation; role checks on every admin operation.
- Auditable price changes, backups, restore procedure and error monitoring.
- Document privacy, retention, refunds, prohibited/restricted goods and shipping terms before accepting real orders.

## 12. Delivery roadmap and exit criteria

| Phase | Deliverable | Exit gate |
|---|---|---|
| 0 — Foundation | Repository, PRD, environment template, dependency lockfile, build/CI | Clean install, tests and production build succeed |
| 1 — Requests | Customer/staff auth, durable request, manual fallback, waiting timer | Customer and staff complete a request across separate sessions |
| 2 — Retrieval and pricing | Approved store adapter, background jobs, rate settings and quote versions | Known sample products retrieve correctly; unknown weight cannot become a guaranteed quote |
| 3 — Approval and email | Review/clarification, approval, live updates, continuation, outbox retries | Customer can leave, receive email, return and accept; expiry and failed delivery tested |
| 4 — Payment | Merchant setup, payment initialization, verified webhooks and refunds | Sandbox success/failure/duplicates/wrong amounts pass; purchase queue receives only verified orders |
| 5 — Fulfilment | Manual purchases, tracking history and exception handling | Test order travels from paid through delivery with visible updates |
| 6 — Private pilot | Real partner rates, operating terms, monitoring and small invited group | Actual costs reconciled, support/recovery procedures exercised, no critical defects |
| 7 — Expansion | Curated catalogue, more stores, PWA and Expo app | Separate scoped requirements; no disruption to existing orders |

Do not mark a phase complete because files exist. A phase is complete only when its exit gate has been demonstrated and recorded.

## 13. Current implementation assessment

**Implemented in source, not live end-to-end verified:** manual product request; Supabase schemas; customer signup/email confirmation/sign-in/out/password recovery; account-scoped request history and access; server-enforced staff roles; bearer-link quote access; elapsed timer/polling; six-charge calculator; approval/24-hour expiry with staff actor and atomic audit record; one email send attempt with an outbox; acceptance endpoint.

**Locally verified:** domain/auth unit tests, TypeScript and Next.js production build. An isolated HTTP suite exercises the real application routes against a fake Supabase transport; live database policies and multi-session email flows require the configured project.

**Not implemented or not connected:** real owner setup and delivered-email walkthrough, request throttling/bot protection, store extraction, robust background jobs/retries, quotation version history, payments, purchasing/tracking operations and production monitoring. Auth screens and bearer-token API support exist; native client auth remains future work.

**Live database verification:** connected the existing BuyAm project, applied both migrations, passed the SQL isolation/permission tests and confirmed test records rolled back on 16 October 2026. Auth email confirmation is enabled.

**Live application verification:** real Auth sign-ins, independent sessions, request persistence, isolation, staff approval/audit, acceptance, expiry, role revocation and recovery-token cookie sessions passed with synthetic accounts; test records were removed.

**Live acceptance pending:** complete real-owner setup, delivered-email and browser waiting/polling checks in [SUPABASE_SETUP.md](SUPABASE_SETUP.md). The static prototype is separate from the Next.js source.

### Development preview

At the user's request, live Supabase onboarding is paused while product work continues in an explicit local demo. Demo customer/staff identities, product requests, addresses, pricing and rates are synthetic; they do not satisfy live provider or real-pricing requirements. The intake now uses link entry, item confirmation and delivery steps; demo product details are explicitly synthetic, while the non-demo path uses manual listing details. The demo also implements staff/customer clarification threads and versioned price revisions with fresh acceptance and stale-edit checks. Accepted demo quotations also create payment-pending orders. A seeded order with explicitly simulated payment supports staff shipment progression, tracking details, timestamped customer updates and delay resolution. Demo checkout reviews the accepted total/address and simulates success, failure or cancellation; success enters the sample purchase queue with a persistent confirmation. No payment details or funds are collected. Purchasing stays blocked on unpaid orders, and unpaid quotation revisions require fresh acceptance. Staff demo fulfilment now records store references/purchase costs, warehouse receipts/weight and shipping costs. Unavailable-item and cost-change reviews pause progression until a recorded resolution; internal records are excluded from customer views and accepted prices remain unchanged. The demo also supports owner-requested cancellation, staff approval/decline with explanations, fulfilment holds and a one-time full simulated refund on cancelled paid orders. Delivered orders, returns, partial refunds and actual money movement remain outside this demo. The staff demo groups requests and orders into searchable queues with status/attention filters, exception priority and next-action guidance. The customer account dashboard separates actionable next steps, quotations, active orders and completed/cancelled history, with expiry/hold-aware actions and visible refund/tracking state. A customer updates inbox derives the latest 100 customer-facing history events, links to current quotations/orders and persists customer-scoped read markers locally; it sends no email or push notifications. These features have not been migrated to Supabase. Development uses a separate persistent local store and disables email; production ignores the demo flag and retains verified account/role enforcement. The production requirements and exit gates above remain unchanged.

## 14. Pilot success measures

Track request-to-approved-quote time, retrieval success by store, manual-review frequency, approved-to-paid conversion, quote-versus-actual cost variance, email failures, delivery duration and support cases. Set numerical targets after partner setup and initial pilot measurements; do not advertise untested approval or delivery promises.

## 15. Open business decisions

1. US warehouse/shipping partner, rate card and billable-weight rules.
2. Fixed final pricing versus disclosed provisional shipping adjustments.
3. Exchange-rate source, margin and quotation validity (24 hours currently provisional).
4. Service fee, minimum order and allowed product categories.
5. Purchase failure, cancellation and refund policies.
6. Nigerian last-mile partner, supported locations and delivery terms.
7. Merchant onboarding, sender domain, hosting budget and GitHub account/repository ownership.

## 16. Out of scope for launch

AI assistant; native apps; automated supplier purchasing; universal US-store coverage; marketplace sellers; warehouse inventory management; advanced recommendations; guaranteed delivery dates without a partner commitment.

## 17. Change control

Keep this PRD versioned in Git. Update requirements and acceptance criteria before adding major scope. Track implementation in BUILD_PLAN.md; use small branches and reviewed changes, with tests attached to each phase's exit gate.

## Independent shopping flow (16 October 2026)

User confirmed BuyAm keeps its own pricing and fulfilment while matching the reference shopping interaction. Local demo now supports product import/explicit manual fallback, cart editing, delivery review and one cart quotation carried into an order. Optional server-only Firecrawl extraction is wired but awaits a locally configured key and real-link validation. Live multi-item persistence is pending. See [setup and scope](PRODUCT_IMPORT.md).

## Weight-based shipping direction — 16 October 2026

Admin sets per-kg rate and package billing rules. Import available weight/dimensions with package/product provenance; staff confirm package measurements and packing quantities before issuing a cart quotation. Preserve rate and measurement snapshots per quotation revision and accepted order. Fiat/crypto payments are a later milestone. See [implementation and boundaries](WEIGHT_BASED_SHIPPING.md).

## Browser extension direction —17October2026

User approved an independent BuyAm extension following the supplied SP3ND interaction references: embedded store product panel → BuyAm cart overlay → website delivery and quotation flow. The first unpacked MV3 implementation supports Amazon.com/eBay.com listing previews, editable exact options and quantities, browser-local cart persistence and explicit website handoff. Accounts, staff review, kg-based pricing, quote acceptance, Paystack sandbox and tracking stay in the website. Missing measurements/prices remain unknown pending review. Local fixture/browser handoff checks pass; installed Chrome, representative real store layouts and Web Store distribution remain pending. Live payments remain deferred until the product is complete. See EXTENSION.md.

### Delivery contact requirement —17October2026

Each new quotation request requires a structured recipient name, Nigerian mobile number, canonical state/FCT, city/town and street address. The authenticated server validates and normalizes them and derives address text. Contacts are saved with the quote and copied into accepted-order/test-run snapshots; existing legacy records keep their old addresses without fabricated contacts. Contact details are visible only through authorized staff/owning-account projections, not possession of a quote capability alone. Cart/extension drafts do not store them. Phone reachability, address serviceability and post-submission editing remain separate work.

### Submission reliability —18October2026

A customer's repeated submission of the same attempt must resolve to one quotation, including concurrent requests and lost responses. Changed contents under a committed attempt must not alter the saved quotation. Recovery requires verified account ownership and must not expose another customer's data or reissue a capability token. Starting a genuinely new request is an explicit choice. Cross-device semantic cart deduplication is outside this milestone. See REQUEST_RETRIES.md for implementation evidence and browser acceptance status.

### Shared usage protection —18October2026

Imports, paid extraction and new quotation creation require server-owned account/site usage reservations shared across instances. Exhaustion must provide retry guidance, preserve saved-request recovery and avoid unnecessary paid provider calls. Optional enrichment must retain direct/manual fallback when its budget cannot be reserved. Body limits must apply to streamed bytes. See REQUEST_LIMITS.md for thresholds, fixed-window semantics and outstanding hosting-edge/signup protection.

### Quote link lifecycle —18October2026

Original request capabilities expire after seven days. Approval continuation capabilities retain the quotation's acceptance deadline. Verified owning customers or assigned staff can permanently disable both paths with version checks and an atomic actor audit; account access and order state remain available. Link checks also run at acceptance commit. Owning-account recovery is available without reissuing a secret. Revocation does not change price validity; re-enabling sharing is outside this milestone. Local implementation, rollback SQL and real multi-account verification passed. The Supabase migration is applied; temporary fixtures were removed. See QUOTE_LINKS.md.

### Full-history lists —18October2026

Dedicated customer quotation/order/history and staff quotation/order/test-order queues search and filter all authorized records before returning a25-row page. Counts reflect the complete scoped dataset; customer projections exclude staff-only fields and token hashes. Filters reset pagination, boundaries disable navigation, empty results explain filters and failures offer retry. Recent-record overview/action/analytics and inbox surfaces remain explicitly outside this pagination milestone. See RECORD_PAGES.md for query semantics, verification and offset-boundary limitations.

## Durable quotation notifications —18October2026

Approval/revision and their private email jobs now commit together. A separate, explicitly enabled worker supports leased claims, stable provider deduplication, bounded retries and stale-quote suppression. Sending remains paused and no scheduler is installed. Real sender/inbox verification, staff outbox UI, bounce handling and order milestone mail remain outstanding; F05 is partially resolved, not launch-complete. See [EMAIL_OUTBOX.md](EMAIL_OUTBOX.md).

## Reusable standard packages —18October2026

Staff can explicitly save verified per-unit packages from approved quotes, with exact product/option matching, source notes, private versioned audit,90-day expiry and disable/reverify controls. Matching future admin quote preparation prefills measurements and recalculates shipping with current rules. Existing prices are not reused, and staff still confirms suitability before issuing quotes. Migration `20261018074423_reusable_packages.sql` is applied. See [workflow, checks and remaining automation](REUSABLE_PACKAGES.md).

## Owner pricing and cart estimates — 18 October 2026

Owner-managed FX expiry, explicit allowances and service fees now support a non-binding customer delivered estimate using recent signed USD prices, exact verified packages and current shipping rules. Missing, edited or expired inputs require staff review. Actual pricing remains unset; approved quotes and payments remain independent. Migration `20261018080549_estimate_pricing.sql` is applied. 118 unit tests, build/typecheck, protected API, rollback SQL, full demo and live Supabase workflow passed; synthetic records were removed. See [setup, safeguards and remaining automation](CART_ESTIMATES.md).

## Automatic reference rate and listing recovery — 18 October 2026

Owner pricing supports an opt-in daily USD/NGN reference plus an explicit fixed NGN addition per dollar. Source, publication time and resulting rate are visible; server-derived values reject browser-supplied feed data, stale inputs fall back to review, and existing quotes/payments stay fixed. Cart items can reread their listing, then explicitly save refreshed details or cancel without losing the line/quantity. Actual business pricing remains unset. See [setup, caching, limits and verification](AUTOMATIC_EXCHANGE_RATE.md).

## Recoverable product lookups — 18 October 2026

Optional private product jobs now support idempotent submission, customer-scoped reads, bounded leased worker recovery and refresh-safe website confirmation. Reopening results preserves the original listing-price lifetime; blocked pages retain manual fallback. Both migrations are applied. 129 unit tests, build/typecheck, API regression, full demo, scoped rollback SQL and live multi-account checks passed. Desktop/mobile review: ship. No worker/scheduler is installed or background flag enabled; current synchronous reads continue until supervised deployment. See [operation and evidence](PRODUCT_LOOKUP_JOBS.md).
