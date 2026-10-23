# BuyAm — Build checklist

Use alongside [PRD](PRD.md). Checked items are completed evidence, not planned work.

## 0. Repository and runnable foundation
- [x] Create initial Next.js/TypeScript source and environment example.
- [x] Write PRD and phase acceptance gates.
- [x] Run five domain tests successfully.
- [x] Authenticate GitHub and create private remote: CasmanKaido/buyam.
- [x] Push initial commit and verify remote SHA (874d075).
- [x] Install dependencies and commit lockfile.
- [x] Run typecheck and production build; fix all errors.
- [x] Add CI for tests, typecheck and build (remote startup currently blocked; see [CI status](CI_STATUS.md)).

## 1. Persistent requests and access
- [x] Connect existing BuyAm Supabase project and apply/review both migrations.
- [x] Implement staff authentication, database-assigned roles and atomic approval audit records (verified in live synthetic-account walkthrough).
- [x] Implement verified customer accounts, request ownership, confirmation resend and password recovery (live email verification pending).
- [ ] Add rate limits and abuse controls.
- [x] Test live request creation, persistence and customer isolation across separate authenticated sessions.
- [ ] Verify waiting timer and polling in browser.

## 2. Product retrieval and real pricing
- [ ] Confirm first store API permissions and credentials.
- [ ] Add retrieval jobs with bounded retries and SSRF protections.
- [ ] Implement confirmation/variation UI and manual fallback.
- [ ] Select shipping partner and enter verified rate rules.
- [ ] Implement line-item currencies, rounding and quote versions.
- [ ] Validate estimates against representative packages.

## 3. Approval and continuation
- [x] Implement clarification, rejection and renewed quotes (Supabase multi-account acceptance verified17October).
- [x] Add staff audit records and concurrent-update protection (Supabase quote/order/activity transactions verified17October).
- [ ] Configure verified sender domain and email provider.
- [ ] Implement durable outbox retries, failure alerts and token expiry/recovery.
- [ ] Test approval while customer is on/off page, expired links and acceptance.

## 4. Payments
- [ ] Complete merchant onboarding.
- [ ] Add server-owned payment references and initialization.
- [ ] Implement verified, idempotent webhooks and reconciliation.
- [ ] Exercise sandbox failures, duplicates, incorrect amounts and refunds.

## 5. Fulfilment
- [ ] Add manual purchase queue and purchase records.
- [ ] Add status transitions, shipment events and tracking UI.
- [ ] Add milestone emails and exception handling.
- [ ] Test a complete order journey.

## 6. Pilot and mobile preparation
- [ ] Finalise shipping, refund, privacy and pricing policies.
- [ ] Configure backups, monitoring and support procedures.
- [ ] Complete security, accessibility and mobile browser checks.
- [ ] Run small private pilot and reconcile costs.
- [ ] Extract shared contracts for Expo when native work begins.

## Next task

Supabase shopping persistence resumed with user approval on17October2026 and is now verified for submitted carts, quote versions/conversations, kg shipping rules, acceptance/unpaid orders, cancellation, inbox reads and attributed staff/owner changes. The local demo remains available separately. See SUPABASE_WORKFLOW.md for the migrations and acceptance evidence.

Next: verify the real owner account and delivered Auth email, assign its owner role, enter business-approved shipping rules, then complete durable abuse controls, notification retries and secure-link recovery. Payments and paid fulfilment/refunds remain blocked in production. Phase1's public-launch exit gate remains open.

## Authentication implementation evidence

- Removed the shared staff-key path. Staff roles are read from a protected database table on every API operation; user metadata grants no access.
- New quote ownership and notification email come from verified Auth identity. Account history and quote acceptance are scoped to that owner; legacy capability links remain supported.
- Added server-side cookie sessions, refresh, signup, sign-in/out, confirmation resend and password reset/update.
- Migration `20261016001039_auth.sql` adds ownership, column-limited RLS reads and an approval audit trigger. `supabase/tests/auth_rls.sql` is prepared for execution against the configured database.
- Eight unit tests, production typecheck/build and isolated HTTP integration verification are the local checks for this change. The HTTP suite passed with cookie sessions, confirmation callbacks, ownership filters, staff checks and approval attribution. Account layouts were checked in-browser at mobile and desktop widths. Live migrations and RLS tests are now verified (see below); email delivery and multi-session customer/staff workflows remain pending.

- Added `npm run check:supabase` for read-only connection/schema checks and prepared the ignored `.env.local` template. Five additional readiness tests pass (13 total unit tests). Project URL and publishable key are now saved locally; server access is now configured and verified.

## Live Supabase verification — 16 October 2026

- Connected project **BuyAm**, ref `sdrdbhqndbhzzjglyevt`, region `eu-west-1`; verified active and initially empty.
- Applied migrations `20261016001027_quotes` and `20261016001039_auth`. Local filenames match the recorded remote migration versions.
- Executed `supabase/tests/auth_rls.sql` successfully against the live database: customer isolation, restricted columns, forbidden customer writes/self-promotion, private tables and approval audit trigger passed.
- Confirmed all four public tables have RLS enabled; verified synthetic users and requests were rolled back (zero remaining).
- Security advisors returned no warning/error findings. Two informational `rls_enabled_no_policy` notices are intentional for server-only audit/outbox tables; see [advisor explanation](https://supabase.com/docs/guides/database/database-linter?lint=0008_rls_enabled_no_policy).
- Confirmed live Auth responds, email provider is enabled, signup is enabled and automatic email confirmation is disabled.
- Saved project URL and publishable key to ignored `.env.local`; server-only service-role key was supplied locally and all read-only connection/schema checks passed.
- Still pending: first real verified owner account/role, email sender/templates, delivered-email verification, waiting-page browser checks and abuse controls. Phase 1 remains open.

## Live application walkthrough — 16 October 2026

- Added opt-in `npm run test:supabase -- PROJECT_REF`; it requires an explicit matching project ref, creates marked synthetic records, disables quotation email sending and removes its records afterward.
- Ran successfully against BuyAm: real Auth password sign-in, independent customer sessions, durable request creation, server-owned customer/email fields, customer-to-customer API and direct RLS isolation, protected token columns, database-assigned staff permissions, approval audit attribution, customer approval visibility, one-time acceptance, expiry enforcement and immediate role revocation.
- A generated recovery token (no email delivery) established a real protected cookie session and opened account/password pages.
- All temporary customer/staff accounts, requests, outbox and audit records were removed. This does not demonstrate inbox delivery or a completed real-user password change.
- Server credentials remain only in ignored `.env.local`. The credential supplied through chat should be rotated in Supabase and replaced locally.

## Local demo — 16 October 2026

- User requested pausing Supabase and continuing with sample details.
- Added explicit development-only demo mode, sample customer/staff identities, three seeded quotation states and prefilled request/pricing forms.
- Shared quote operations now select either the real database or a separate local store. Demo data persists in ignored `.buyam/demo.json`; reset never touches Supabase.
- Demo proxy/auth/callback/password paths avoid Auth calls. Database requests are blocked in demo mode and email dispatch exits before queueing/sending.
- Production ignores the demo flag. Production auth/API regression tests pass with the local demo enabled in `.env.local`.
- Fifteen unit tests and the production typecheck/build pass. Offline HTTP demo tests also pass with unusable Supabase/email credentials, including concurrent approvals and acceptance. Browser verification passed for prefilled submission, live approval appearing through polling, acceptance surviving reload and reset restoring three sample requests.

## Clarification and revised quotations — local demo

- Staff can ask a pending customer for more information. The request enters `needs_information`, blocks approval, and returns to `requested` after a customer reply. Both sides retain the conversation and timestamps.
- Approved/accepted quotes can receive a new version with a required explanation, complete price/rate snapshot and fresh 24-hour expiry. Earlier price snapshots and acceptance timestamps remain visible in quotation history.
- A new version clears current acceptance. Demo acceptance requires the exact displayed revision; stale or missing revisions fail. Optimistic state checks prevent concurrent staff edits or stale replies from overwriting newer changes.
- Existing local demo files upgrade in place; production demo endpoints return 404. No Supabase schema or remote data was changed, and these controls are not claimed as live versioned-quote support.
- Customer polling pauses while hidden/offline and resumes when visible/online.
- Eighteen unit tests, the production build/typecheck, the offline HTTP demo suite and production-auth regression checks pass. Browser walkthrough verified clarification, reply, approval, acceptance, revision and preserved history. Desktop and 390px mobile history layouts were checked with no horizontal overflow. The local sample headphones quote is left at version 2, awaiting fresh acceptance.

## Link-first intake — local demo

- Adapted the observed SP3ND pattern into BuyAm’s quote-first model: product URL → confirm item/quantity/variation → delivery details → durable quotation request.
- The initial screen asks only for a supported link. Demo details are explicitly labelled as samples and never imply a successful store fetch; the non-demo flow uses manual listing details.
- Preserves product edits when moving back and restores the product draft/current step after reload or sign-in in the same tab. Delivery addresses, account emails and tokens are excluded from the stored draft.
- Browser checks passed for unsupported links, sample preview, edited details, back navigation, reload restoration and final request creation. Mobile content has no horizontal overflow at 390px.
- Twenty unit tests pass. Product retrieval and multi-item carts are not implemented by this UI change.


## Order tracking — local demo

- Accepted quotes create one persistent order; account and quotation screens link to customer tracking. Ordinary orders remain awaiting payment and cannot enter purchasing.
- The seeded SSD order uses explicitly simulated payment and warehouse events. Staff can advance it through shipment, arrival in Nigeria, last-mile delivery and delivery completion. Dispatch requires carrier/tracking details; stages cannot be skipped.
- Customer pages show milestone progress, timestamped updates, shipment details and active delays. Staff can report/resolve delays without losing shipment state; unresolved delays block advancement.
- Version checks reject stale staff updates. Revising an unpaid order pauses it for fresh quotation acceptance; started sample orders cannot be repriced through quotation edits.
- Local files upgrade in place. These pages/APIs return 404 in production, and no Supabase migration, email or payment integration was added.
- All 24 unit tests, typecheck, production build, offline demo HTTP checks and production authentication regression checks pass. Browser checks verified staff dispatch, customer tracking, delay reporting/resolution and responsive customer layouts at desktop and 390px.


## Checkout — local demo

- Extended the existing customer order page with accepted product, quantity, NGN total, quotation version and address review. No payment details are collected.
- Success, failure and cancellation are explicit simulations. Only success marks simulated payment and moves the order to awaiting purchase; failed/cancelled attempts remain retryable and appear in history.
- Checkout uses the server-owned order amount/current accepted quote. Stale reviews, unaccepted revisions, active delays, already-paid orders and cross-origin requests are rejected. Attempt IDs make retries idempotent, including concurrent duplicate success calls.
- Confirmation persists across reloads with a demo reference and a tracking link. The seeded SSD still supports shipping exploration without checkout.
- Demo checkout returns 404 in production. Real merchant onboarding, gateway/webhooks and Supabase persistence remain pending.
- The development script now uses Webpack after browser verification exposed a Turbopack refresh loop. Read-only demo polling also skips file writes to preserve in-progress forms.
- All 26 unit tests, typecheck/build, offline HTTP checkout checks and production-auth regression checks pass. Browser walkthrough covered failed/cancelled/successful checkout, mobile review without horizontal overflow and persisted confirmation.


## Purchase and warehouse operations — local demo

- New purchase milestones require a store order reference and actual full-order USD cost (integer cents); warehouse receipt requires a reference and package weight (integer grams). Dispatch records the actual full-order USD shipping cost and tracking details. Historical seed events remain explicitly unrecorded where no source records exist.
- Staff can flag unavailable items or cost changes and record internal review details. Open reviews block shipment advancement; resolution requires a staff decision and a separate customer-facing update. Resolution does not change the accepted quote, charge the customer or issue a refund.
- Staff records retain purchase, receipt, shipping and review history. Customer API/page projections strip internal operations; customers receive a hold indicator and the explicitly entered customer updates.
- All 28 unit tests, typecheck/build, offline HTTP integration and production-auth checks pass. HTTP verification covers full simulated purchase-to-delivery, cost-review blocking/resolution, unchanged customer total and internal-data exclusion from API/page responses.
- Browser walkthrough recorded a sample purchase, warehouse receipt/weight, cost review and resolution, dispatch cost/tracking, arrival, last mile and delivery. The local headphones order is left delivered with its records. Desktop staff layout was inspected; mobile screenshot validation was unavailable because the browser viewport override did not resize the staff tab.
- Supabase, actual purchases, shipping providers, payment/refund integrations and production order operations remain unconnected. These records do not close the production fulfilment milestone.


## Cancellation and refunds — local demo

- Customers can request cancellation with a reason before delivery. Pending requests pause demo checkout, fulfilment advancement and quote repricing; they do not automatically cancel an order.
- Staff approve or decline with a customer-facing explanation. Declining preserves the request/decision history and releases the cancellation hold; other holds remain enforced. Approval preserves the stopped milestone and makes the order terminal for fulfilment.
- Paid sample cancellations create a pending full simulated refund using the server-owned order total. Staff record its simulation once, with a demo reference and customer update. Unpaid cancellations require no refund. Real refunds, partial refunds, returns and post-delivery cancellation are outside this demo.
- Customer history shows reasons, decisions, timestamps, refund amount/status/reference and no-funds-moved notices. Existing local data needs no reset. All new paths remain development-only; customer requests are owner-scoped and staff decisions use the staff API.
- All 32 unit tests, typecheck/build, offline HTTP integration and production-auth regressions pass. Tests cover pending holds, decline/re-request, approval, full refund, stale/concurrent duplicate refund rejection and forbidden progression after cancellation.
- Browser walkthrough verified customer request → staff approval → full refund simulation → persisted customer history. The seeded SSD order is left cancelled with its simulated refund; the headphones delivery remains intact. Desktop screenshots were inspected; the browser viewport override remains unavailable, so mobile visual validation is not claimed.

- Review corrections: cancelled orders display remaining internal reviews as closed by cancellation and no longer expose an active customer hold. Customer refresh/action responses apply only when their version is at least the displayed version, preventing late responses from regressing status.


## Staff workspace organisation — local demo

- Added shared quotation/order navigation and focused order queues for awaiting customer, purchases, shipments, refunds and closed work. Counts reflect loaded records, not production-wide totals. Refund history stays in the refund queue after simulation.
- Quotation search covers product, email, variation and request ID; status filters separate review, customer reply, acceptance and accepted requests. Requested quotes sort first; expired approvals call for renewal.
- Order search covers item/variation, order/quote ID, store/warehouse reference and tracking/carrier. Status filters include pending/simulated refunds; Needs attention selects pending cancellations, unresolved delays/reviews and pending refunds. Actionable exceptions sort first.
- Every item states the next action; completed/cancelled records show closure instead of a fulfilment action. Large pricing and shipment forms are collapsed under labelled controls. Cancellation decisions require an explicit approval/decline choice.
- Queue links initialise from a validated `?queue=` parameter. Search, status and attention filters combine; clearing filters restores all orders. Empty and loading states are explicit.
- All 36 unit tests, typecheck/build and existing offline demo/production-auth integration checks pass. Browser checks covered quotation filtering/editor expansion, reference search, empty results, refund queue links and simulated-refund filtering. Desktop captures were inspected; mobile rendering remains unverified because the browser viewport override did not resize the preview, with responsive stacking provided in source.
- No Supabase schema, provider connection or real transaction behavior changed.


## Customer account dashboard — local demo

- Reworked the existing account page into needs-your-action, quotation, active-order and completed/cancelled sections with anchor navigation and counts. Pending demo refunds keep cancelled orders active until the refund is recorded.
- Customer next steps distinguish replies, unexpired quotation acceptance and demo checkout from team-review waits, expiry, cancellations, refunds and completed deliveries. Revised quotation actions deduplicate across quotations/orders; cancellation/review holds suppress conflicting customer actions.
- Quotation rows show readable status labels, price/version and expiry where relevant; order rows show totals, tracking and explicit cancellation/refund state, with direct history/checkout links.
- Orders remain demo-only and are projected through customerOrder before rendering. Live account ownership/auth behavior remains unchanged. The dashboard is server rendered and explicitly asks customers to refresh for updated status; order tracking retains its own polling.
- All 40 unit tests, typecheck/build, offline HTTP dashboard/workflow/privacy checks and production-auth integration pass. Browser verification confirmed checkout-link destination and the grouped sample history. Desktop and genuine 390px mobile captures were inspected; mobile document width equals viewport width, with no horizontal overflow.
- The mobile preview limitation was resolved for this check by inspecting the app-opened browser tab. Hidden automation tabs did not respond to the browser viewport override; earlier mobile-validation limitations remain historical rather than evidence for those screens.


## Customer updates inbox — local demo

- Added `/account/updates` with latest-100 chronological quotation approvals/revisions, staff questions and customer-facing order updates, including shipment delays/tracking and cancellation/refund decisions. Historical updates link to the current quotation/order and explicitly distinguish event-time history from current status.
- Staff-only operations, access secrets, addresses, customer replies and own checkout/cancellation requests are excluded. Events derive stable IDs from existing history rather than duplicating notification records.
- Per-customer read markers persist in the ignored demo store and survive reloads/restarts. Individual read/unread and mark-shown-as-read are supported; new events remain unread. Reset clears read markers with the rest of sample data.
- Inbox API reads/writes require the current customer; supplied update IDs must belong to that customer's current feed. Mutations check origin, and all inbox routes/page return 404 outside development demo mode. No Supabase schema, outbox, email or push behavior changed.
- Added Updates navigation and an account unread count (refreshed when the dashboard reloads). The inbox has explicit manual refresh, all/unread filters, success/error and caught-up states. Opening an item does not silently mark it as read.
- All 43 unit tests, typecheck/build, offline HTTP privacy/read-persistence checks and production-auth regressions pass. Browser verification covered persisted read toggle, bulk read, empty unread state, order link and matching dashboard unread count. Desktop and genuine 390px mobile layouts were inspected with no horizontal overflow. Two sample updates are left unread.

## Demo acceptance checkpoint — 16 October 2026

- Completed browser walkthroughs from new intake through clarification, approval, failed/retried simulated checkout and delivery; separately exercised cancellation decline, re-request, approval and full simulated refund. QA examples remain available in the account history.
- Verified inbox read persistence, staff empty results, invalid-record HTTP responses, automatic recovery after a server interruption, and desktop/mobile layouts. Fixed delayed quotation reads, retry/navigation copy, intake restoration readiness, contrast and mobile control sizing.
- All 45 unit tests, typecheck, production build, isolated offline acceptance and production-auth HTTP checks pass. Full scope and limitations: [Demo acceptance results](DEMO_ACCEPTANCE.md).
- Supabase and real providers remain paused. Next production milestone: persist order/fulfilment/inbox workflows with customer/staff policies, then repeat acceptance with separate authenticated sessions. This checkpoint does not complete production fulfilment or payments.

## Owner overview — local demo

- Added `/admin/overview` to staff navigation with outstanding payment/acceptance, purchase/warehouse, shipping, cancellation and refund counts. Attention rows link to the exact order controls using a prefilled search; pending refunds show the full simulated NGN amount.
- Cost comparisons use each order's accepted quotation version, full-order product and international shipping USD amounts. Missing snapshots/actual records remain unavailable, zero shipping remains zero, and only matched entries contribute to the all-order variance. These are not profit or revenue calculations. Filters show all orders, recorded costs or any cost above quote.
- New staff clarification, approval/revision, order updates and cancellation/refund decisions record actor, action, target and timestamp atomically with the mutation. Failed/stale/duplicate operations add no activity; customer actions are excluded. The latest 50 are shown, historical attribution is not invented, and local reset clears the log.
- The server-rendered snapshot has manual refresh, empty and recoverable store-error states. It uses the shared sample staff identity in development and returns 404 in production; live owner roles remain pending. No remote schema or provider changes.
- All 48 unit tests, typecheck/build, offline HTTP acceptance and production-auth regression checks pass. Tests cover accepted-version cost comparisons, missing/zero records, queue/hold counts, bounded activity ordering, transaction rollback/reset, and exactly one log entry for concurrent approvals/refunds. The production check caught and resolved a streaming loading boundary that returned 200 instead of 404 for the disabled route.
- Browser verification covered cost filtering, the matching-order deep link, a new attributed staff note surviving restart and empty activity/attention states. Desktop at 1280px and mobile at 390px were inspected; mobile document width equals viewport width. Final scoped review found no material fixes. Physical devices, other engines and live owner authentication remain untested.

## Request rejection — local demo

- Staff can decline only requests in review or awaiting customer details, with a 5–2,000 character customer-facing reason and current state version. The decision is terminal: no further reply, approval, revision or acceptance can proceed, and no order is created. Approved/accepted quotations and order-linked requests cannot use this path.
- Saved reason/time and original conversation remain visible on customer/staff pages. Staff can filter Declined requests; customer account history shows the decision and new-item action without adding a required customer task. The quotation page updates through existing polling and links back to link intake.
- One stable customer-owned inbox event carries the decision, supports persisted read/unread, and excludes staff identity/private fields. The successful staff decision records attributed owner activity atomically; stale/duplicate/failed decisions leave no extra entry. Existing demo data needs no reset or migration.
- Browser walkthrough used the new labelled `QA declined request · headphones · 16 Oct` (request `0696bc4e-64eb-47d4-81c2-73c050278348`). Verified required reason, decline/filter, customer polling, saved inbox read state, account decision link and new-request intake. Desktop captures at 1280px staff and 930px customer were inspected. A 390px override did not resize this preview, so mobile visual validation is not claimed for this feature.
- All 52 unit tests, typecheck, production build, offline HTTP acceptance and production-auth HTTP regression checks pass. HTTP checks cover invalid/stale reasons, concurrent duplicate rejection, terminal guards, no-order creation, inbox persistence and one staff activity entry. Production demo endpoints remain disabled; no Supabase, email or payment changes.
- Initial source/desktop review found no material feature defect but required `recapture` because mobile customer/staff screenshots were missing. The earlier browser sizing tool reported 930px after 390px overrides. The documentation comparison found no design-system changes.
- Follow-up mobile verification resolved that evidence gap using a fresh browser session and the same verified 390px tab across both routes. Customer decision and expanded staff decline form each report document width equal to viewport width (390px); saved full-page captures are `.impeccable/review/decline-customer-mobile.jpg` and `decline-staff-mobile.jpg`. The reviewer scored both recapture items resolved with disposition `ship`, limited to the missing mobile evidence. No application code or existing request data changed. Physical-device and other-browser checks remain outside this verification.
- The local demo was restored at `http://127.0.0.1:3100` to match the current preview. Supabase and real payments remain paused.

## Independent shopping flow (16 October 2026)

User confirmed BuyAm keeps its own pricing and fulfilment while matching the reference shopping interaction. Local demo now supports product import/explicit manual fallback, cart editing, delivery review and one cart quotation carried into an order. Optional server-only Firecrawl extraction is wired but awaits a locally configured key and real-link validation. Live multi-item persistence is pending. See [setup and scope](PRODUCT_IMPORT.md).

## Weight-based shipping — local demo

- [x] Import unit-labelled measurements, keep missing/product/package distinctions.
- [x] Persist admin rate/method/divisor/increment locally with version checks.
- [x] Calculate shipping on server from staff-confirmed per-unit packages and saved quantities.
- [x] Preserve calculation in quote revisions, accepted orders and checkout.
- [ ] Agree carrier rates, consolidation/packing policy and representative shipment validation.
- [ ] Migrate settings and snapshots to production persistence with owner authorization and rate audit.
- [ ] Integrate fiat and crypto after payment provider selection.

## Focused interface — local demo

- [x] Reduce shop entry to link and primary action; summary appears with cart items.
- [x] Keep confirmation and delivery in focused task states.
- [x] Collapse staff request detail and move rate settings to a separate workspace tab.
- [x] Simplify quotation to one reading column with optional detailed disclosures.
- [x] Verify desktop/phone captures and preserve existing workflow checks.

## Confirmed dark shopping direction

- [x] Replace light canvas with charcoal/mint, self-hosted typography and original illustrative product imagery.
- [x] Carry validated imported thumbnails into the persistent tab cart.
- [x] Verify mobile/desktop shop, cart, quotation and staff request surfaces; keep shipping and quotation workflow intact.
- [x] Fresh visual review against the user-selected dark direction.

### Dashboard simplification — 17 October 2026

Customer overview prioritizes actions and current progress, with Quotes / Orders / History separated. Staff orders use expandable summaries and advanced filters; quote review defaults to requests needing a quote. Owner Work / Costs / Activity are separate views. All existing operational decisions and detail/history pages remain available.

64 unit tests, typecheck, build and isolated demo acceptance passed. Browser preview was blocked by URL policy, so desktop/mobile visual review and interactive disclosure/filter QA remain pending. No production integration scope changed.

### Reference-led dashboard structure — 17 October 2026

Supersedes the tab-only simplification above following the user's supplied reference. Added shared navigation rail/topbar and modular customer/owner overviews with real counts, priorities, recent-record tables and updates. Requests, orders/delivery, shipping rates, costs and full activity have stable destinations. Customer full-list views support search. Existing operational guards remain intact.

Unit64, build/typecheck, offline workflow and fake-provider production authorization checks passed. Fresh reviewer requires recapture because current desktop/mobile browser screenshots are blocked; visual approval remains pending. DESIGN.md, sidecar tokens and the dashboard surface brief reflect this structure.

### Browser-verified quote distillation — 17 October 2026

Site permission was confirmed and live browser inspection is now working. Removed duplicate product/status content on quotes, compacted the wait feedback and kept facts immediately visible. Mobile dashboard header is shorter, zero-exception admin hero omitted and record totals stack without page overflow.

Current pending/approved quote and admin desktop/mobile captures received independent **ship** at that limited scope. Browser navigation/search, 66 units, build/typecheck, isolated workflow and fake-provider production authorization passed. Broader unpictured pages/states still need their own visual checks; Supabase and real-payment milestones remain unchanged.

### Audit defect fixes — 17 October 2026

Resolved F01–F03 from AUDIT_2026-10-17.md. Provider enrichment preserves known price/currency/image/availability and does not mix product/package measurements. Staff pricing starts from a complete USD cart subtotal or stays blank; unknown fees and FX require entry, while revisions retain issued charges including zero. Exact decimal conversion and largest-remainder row allocation preserve saved totals in the current quote and history; new sub-cent USD charges are rejected. No schema/live provider changes.

Verified: 73 unit tests, typecheck, production build, isolated production authentication/ownership suite and expanded demo acceptance (13.0s). HTTP coverage rejects invalid USD precision without approving, then accepts a fractional-FX quote and creates an order at its saved3201-kobo total. Browser checked the imported $319.98 laptop default (formerly$85), blank required fees/FX, and matching current/history amounts. No existing quote or rate changed. Remaining audit production-readiness work is still open.

### Supabase shopping persistence — 17 October 2026

Implemented server-backed submitted carts, quote revisions/conversations/rejection, package shipping snapshots, owner-managed rates/review timing, atomic quote acceptance + unpaid order creation, customer-safe order updates/cancellation and persistent inbox read markers. Staff activity and owner setting history are durable. Scopes load one quote/order or the current customer; compare-and-save transactions prevent concurrent overwrites and roll back related changes together. Separate customer/staff/owner controls protect every operation.

Payment collection, paid purchasing/shipment transitions and refunds remain blocked in production. Those full journeys are still local demo features until a verified payment integration is added. Browser-tab draft carts are not synced between devices. Lists retain the newest-100 limit; pagination remains open. Reliable email/outbox retries, throttling, continuation-link lifecycle and the first verified real owner remain open. See SUPABASE_WORKFLOW.md for current verification evidence.

Verification: 74 unit tests, typecheck/build, production Auth regression and isolated demo HTTP suite passed. Full live Supabase customer/staff/owner journey passed, including concurrency, shipping snapshots, revision acceptance, inbox persistence, unpaid cancellation, recovery and complete cleanup. Both rollback SQL policy suites passed. Applied migration versions match the remote history; missing FK indexes were added. The first concurrency attempt revealed a retryable-error misuse, fixed with explicit HTTP 409 database exceptions before acceptance passed. Details and remaining launch gates: SUPABASE_WORKFLOW.md.

### Browser flow and Paystack sandbox — 17 October 2026

The user deferred email and selected Paystack for fiat; crypto provider remains undecided. Browser check imported a real Amazon HP listing at$319.98, confirmed quantity2/$639.96, preserved the cart through reload, submitted a marked QA request, exercised clarification/reply, staff-approved4kg shipping at the existing demo$0.30/kg, reconciled the NGN1,053,056 total and created its unpaid order. No existing requests/rates were changed. The labelled demo request/order remain available for review.

Paystack hosted sandbox initialization, authenticated return verification, signed/duplicate webhook handling and durable test receipts are implemented. Server-owned reference/amount/currency/email and saved revision/version guard checkout. Sandbox success never marks a real order paid. See PAYSTACK.md for configuration, test evidence and remaining live-payment gates.

Final Paystack evidence:78 unit tests, typecheck/build, isolated auth/payment HTTP checks and14.39s demo regression passed. Live rollback payment SQL checks passed. A real Paystack hosted NGN100 sandbox transaction completed in-browser and was verified both on return and independently by the server. Sandbox state remained separate from unpaid order/purchase gating; all temporary Supabase fixtures were removed. Public hosted webhook delivery and live settlement/refunds remain pending.

## Browser extension —17October2026

- [x] Build MV3 product-page panel, editable options/quantity, cart overlay, toolbar cart and settings.
- [x] Add isolated extension cart storage, serialized writes, strict store/image validation and limits.
- [x] Connect explicit, revalidated fragment handoff into existing website cart/delivery/quotation flow.
- [x] Verify82 unit tests,8 browser extraction fixtures, component/cart/website handoff, typecheck and build.
- [ ] Load in actual Chrome and verify real Amazon/eBay pages, toolbar, permissions, reload and cross-tab persistence.
- [ ] Prepare hosted-origin release and Chrome Web Store privacy/listing review.

See [EXTENSION.md](EXTENSION.md). This completes the first development build, not live distribution. User has directed completion of the product before enabling live money.

## Persistent test order operations —17October2026

Verified Paystack test receipts can open a separate saved test journey. Staff use `/admin/test-orders` for purchase costs/references, warehouse receipts/weight, dispatch/tracking, delivery, delays/reviews and cancellation/simulated refunds. Real orders remain unpaid and no funds or physical fulfilment occur. Migration `20261017175048_test_order_operations.sql` is applied. The expanded real Supabase multi-account walkthrough and rollback permission tests passed. See [test operations scope and checks](TEST_OPERATIONS.md). Live settlement/refunds and public launch remain pending.

## Structured delivery contacts —17October2026

New requests require recipient name, Nigerian mobile, state/FCT, city and street address, validated server-side and saved through quote/order/test-fulfilment snapshots. Staff and owning customers see the contact; shared capability-only responses do not expose it. Old requests retain their saved addresses. Migration `20261017185125_delivery_contacts.sql` is applied. See [delivery scope, privacy and verification](DELIVERY_CONTACTS.md). This validates format, not phone reachability or courier coverage.

## Quotation submission retries —18October2026

- [x] Atomically reserve each customer's submission UUID with the new quotation in demo and Supabase.
- [x] Return the existing ID on retry; reject changed contents and preserve original timing/capability.
- [x] Add account-scoped recovery and an explicit new-request choice; persist only the random attempt ID.
- [x] Verify 90 units, typecheck/build, production auth suite, demo acceptance, real concurrent Supabase requests and rollback SQL isolation.
- [x] Browser refresh after commit recovered the saved request; desktop/mobile notice, disabled duplicate submission and account access verified. Exactly one fixture quotation remained.

See [REQUEST_RETRIES.md](REQUEST_RETRIES.md). This prevents duplicate attempts, not independently submitted equivalent carts. Broader abuse controls and live-payment launch gates remain open.

## Shared request limits —18October2026

- [x] Add server-only atomic Supabase quota reservations and corresponding local demo policy.
- [x] Limit per-account/site product lookups, provider attempts and new quotations; cap optional paid extraction daily.
- [x] Preserve saved-request retry access after quota exhaustion and roll back quote usage on failed creation.
- [x] Return 429/Retry-After; stop paid calls on unavailable/exhausted quota; enforce streaming body size limits.
- [x] Pass 94 units, production build/typecheck, authorization regression, demo journey and live rollback SQL checks.
- [x] Live Supabase admitted exactly 10 of 12 concurrent lookup reservations; HTTP quota/retry headers, private counters and saved-request retry exemption passed. Temporary users and business fixtures removed.

Migration `20261018003758_shared_request_limits.sql` matches remote history. See REQUEST_LIMITS.md. Hosting-edge/IP and signup/email bot limits require deployment configuration; quote-link lifecycle remains next.

## Quote link lifecycle —18October2026

- [x] Original link7-day expiry, independent approval-link deadline, owner/staff revocation, audit and account recovery implemented.
- [x] Recheck capability expiry/revocation at workflow commit to close acceptance races.
- [x] Pass96 units, typecheck/build, production auth transport tests and complete demo journey.
- [x] Browser desktop/mobile disclosure/action/success checked; scoped fresh Impeccable review ship; incumbent design documentation preserved.
- [x] Apply migration `20261018012706_quote_link_lifecycle.sql` after reconnection; remote/local history match.
- [x] Pass link rollback SQL and all seven existing SQL regressions; no new advisor warnings.
- [x] Updated real Supabase journey passed original/approval expiry, revocation/audit, revoked acceptance rejection, retained owner acceptance, full shopping/test fulfilment and quotas; synthetic fixtures removed.

See QUOTE_LINKS.md. Remote migration, SQL validation and multi-account verification are complete. Live payments remain disabled.

## Full-history list pagination —18October2026

- [x] Add server search/status/queue/attention/history filters before bounded pagination, scoped totals and related record context.
- [x] Connect customer Quotes/Orders/History and staff requests/orders/test-orders with Previous/Next, filter reset, loading/error/empty states and stale-response protection.
- [x] Preserve private projections and legacy array responses; label overview panels as previews.
- [x] Pass99 units, build/typecheck, auth regression, demo journey and127-row rollback SQL under the actual service role.
- [x] Recapture corrected customer status-only empty state on desktop/mobile; fresh reviewer scored the fix resolved (ship).
- [x] Live127-record archive search/paging, scoped projections and order/test-order list queries passed; all temporary fixtures removed.

Applied migrations `20261018013719_record_pagination.sql` and `20261018014347_record_page_service_access.sql` match remote history. See RECORD_PAGES.md. Full analytics and inbox pagination remain separate.

## Durable quotation notifications —18October2026

Approval/revision and their private email jobs now commit together. A separate, explicitly enabled worker supports leased claims, stable provider deduplication, bounded retries and stale-quote suppression. Sending remains paused and no scheduler is installed. Real sender/inbox verification, staff outbox UI, bounce handling and order milestone mail remain outstanding; F05 is partially resolved, not launch-complete. See [EMAIL_OUTBOX.md](EMAIL_OUTBOX.md).

- [x] Atomic approval/revision queue applied to Supabase; claim/settle RPCs remain private.
- [x]103 unit tests, production build/typecheck, API transaction assertions and full demo journey passed.
- [x] New rollback suite verified atomicity, deduplication, leases, retries, expiry and role denial; real multi-account journey and safe schema probes passed. Synthetic live fixtures were removed.
- [ ] Extended legacy SQL rerun: auth/shopping passed; connector request-state expiry interrupted the next suite. No new outbox verification is blocked.
- [ ] Real sender/domain, worker schedule, inbox/bounce verification, staff recovery screen and order emails remain deferred.

## Import identity and package accuracy —18October2026

Preserve validated eBay selected-option links, match the requested structured product/offer, withhold ambiguous/aggregate prices, prefill explicit item options and prevent separate measurement reads from forming a fake complete package. Provider error-page and listing-identity checks retain safe direct/manual fallback. No new paid provider calls or database changes are part of this milestone. See [scope and remaining live coverage](PRODUCT_IMPORT.md). F09 remains partially open for fresh store coverage, customer confirmation and durable background retrieval.

- [x]109 unit tests passed, including15 importer cases with selected-option/price/package adversarial fixtures.
- [x] Production build/typecheck and production authorization/API regression passed.
- [ ] Fresh representative live-store coverage remains outstanding; no paid provider calls were made for this change.
- [x] Complete isolated demo journey passed after the importer update; no saved preview records or live payments changed.

## Live importer sample and measurement evidence —18October2026

- [x] Test Amazon item, eBay item and selected eBay option through budgeted public/provider reads; preserve option-lost manual fallback.
- [x] Fix provider measurement trust: require matching page excerpts, explicit labels/units and independently converted values; unsupported measurements remain unknown.
- [x] Add three source-evidence unit cases and a reproducible public-only opt-in test script; no Auth/business records, messages or payments created.
- [ ] Broader live package/variant coverage and installed-extension comparison remain required. None of the follow-up pages supplied corroborated shipping-package measurements.
- [x]112 unit tests, production build/typecheck, API authorization regression and complete isolated demo journey passed after the evidence-validation fix. Six bounded provider attempts were accounted for across the initial and follow-up batches; temporary quota subjects were removed.

## Reusable standard packages —18October2026

Staff can explicitly save verified per-unit packages from approved quotes, with exact product/option matching, source notes, private versioned audit,90-day expiry and disable/reverify controls. Matching future admin quote preparation prefills measurements and recalculates shipping with current rules. Existing prices are not reused, and staff still confirms suitability before issuing quotes. Migration `20261018074423_reusable_packages.sql` is applied. See [workflow, checks and remaining automation](REUSABLE_PACKAGES.md).

- [x]115 unit tests, production build/typecheck, protected API regression and full isolated demo journey passed.
- [x] Live Supabase verified saved-source measurements (ignoring caller weights), one successful concurrent update, expiry, disable/reverify and five private audit versions; the full shopping/test-fulfilment/account/pagination/quota journey passed.
- [x] Synthetic users/business records removed; independent counts confirmed zero synthetic quotes, reusable packages and package events.
- [x] Browser save → later two-unit prefill → disable → no-prefill workflow passed; disposable fixture removed.
- [x] Fresh scoped Impeccable review: ship, no material fixes. Documenter preserved incumbent tokens/styles; noted pre-existing design-document token drift outside this extension.
- [x] Migration history matches remote; safe connection probes pass. Advisors report intentional private-table INFO and existing Auth warning only.

## Owner pricing and cart estimates — 18 October 2026

Owner-managed FX expiry, explicit allowances and service fees now support a non-binding customer delivered estimate using recent signed USD prices, exact verified packages and current shipping rules. Missing, edited or expired inputs require staff review. Actual pricing remains unset; approved quotes and payments remain independent. Migration `20261018080549_estimate_pricing.sql` is applied. 118 unit tests, build/typecheck, protected API, rollback SQL, full demo and live Supabase workflow passed; synthetic records were removed. See [setup, safeguards and remaining automation](CART_ESTIMATES.md).

- [x] Scoped Impeccable desktop/mobile review: ship, no material fixes. New controls preserve the incumbent design.
- [x] Read-only Supabase readiness probes and independent test cleanup counts passed. New private tables retain intentional RLS-without-public-policy INFO notices.

## Automatic reference rate and listing recovery — 18 October 2026

Owner pricing supports an opt-in daily USD/NGN reference plus an explicit fixed NGN addition per dollar. Source, publication time and resulting rate are visible; server-derived values reject browser-supplied feed data, stale inputs fall back to review, and existing quotes/payments stay fixed. Cart items can reread their listing, then explicitly save refreshed details or cancel without losing the line/quantity. Actual business pricing remains unset. See [setup, caching, limits and verification](AUTOMATIC_EXCHANGE_RATE.md).

- [x] 122 unit tests, build/typecheck, protected API and full isolated demo journey passed.
- [x] Live Supabase automatic-rate arithmetic, owner permissions, forged-reference rejection and full multi-account regression passed; disposable users/business records removed.
- [x] Browser automatic save → customer estimate and reread cancel/save passed at desktop/mobile; disposable fixture removed. Scoped finish review: ship; documenter preserved incumbent design files without repairing old metadata drift.

## Priority decision — 18 October 2026

Finish BuyAm's existing product first. The potential standalone delivered-price quotation API is recorded in [FUTURE_API_SERVICE.md](FUTURE_API_SERVICE.md) and explicitly deferred by the user. Do not expand the current build into API monetisation, business tenancy or subscription billing.

## Recoverable product lookups — 18 October 2026

Optional private product jobs now support idempotent submission, customer-scoped reads, bounded leased worker recovery and refresh-safe website confirmation. Reopening results preserves the original listing-price lifetime; blocked pages retain manual fallback. Both migrations are applied. 129 unit tests, build/typecheck, API regression, full demo, scoped rollback SQL and live multi-account checks passed. Desktop/mobile review: ship. No worker/scheduler is installed or background flag enabled; current synchronous reads continue until supervised deployment. See [operation and evidence](PRODUCT_LOOKUP_JOBS.md).


## Staff quote pricing preparation — 18 October 2026

The quotation editor can explicitly apply enabled owner allowances, exact service fees and a fresh manual/automatic FX snapshot to a staff-verified product total. Existing quotes retain their amounts until staff opt in; shipping remains separately verified. Missing/paused/expired pricing retains manual preparation, product changes invalidate percentage fees, and the form requires final confirmation. No automatic approvals or payments. Actual business rates remain unset. See [workflow and limits](STAFF_QUOTE_PRICING.md).

- [x] 132 unit tests, production build/typecheck, protected API and full isolated demo regression passed. The API check was rerun after the overlapping build completed.
- [x] Live Supabase preview permissions, stale-version rejection, pause, exact fees and unchanged issued quotes passed alongside the full shopping/test-fulfilment journey. Disposable records were removed; independent counts confirmed zero import jobs, packages, package events and pricing rules.
- [x] Browser desktop/mobile preparation, changed-product fee recovery, paused-rule entry preservation, confirmation reset and successful approval to the customer’s saved NGN total passed in a disposable fixture.
- [x] Scoped Impeccable review: ship, no required fixes. Documenter recorded surface evidence and preserved incumbent system files; pre-existing design-token metadata drift was left outside this milestone.

## Owner email visibility —18October2026

Owners can inspect quotation email statuses at `/admin/email-status`, with exact quote-ID/status filtering, full-record counts,25-row pagination and safe quotation links. Read-only summaries distinguish provider acceptance from inbox delivery, stopped/uncertain delivery and expired worker leases. Recipients, message bodies, sender details and lease tokens remain private; direct public/staff access is still denied. The screen does not send, retry or enable delivery. Verified sender/domain, scheduled worker, real inbox/bounce checks, manual recovery actions and order milestone emails remain separate work. See [email operation and limits](EMAIL_OUTBOX.md).

- [x]136 unit tests, production build/typecheck, protected API and complete isolated demo shopping regression passed.
- [x] Live Supabase owner-only authorization, private projection, filtering before pagination, older-page clamping and unchanged job records passed using disposable failed jobs that cannot be claimed for delivery.
- [x] Browser desktop/mobile failed rows, empty filter, invalid-ID recovery, pagination and quotation navigation passed in a disposable copy; fixture removed. Fresh scoped Impeccable review: ship, no required fixes; documenter preserved the incumbent system and recorded evidence.
- [x] Full live multi-account regression and cleanup passed. Independent counts confirmed zero synthetic status jobs, quotations and Auth users; no email was sent.

## Extension listing consistency —19October2026

The extension now requires renewed review when listing price/currency changes before Add, preserves customer edits on a price-only refresh and leaves existing cart items unchanged on an interrupted Add. Structured data matches the requested listing/selected option and withholds conflicting, aggregate, ambiguous and malformed prices. See [extension evidence and remaining installed checks](EXTENSION.md).

- [x]140 units; final8 extension tests; extension bundle build/syntax; typecheck and production build passed.12 real-browser DOM fixture checks and desktop/phone component walkthrough passed. Scoped finish review: ship, no material fixes.
- [x] Original3180 preview/cart preserved by using a separate ephemeral-port preview. No real stores/providers, purchases, payments or database writes were used in this milestone.
- [x] User approved installation; BuyAm0.1.0 is loaded and enabled in Chrome. Real Amazon title/selected colour, safe converted-currency fallback, Add and toolbar shared cart verified. Modern Amazon selected-option labels supported;140 units/typecheck/bundle syntax and14 browser DOM fixtures pass.
- [ ] Complete installed eBay, settings, restart, simultaneous cross-tab and website transfer-confirmation checks in an isolated Chrome window. Handoff opened the local website but its confirmation was not verified; shared-window inspection was blocked by automatic approval review to protect unrelated private tabs. See `EXTENSION.md` for exact scope.

## Installed extension transfer and settings —20October2026

- [x] Isolated Chrome: actual eBay main price/title, manual seller/condition, two-store cart, staged transfer refresh, explicit website confirmation, product images and preserved unknown-price subtotal passed. No quote or payment submitted.
- [x] Fixed real options-page address saves: exact options sender URL authorizes the tab, with store/popup/missing sender and unsafe origin rejected. Rebuilt/reloaded Chrome extension retained Cart(2); local address save succeeded.140 units,8 extension tests, typecheck and worker syntax pass.
- [ ] Full Chrome quit/relaunch, simultaneous real-tab writes and wider retailer/layout coverage remain. The earlier eBay/settings/transfer-confirmation checklist is superseded by the completed checks above; see `EXTENSION.md` for evidence and limits.

## Automatic extension offer details —20October2026

- [x] Featured seller/condition and explicit availability fill the existing editable options snapshot and persist through the existing cart/handoff path. Missing, ambiguous, recommendation-only and mismatched-offer details stay unknown. Existing price, staff review and shipping-weight rules retained.
- [x] Actual Chrome Amazon/eBay examples auto-filled the expected seller/condition/stock; eBay Add retained details. Extra test line removed.142 unit tests,10 extension tests, typecheck, bundle/syntax and21 browser DOM fixtures passed. See `EXTENSION.md` for scope and the final native reload approval-review block.
- [ ] Broader retailer layouts, full browser restart, simultaneous installed-tab writes and the complete extension-to-test-payment journey remain separate acceptance work.

## Extension cart through sample delivery —20October2026

- [x] Enhanced offline HTTP acceptance now starts from the extension fragment serializer/website cart validator. Captured offer details, selected eBay variant, quantities and unknown listing price survive approval, revision, simulated checkout and every delivery milestone. Complete regression passed in17.64s; typecheck passed.
- [x] Disposable browser journey passed handoff confirmation, delivery form, three-minute review estimate, staff kg pricing, acceptance, simulated failure/retry/success, purchase, warehouse, dispatch and delivery. Customer amount stayedNGN457,050; recording a different actual shipping cost did not alter the accepted quote. Internal fulfilment references remained hidden. Evidence and exact calculation in `DEMO_ACCEPTANCE.md`.
- [x] Both temporary application copies removed; main records/rates and real providers untouched. No UI or product-code changes.
- [ ] This completes local simulated checkout acceptance for extension-formatted items. Hosted Paystack/webhook and production readiness checks, installed Chrome restart/concurrent writes, broader retailer coverage and supervised pilot remain.

## Vercel staging preparation —20October2026

The user selected Vercel. Staging remains Paystack TEST only, with email and background imports paused. The repository now excludes local credentials, demo data, review evidence and generated extension builds from CLI deployment uploads; Vercel project metadata is Git-ignored. `VERCEL_STAGING.md` records project/environment settings, exact callback-origin requirements, database-isolation limits and independent hosted webhook verification.

- [x] Node24.13.1 production build and its TypeScript checks passed. Existing isolated production Auth/ownership/Paystack signature, duplicate-event and verification regression passed. Read-only Supabase Auth/schema readiness passed without record reads or mutations.22 browser JavaScript files contained none of the configured server-secret values.
- [ ] Vercel account sign-in/project/environment configuration and hosted deployment remain pending. CLI64.7.0 rejected its existing token. The in-app dashboard/import screen was reached, then the user session returned to sign-in. No repository connection, secret upload, Vercel project, protection change, payment or Paystack dashboard change was confirmed in this checkpoint.
- [ ] Verify the actual staging hostname and hosted webhook reachability, then perform supervised Paystack TEST delivery/replay acceptance. GitHub hosted Actions remains separately blocked by account billing/spending limits.

## Hosted Vercel and incoming Paystack TEST webhook —20October2026

- [x] Dedicated `buyam-staging` project deployed successfully at https://buyam-staging.vercel.app. Explicit user approval covered the existing server-only Supabase/Paystack TEST secrets and public Supabase settings. Node24, locked install/build, stable origin and disabled email/import workers confirmed; no live credentials or billing changes.
- [x] Hosted public pages, sign-in redirects, API authorization, disabled demo endpoint and unsigned-webhook rejection passed. This supersedes the earlier pending deployment checklist.
- [x] Actual NGN100 Paystack TEST checkout completed in a signed-out browser. Callback was unauthorized; Supabase receipt already showed success before authenticated verification, proving independent incoming webhook processing. Verification matched the saved amount/TEST domain and real order remained unpaid/unfulfilled. Temporary customer/order/quote/payment fixtures removed.
- [x] Interactive test runner supports the exact approved hosted origin only; arbitrary origins fail before fixture creation. Hosted sandbox check and typecheck passed. See `VERCEL_STAGING.md` for full evidence.
- [ ] Provider-dashboard event replay/retries, staging email redirects, signed-in hosted customer/staff acceptance and pilot readiness remain. Existing mocked duplicate-event tests are not provider replay evidence. GitHub Actions billing block remains separate from Vercel build success.

## Hosted cart, owner access and shipping rules —20October2026

- [x] User selected USD0.50/kg using actual package weight, then authorized either existing account as owner. Selected the oldest verified non-fixture account, granted owner access, saved the previously unset rule through the versioned workflow transaction and verified rate history. Default0.5kg per-unit rounding retained and disclosed. No business FX/service-fee edit.
- [x] Added `npm run test:staging -- sdrdbhqndbhzzjglyevt` with fixed approved host/database, temporary customer/staff fixtures and scoped cleanup. Hosted exit0 and typecheck passed. Cart/retry/isolation, clarification, approval, measured shipping, stale mutations, revision/reacceptance, order/payment access and unpaid purchasing checks passed.
- [x] Real browser customer/staff cookie sign-in, customer overview/order/checkout availability, staff filtered accepted-request details and sign-out verified. Sample revised totalNGN63,017.50 included5kg × USD0.50 shipping. Temporary accounts/roles/records/queued email removed; prior staff browser no longer opened admin after cleanup. Rate and real owner retained.
- [ ] Real owner cookie login, configured staging email callbacks/delivery, provider-dashboard replay/retries, mobile acceptance and pilot readiness remain. The later milestone below completes the signed-in hosted Paystack cart journey. See `VERCEL_STAGING.md` for exact evidence and limits; sandbox remains separate from real fulfilment.

## Signed-in hosted cart payment return —20October2026

- [x] Interactive `--checkout-review` mode requires a terminal and TEST key, retains the fixed staging destination, verifies saved receipt amount/revision/order and repeated verification, and cleans up scoped provider/test-journey rows. Typecheck and hosted acceptance assertions passed; non-interactive checkout review is rejected before fixture creation.
- [x] Actual cookie sign-in → accepted revised cart → normal Paystack button → TEST NGN63,017.50 checkout → built-in Success → verified BuyAm return → persisted order receipt passed. One receipt, other-customer denial and unchanged real fulfilment confirmed. No real funds moved; provider-dashboard replay is not inferred from duplicate verification.
- [ ] Real owner browser sign-in, email callbacks/delivery, provider-dashboard replay/retries, mobile checks and remaining pilot readiness are still separate. No live-payment enablement.

## Mobile browser acceptance and touch targets —20October2026

- [x] Hosted Chromium viewport review covered shop/manual cart, sign-in/cart continuity, delivery, revised quote/history, order/checkout availability and customer overview at390px, with320px edge and1280px companion checks. No measured page overflow; real fixture API pass and cleanup completed. No new provider checkout or email.
- [x] Mobile header/disclosure/dashboard primary target heights increased to44px; narrow header spacing preserves320px fit. Isolated local confirmation passed at320/390px with desktop sizes retained. Typecheck and isolated Webpack production build passed; symlinked-fixture Turbopack resolution was unavailable. See `MOBILE_ACCEPTANCE.md` for evidence and exact limits.
- [ ] Physical Safari/Android touch/keyboard checks, mobile sign-out/staff editing, real owner cookie login, email callbacks/delivery and provider-dashboard replay remain. This is viewport acceptance, not complete mobile or live-launch certification.

- [x] Vercel marked the mobile-fix commit `61848df` Ready; a stable-host reload confirmed the seven shared header/disclosure targets at44px with no390px page overflow. Deployed proof is retained locally; viewport restored.

## Hosted receipt-backed fulfilment acceptance —20October2026

- [x] Added terminal-only `--delivery-review` and `--refund-review` staging modes, both gated on a real saved Paystack TEST receipt. They reuse the fixed approved origin/database, temporary identities and scoped cleanup; business settings are untouched.
- [x] Two separate actual TEST Success checkouts at saved NGN63,017.50/revision2 passed. Delivery tested item/cost holds, delays/resolution, one concurrent purchase, warehouse normalization, carrier/tracking and every customer milestone through Delivered. Cancellation tested pending/duplicate holds, staff decline/re-request/approval, full simulated refund and duplicate-refund denial. Other-customer/staff-write/privacy/audit protections and unchanged original unpaid orders passed.
- [x] Hosted browser confirmed customer delivered/tracking/history, staff private purchase/warehouse/shipping records and customer cancellation/refund result. Authenticated API updates supplied the milestones and decisions; no merchant/carrier/refund requests or real funds moved. Typecheck and both scenario assertions passed. See `TEST_OPERATIONS.md` for evidence and boundaries.
- [ ] Live settlement/purchase gating, carrier integration and provider-backed refunds are still unfinished. Provider event replay, email callbacks/delivery, physical-device and remaining owner/mobile acceptance work remain separate.

- [x] Both hosted fulfilment runners exited0 after browser review; all tracked synthetic identities, records, receipt/test-run/activity rows and queued messages were removed. Existing owner/rates/history retained. No product UI or schema changes.

## Payment recovery and staff receipt visibility —20October2026

- [x] Private bounded recovery claims, expiring leases, backoff and review after retry exhaustion implemented. Existing authoritative TEST proof checks remain the only settlement path; real orders stay unpaid. Applied migration/rollback SQL passed; local/remote history aligned.
- [x] Staff Payments screen/API provide status, recovery context, exact filters, pagination and private projection.148 units, typecheck, isolated production build/HTTP regression and real Supabase/API privacy/filter checks passed. Scoped desktop/phone UI finish review: ship, no required fixes.
- [x] Another actual NGN100 TEST checkout independently saved incoming webhook success before explicit verification. All disposable records and identities removed; independent zero counts confirmed cleanup.
- [ ] Hosted schedule secret/activation awaits user confirmation; checked-in cron configuration is empty. Provider event lookup returned HTTP429; actual provider resend remains unverified. No live payments, purchases or emails enabled. See [operation and evidence](PAYMENT_RECOVERY.md).

## Real Paystack event replay —22October2026

- [x] Hosted NGN100 TEST checkout independently saved webhook success before customer sign-in. Two exact provider event resends each reached a fresh Delivered / HTTP200 result; one receipt remained byte-for-byte unchanged in the checked fields, the original order document was unchanged, and no test fulfilment run was created. Supersedes prior provider replay blocker.
- [x] Runner uses exact transaction-filtered event selection, handles resend counter resets via fresh delivery timestamps, checks all order receipts and safely cleans up on terminal timeout.148 units, TypeScript and the full actual replay acceptance passed; independent zero counts confirmed disposable-data cleanup. See [evidence](PAYMENT_RECOVERY.md).
- [x] User explicitly chose recovery prepared but paused. No cron secret, scheduled job or live payment access was added. Owner browser access, email and remaining pilot readiness checks remain separate.

## Hosted journey recheck —22October2026

- [x] Clean hosted cart → measured quote → accepted revision → actual Paystack TEST checkout → simulated Delivered journey passed, with customer/staff browser confirmation. Runner exited0 and independent counts confirmed fixture cleanup. Real orders stayed unpaid; business settings were retained.
- [ ] Real retailer imports returned manual fallback on both tested links. Automatic estimate pricing has no saved configuration. Customer/owner dashboard wording and workspace discovery need correction. These prevent claiming a fully automatic buying flow. See [test evidence and remaining gaps](STAGING_FLOW_CHECK.md).

## Hosted extraction activation —23October2026

- [x] User approved server-only Firecrawl setup,10 provider attempts/day and staging redeployment. New deployment reached Ready; two normal browser lookups populated Amazon/eBay product previews and survived cart refresh. Amazon price was retained; eBay price and all measurements remained unknown on these reads. Disposable cart/account cleanup completed. See [activation evidence and limits](PRODUCT_IMPORT.md).
- [ ] Broader listing/variant/price/weight coverage, automatic business FX/markup configuration and dashboard clarity remain separate work. Extraction activation does not enable jobs, email, live payments or scheduled recovery.

## Workspace navigation and wording —23October2026

- [x] Customer-account layouts resolve the verified user's database role and show **Admin workspace** only to staff/owners. Owners open `/admin/overview`; staff open `/admin`. The desktop topbar and mobile brand row use existing styles. Operations pages offer **My shopping** back to `/account`. Lookup failure hides the shortcut; existing server authorization remains authoritative.
- [x] Unpaid account summaries direct users to the order's payment status/available checkout options without falsely saying checkout is disconnected; no live payment is due. Live owner shipping rates say **Saved shipping rules**; local demo rates remain labelled illustrative.
- [x] Production build, TypeScript and148 units passed. With explicit browser-test approval, disposable owner/staff/customer sign-ins verified both destinations, reciprocal navigation, customer shortcut absence and direct staff-access denial. Desktop/mobile inspection confirmed the owner switch and saved shipping label;390px account had no horizontal overflow. No orders, payments or pricing mutations were performed. Temporary accounts/roles were removed; captures remain ignored local evidence under `.impeccable/review/workspace-clarity/`.
- [ ] User chose to wait for actual fee amounts. Business estimate pricing remains unset; automatic rate-feed readiness does not enable cart estimates by itself.

## Private staging extension package —23October2026

- [x] Separate hosted-origin build/package command preserves the existing local unpacked build. Fixed staging target, explicit16-file archive, integrity check, checksum and unexpected-file refusal passed, alongside bundle syntax and10 extension tests. A conflicting local origin cannot change the staging target. Generated artifacts stay ignored; no installation, settings or stored carts changed.
- [ ] Actual installed staging handoff, restart/concurrent-tab acceptance and hosted extension-to-payment journey remain separate. See [package instructions and limits](EXTENSION.md).

## Starting estimate fees and recovery feedback —23October2026

- [x] User authorized choosing starting figures with the latest reference. Saved owner-attributed pricing version1: automatic USD/NGN, zero markup,5% product service fee, USD5 US delivery/USD10 customs/USD5 local delivery per-cart allowances,10-minute lifetime. Shipping staysUSD0.50/kg actual with0.5kg rounding. Readback/history and a calculation-only example passed. These are provisional allowances, not carrier costs or final policies; exact verified packages and fresh prices remain prerequisites. See CART_ESTIMATES.md.
- [x] Recovery feedback now distinguishes missing/mismatched browser verification from invalid links, opens the reset form with same-browser/newest-email instructions, and explains sender restrictions/email limits without leaking provider messages or account existence. No authentication bypass, email send, password change or template modification is introduced. Delivered recovery and custom sender setup remain unverified.

## Durable Paystack TEST refunds —23October2026

- [x] Added owner-only full sandbox refund initiation/status checks for verified TEST receipts with approved cancellations. Private durable reservation prevents repeated provider POSTs after timeouts; authoritative proof checks bind domain, transaction, amount and operation marker. Version/terminal guards ignore late responses, signed refund events wake read-only reconciliation, and simulation conflicts are blocked in the database. No live settlement or scheduled recovery was enabled.
- [x] Applied migration and matching local history; real rolled-back permission/state checks,154 units, TypeScript, production build and isolated API regression passed. Disposable owner browser review confirmed initial/check-only controls at desktop/390px with no phone overflow; fixtures removed. No actual provider refund was requested. See [TEST_REFUNDS.md](TEST_REFUNDS.md).
- [ ] Fresh real Paystack sandbox refund/lifecycle acceptance and dedicated customer refund presentation remain. Live settlement, purchases, live refunds, installed extension acceptance and physical-device checks are separate.
- [ ] User confirmed domain, support email, business/trading identity and shipping partner are **not chosen**. Reliable custom-sender/recovery delivery and customer-facing policy publication remain blocked on those decisions; no invented contact details, carrier promises or legal policies were published. Provisional pricing from the previous milestone remains unchanged.
