# Demo acceptance — 16 October 2026

## Extension-to-delivery recheck —20October2026

The current extension cart format passed the complete local shopping and sample-fulfilment journey. This pass used synthetic contacts/items/rates in disposable application copies, with external providers disabled. It does not replace the separate Paystack hosted sandbox evidence or certify live payment readiness.

- Expanded `tests/integration/demo.test.ts` to create its two-line cart through the extension's real fragment serializer and website validator. Seller/condition/availability text, selected eBay `var`, quantities, image and product-basis measurements enter the actual quotation routes. Assertions preserve those details and an unknown listing price through quotation, acceptance, revised kg charges, simulated checkout and every delivery stage. Existing duplicate-action, stale-version, cancellation, refund, privacy and saved-total checks remain.
- Enhanced offline HTTP acceptance passed in17.64s; typecheck passed. No product code changed in this checkpoint.
- Browser walk-through: fragment confirmation → two-line cart → synthetic delivery details → requested quote with the three-minute estimate → staff kg pricing → customer acceptance → order checkout. Two headphone units at0.75kg rounded to1kg each; a0.3kg case rounded to0.5kg. At the synthetic USD10/kg rate,2.5 billable kg costUSD25. ProductUSD300 + shippingUSD25 + serviceUSD5 atNGN1385/USD producedNGN457,050, consistently shown on quote, checkout and tracking.
- Simulated failure left the order awaiting payment with retry feedback. Simulated success moved it into the sample purchase queue. Staff recorded purchase, warehouse receipt, dispatch, arrival in Nigeria, out for delivery and delivery through the browser controls. Recording actual shipping costUSD28 left the acceptedUSD25 shipping snapshot andNGN457,050 total unchanged. Reloading the customer view showed Delivered, correct carrier/tracking, both item snapshots and the selected eBay link. Internal purchase/warehouse reference strings were absent from the customer view.
- Screenshots: `.impeccable/review/shopping-acceptance/delivered.png` (full history) and `delivered-overview.png` (overview), ignored local evidence. This was an in-app-browser desktop check of the website handoff and subsequent flow, not another installed-extension certification, mobile review, real retailer purchase or carrier test.

The disposable browser fixture/server and HTTP fixture were removed after verification. Main demo records, business rates, environment credentials and installed Chrome cart were not changed. No payment provider, email or product-extraction call was made. Current outstanding work includes installed browser restart/concurrent-tab acceptance, hosted callback/webhook delivery, real merchant configuration, deployment and a supervised pilot; see newer BUILD_PLAN entries for implemented work beyond the historical milestones below.

The local demo passes the tested shopping and operations journeys. This checkpoint covers simulated transactions and local persistence. Supabase reconnection, real payments, purchases and shipping remain paused.

## Core journey recheck — 17 October 2026

- Live configured importer returned Sony WH-1000XM5, USD 198.00, a store image and product-basis measurements. Package measurements still require staff confirmation. One Amazon URL was checked; this does not establish store-wide coverage or live eBay success.
- All 64 unit tests and typecheck passed. Expanded offline HTTP acceptance passed in 12.9 seconds.
- The same two-line cart now runs through kg-based quotation, rate change, revised quotation, acceptance, simulated checkout and every delivery milestone. Assertions verify quantities, image, immutable shipping snapshot and accepted total remain intact, including after a disk read. Forged totals and stale rates/acceptances remain rejected. This suite uses fixture product details and simulated operations, not a live purchase.
- Fixed test-server isolation: the acceptance suite snapshots application files into a temporary directory without copying `.env.local`, so it can run alongside the open preview without sharing its dev lock/cache or customer data. Temporary files are removed afterward.
- No application workflow blocker was found within these checks. Browser interactions were not rechecked in this pass; the desktop/mobile evidence below is from the previous design checks. Real payments, durable authenticated database workflows and carrier operations remain launch requirements.

## Results

| Journey | Evidence | Result |
| --- | --- | --- |
| Link intake and recovery | Browser: unsupported URL rejected, sample item recovered, edited details survived Back and reload | Pass |
| Clarification and approval | Browser: request → staff question → customer reply → priced approval, with polling updates | Pass |
| Quotation revisions | HTTP: new version requires fresh acceptance, stale acceptance rejected; units prevent delayed reads regressing current state | Pass |
| Checkout and retry | Browser: simulated failure remains retryable, success enters purchase queue; HTTP also covers cancellation and duplicate attempts | Pass |
| Purchase to delivery | Browser: purchase reference/cost → warehouse reference/weight → dispatch cost/tracking → Nigeria arrival → last mile → delivered; reload retained history | Pass |
| Operational holds and privacy | HTTP: cost review blocks progression, resolution preserves accepted total, customer responses exclude staff records | Pass |
| Cancellation and refund | Browser: request → decline → re-request → approval → full simulated refund, with both decisions retained | Pass |
| Cancellation guards | HTTP: pending requests block conflicting actions, cancelled orders cannot advance, duplicate refunds rejected | Pass |
| Dashboard and inbox | Browser: completed journeys grouped correctly, updates visible, individual read marker/count persisted after reload; HTTP verifies ownership | Pass |
| Empty and invalid states | Browser: staff attention filter becomes empty after resolution; HTTP: malformed quote ID returns 400, missing quote/order returns 404 | Pass |
| Connection interruption | Browser: loaded quotation remained visible with error/retry control while server stopped, then recovered automatically after restart | Pass |
| Responsive and keyboard checks | Browser: intake, account, order and staff layouts at 390px had no horizontal overflow; desktop inspected at 1280px; sampled controls have 44px height and visible keyboard focus | Pass within tested scope |

## Corrections made

- Quotation reads respect demo state versions and live progression, preventing delayed responses from undoing a displayed acceptance or reply. Reads from a departed quotation cannot replace the current one.
- Added a quotation retry control, clearer accepted-order navigation and expired-quotation next steps. Expiry dates use Lagos time.
- Intake controls wait for saved-draft restoration before accepting input.
- Improved secondary text/placeholder contrast, mobile form stacking and control target sizes while retaining the existing identity.

## Automated verification

- `npm test`: 45 passing unit tests.
- `npm run typecheck` and `npm run build`: passed.
- `npm run test:demo`: full isolated offline HTTP acceptance passed with a temporary store and unusable provider credentials.
- `npm run test:integration`: isolated production authentication, ownership, staff authorization and quotation capability checks passed.
- Scoped design detector: one existing Arial font warning, retained to preserve the incumbent identity; no other findings in scanned files.
- Independent finish review: no material fixes within the acceptance-refinement scope; refreshed desktop and five mobile/staff captures were accepted. Automated checks were run by the primary agent.

## Reviewable local examples

Two explicitly labelled QA examples were added without resetting existing sample data:

- **QA acceptance · headphones · 16 Oct** — order `36a61675-8f0b-40d4-aed8-1fab2f6f1015`, delivered, simulated total ₦300,800.
- **QA acceptance · cancellation · 16 Oct** — order `33728551-6b94-4fad-85da-abc9f3bb7000`, cancelled with a full simulated ₦230,400 refund.

Screenshots are in `.impeccable/review/acceptance-*.jpg`. The development server is restored at port 3000.

## Limits and next milestone

These checks use one browser engine with desktop/mobile viewport emulation. Physical touch devices, screen readers, other engines, production load and delivered email were not tested. Automatic recovery was verified; a successful manual retry before polling recovered was not separately exercised. This is not a full accessibility certification.

The next production milestone is persistent order, fulfilment and inbox records in Supabase with customer/staff policies, followed by these journeys with separate authenticated sessions. That work resumes when Supabase is unpaused. Public launch also requires real payment/webhook/refund integration, shipping/pricing providers, verified owner/email setup, abuse controls, notification retries and monitoring, as listed in README.md.

## Independent shopping flow — 16 October 2026

- 59 unit tests, typecheck, production build, offline demo HTTP workflow and production fake-provider authorization suite passed.
- Browser verified actual Amazon link import returns honest manual fallback; confirmed manual item appears in responsive cart at 1440px and 390px without overflow.
- Browser verified explicitly labelled sample item → cart → delivery → created quotation `748e01ea-3cff-444b-8998-76cd322722ee`. Sample data only; no external order/payment/email.
- HTTP workflow verifies multi-item quantities survive acceptance into the order and staff quotation controls the amount, ignoring submitted listing totals/forged summary.
- Optional Firecrawl adapter passed mocked success/failure tests; no key configured, so live provider extraction is unverified.
- Impeccable finish review: **ship**, scoped to demo interface/source and supplied desktop/mobile cart captures. Documentation confirms incumbent compatibility. Existing missing DESIGN.md/sidecar left standing. Scoped broken-image regex false-positive ignore retained in lib/product-import.ts; incumbent Arial exception retained.

## Weight-based shipping — 16 October 2026

- 63 unit tests passed, including unit conversion, absent/partial measurements, quantity multiplication, actual/higher-of weight, per-unit rounding, settings validation and immutable rule snapshots.
- Offline HTTP suite passed: missing rate and unconfirmed packages block cart approval; cross-origin settings writes and stale rule versions fail; server replaces a forged international shipping amount; changing rate preserves issued quote/order values; revised quotation requires fresh acceptance and updates the order snapshot while retaining history.
- Production build, typecheck and fake-provider authorization suite passed. Demo shipping settings GET/POST return 404 outside local development.
- Live Amazon importer returned unverified product-basis measurements. These are displayed as product facts and do not prefill package fields. Actual package data remained a staff-confirmation task.
- Browser verified illustrative admin rules ($10/kg, higher-of, divisor 5000, 0.5 kg rounding), 0.8 kg / 30×20×10 cm → 1.2 volumetric → 1.5 billable → $15. Approved sample quote `748e01ea-3cff-444b-8998-76cd322722ee` shows the saved calculation to the customer.
- Desktop 1440px and phone 390px captures for admin and customer quote viewed; document width matched viewport. Impeccable reviewer disposition **ship**, no material fixes.
- No payment work, real funds, Supabase changes or live orders. Shipping settings remain local demo data.

## Focused UI — 16 October 2026

User requested a simpler, less confusing interface like SP3ND's shopping entry. Preserved BuyAm's identity and all workflow rules.

- Shop starts with one product-link field and action; empty carts have no summary panel. Item confirmation and delivery are separate task states. Manual/sample entry remains under Other ways to add an item.
- Header is Shop / My orders / More; Updates, staff workspace and account access live in More. Demo marker is one line; reset remains under footer Demo tools.
- Staff quotation requests are compact expandable rows. Shipping settings moved to a separate workspace tab. Existing approval, revision, clarification and decline controls remain inside each row.
- Customer quotation is one column. Full monetary breakdown, exchange rate, expiry and acceptance remain visible; item details, shipping calculation, history, reference and help use labelled disclosures. Removed the elapsed timer and repeated sidebar copy.
- Browser verified sample item confirmation → cart → delivery, shipping settings tab, and expanding the saved customer shipping arithmetic. Eight final desktop (1440) / mobile (390) captures inspected for shop, cart, staff queue and quotation.
- 63 unit tests, typecheck, production build, offline cart/shipping/order suite and production fake-provider authentication suite passed. Changed-target static design detector returned no findings. No new suppressions.
- Impeccable finish review: **ship** at the supplied surfaces/evidence. Documentation completed in `.impeccable/briefs/simple-ui-documentation.md`. Existing missing global design documentation remains pre-existing drift.

## Dark shopping redesign — 16 October 2026

The user explicitly selected a dark SP3ND-like appearance with rich product imagery, a compact layout and a bright action. This supersedes the previous light visual direction.

- Charcoal/mint theme, self-hosted Instrument Sans and original generated product photography. Generated products are illustrative atmosphere, not catalogue offers. Exact image prompt: `.impeccable/assets/shop-products-prompt.txt`; shipped compressed asset: `public/images/shop-products.webp` (with provenance sidecar). Original generated image remains in the tool's output directory; unreferenced workspace PNG removed.
- Actual Amazon Sony listing imported through configured extraction service in browser; $198 listing preview and loaded store thumbnail verified. Confirmation → cart → delivery checked. Returning to the cart after navigation retains the validated thumbnail. No request/order or payment created for this live listing. Agent-created test cart removed through UI afterward.
- Thumbnail URLs share the fixed HTTPS store-image allowlist with the importer. Added validation coverage for local/HTTP/data/credential-bearing and misleading-host images.
- Eight final 1440px desktop / 390px phone captures viewed for shop, cart, staff requests and quotation. Preview-strip layering fixed. Mobile menu exposes Updates, Staff workspace and Account access.
- 64 unit tests, typecheck, production build and offline cart/shipping/order workflow passed. Production fake-provider authorization checks also passed.
- Fresh dark-world review disposition **ship**, no material fixes, scoped to the supplied captures and sampled source. Instrument Sans retained as an intentional narrow font exception, recorded with agent-selected rationale; user confirmed the direction, not the exact font. No other detector findings. Raster scan: one asset, zero missing provenance.
- No fiat/crypto integration, live Supabase changes, purchases, email or funds. Existing pricing and staff package confirmation rules retained.

## Focused dashboards — 17 October 2026

- Customer default view now separates required actions from waiting requests/in-progress orders. Quotes, Orders and History are separate server-rendered views, with account details disclosed rather than competing with shopping actions. Required order actions do not repeat in the in-progress list.
- Staff order rows are collapsed by default, exposing product, next step, stage and accepted amount. Search and queue selection stay visible; advanced status/attention filters, purchase records and update controls remain available on demand. Quotation review starts with requests awaiting a quote, with all statuses still accessible.
- Owner overview defaults to outstanding Work; Costs and Activity render independently. Cost filter links and refresh preserve the selected view; legacy `costs=over` links remain supported.
- Verification: 64 unit tests, typecheck, production build and full isolated HTTP workflow passed. HTTP checks cover customer history/quotes/order views, visible decline/refund decisions, independent owner views, cost filters and the existing multi-item quote-to-delivery journey. Interactive client filters/disclosures were source-reviewed, not exercised in a browser in this pass.
- Browser URL policy rejected local preview access. No workaround was attempted. New desktop/mobile screenshots, visual overflow checks and keyboard interaction verification remain pending. Previous visual evidence below does not cover this dashboard change.
- Design review: preserved dark tokens and type family, compact divider-separated rows and native disclosure/navigation controls. Static scan reported advisory design-documentation mismatches in the existing dark stylesheet; new dashboard role sizes are documented in DESIGN.md. No suppressions added, no broader palette/tooling cleanup performed. Disposition: functional checks pass; visual signoff pending.

## Reference-led dashboard rebuild — 17 October 2026

The user rejected the prior tab-only layout as scattered and supplied a modular dashboard reference. Customer/admin nested layouts now share persistent desktop navigation and a compact topbar, with icon-and-text scrolling navigation on phones. The existing dark/mint palette remains.

- Customer overview: bounded required-action previews with reasons, real shopping counts, delivery watch, recent requests table, latest updates and in-progress records. Full actions, quote/order/history search and account details have explicit destinations.
- Staff: request-count buttons apply actual filters; shipping settings is directly accessible in the rail; expandable order controls remain. Owner overview combines attention items, stage queues, configured kg rate, recent orders and team updates. Cost review and full activity retain separate routes.
- Verification: 64 unit tests, production build/typecheck, isolated demo shopping-to-delivery acceptance (~13.1 seconds) and production fake-provider account/ownership/staff suite passed. The authenticated identity assertion now checks Account details, where email/security controls moved. Final link-only adjustment separating All quotes / All orders was typechecked.
- No new providers, Supabase writes, financial operations, purchases, generated raster assets or detector suppressions. The scoped static scan reported type-role documentation advisories; actual dashboard type roles now appear in DESIGN.md and the validated schema-v2 sidecar.
- Fresh finish review disposition: **recapture**. Browser URL policy prevented current 1440px desktop and 390px mobile evidence. No workaround was attempted. Source review confirms the new structure but does not establish rendered fidelity, overflow, contrast or interaction QA. Visual signoff remains pending.

## Visible quote details and review estimate — 17 October 2026

- Quote item details (including trusted thumbnails), request reference and saved shipping calculation are visible immediately rather than collapsed. Optional help and revision history remain disclosures.
- Requested quotations show a reduced-motion-aware spinner and a saved-deadline countdown, defaulting to an estimated 3 minutes. Reloads/polling do not restart it. When the estimate elapses, the UI says the review is taking longer and continues waiting for an actual staff decision. Network errors distinguish an unavailable latest status from a completed review. No timer action approves, prices, charges or advances an order.
- Admin → Rates & timing → Quotation wait time saves an independent 1–120 whole-minute policy. Staff authentication, same-origin writes and optimistic versions guard the demo endpoint. Changing it affects new requests and reviews restarted after a valid customer reply; issued countdowns retain their saved estimate. Clarification pauses the spinner until the customer replies. Historical quotes use creation time with a 3-minute fallback.
- 66 unit tests, build/typecheck, full isolated HTTP workflow and production fake-provider authorization checks passed. Coverage includes countdown boundaries/reload stability, invalid durations, version/origin guards, saved estimate isolation, reply restart and production 404 boundaries. Static design scan found advisory type-role documentation mismatches only; no new suppressions.
- This timing policy is local-demo only, alongside the other new workflow settings. Browser visual/interaction verification remains pending because preview URL policy is blocked; no workaround or new screenshot claim.

## Browser-verified quote cleanup — 17 October 2026

After the user confirmed the website permission change, browser access to the live local app succeeded. This supersedes the blocked-review limitation for the specifically inspected surfaces below; older records remain historical.

- Inspected the actual admin overview, customer overview/list and pending HP laptop request. At the user's 481px viewport the quote repeated its product title/status, exposed the raw reference before useful facts and placed the wait feedback below lengthy duplicate copy.
- Quote now presents each product once with image/fallback, quantity/options, explicitly labelled store price and listing measurement provenance. All product facts stay visible. A shorter wait band preserves the existing saved countdown and honest overdue state; full delivered pricing, expiry, acceptance and shipping calculation remain exposed. Raw request reference moves beneath useful content. No review, quote amount or order state changed.
- Mobile workspace removes the duplicate topbar while keeping the demo-role switch in the brand row. Admin queues lead when there are no order exceptions, instead of a large zero-count hero. Recent-record tables stack with labelled amounts on phones.
- Fixed observed 52px document overflow: an absolutely positioned screen-reader-only header escaped its scroll container. The positioned table wrapper contains it; final phone page width 390 equals viewport 390, and quote width 481 equals viewport 481.
- Actual captures saved and opened: `quote-clean-desktop.jpg` (1440), `quote-clean-mobile.jpg` (390), `quote-clean-user.jpg` (481), `quote-clean-approved-user.jpg` (481), `admin-clean-desktop.jpg` (1440), `admin-clean-mobile.jpg` (390), all under `.impeccable/review/`. Viewport override reset after verification. These cover the pending overdue quote, a complete approved quote and the admin overview, not every workflow state.
- Browser verified Back to my quotes → search HP 2026 → one matching request → reopen request. Did not accept a quotation, modify staff settings, add sample records, purchase or move funds. Existing pending request was overdue; a fresh active 3-minute countdown was not separately exercised in-browser. Deadline/reload/clarification behavior remains covered by unit and HTTP tests.
- 66 unit tests, typecheck/production build, full isolated demo workflow and fake-provider production authentication/ownership/staff suite passed. Static scan: two advisory type-role documentation mismatches (22px product title and 26px mobile brand), no non-advisory findings and no new suppressions.
- Fresh independent finish review disposition: **ship**, scoped to six supplied captures and named source. No material fixes. This is not a whole-product design/accessibility certification. The established dark/mint palette and operating boundaries remain.

## Quote critique fixes — 17 October 2026

- Review status precedes product details. Overdue reviews stop spinning, retain the original estimate, explain leaving/returning and offer a working manual check with last successful check time.
- All listing details remain visible; named store links and prices are grouped. Shipping labels actual/size-based/charged weight, preserves package dimensions, per-unit rounding, rate and calculation.
- The full receipt precedes one decision region with naira total, exchange rate, readable WAT validity and an acceptance explanation next to the button. No purchase/payment is implied by acceptance.
- Browser verified pending and approved states at1440/390, intermediate780 fit and manual refresh; captures stored in .impeccable/review/quote-status-first-{desktop,mobile}.jpg and quote-receipt-{desktop,mobile}.jpg. No records modified. Fresh countdown not newly pictured.
- 66 unit tests, typecheck, production build and isolated demo workflow pass. Existing shipping-heading assertion updated. No new suppressions. No support/provider integration added.

## Import and pricing regressions — 17 October 2026

- Partial provider extraction no longer erases a known direct-page price/currency pair, image or availability. Null/invalid enrichment retains known fields; package fields never borrow product-basis measurements. Mocked provider regression tests cover these cases without external calls.
- New quote pricing uses the complete quantity-aware USD listing subtotal, when known. Unknown product totals, other fees and FX are blank and required. Issued revisions preserve saved values, including zero. Browser verified a319.98USD laptop no longer defaults to85USD; no approval performed.
- New USD amounts require whole cents. Exact decimal conversion rounds the aggregate to kobo; deterministic largest-remainder display rows sum to the saved total in current/history views. Existing issued quotes keep their saved total. Fractional-FX HTTP regression rejects sub-cent input without mutation, then approves/accepts and creates an order at3201kobo.
- 73 unit tests, typecheck/build, production-auth integration and expanded demo workflow pass. Saved browser evidence .impeccable/review/fixed-imported-quote-pricing.jpg. Existing current/history quote totals were checked in browser. No real funds, live database migrations or external product/provider calls.

### Supabase adapter regression — 17 October 2026

The demo and Supabase now share quote/order validation and transitions through a scoped persistence adapter. Final isolated demo acceptance passed in13.25s; preview data was preserved. Production fake-provider authentication passed; 74 units and build/typecheck passed. Real Supabase multi-account cart/quote/unpaid-order acceptance is documented in SUPABASE_WORKFLOW.md. Demo checkout/refunds remain unavailable against live records.

### Browser shopping flow — 17 October 2026

Request67b3bb29-6f10-493d-afe1-e924665e7f43 (`QA flow · HP 2026 Everyday Laptop`) and order3455770f-94d9-4ba6-9465-05715bb06788 are intentionally labelled local fixtures. Real Amazon import, quantity/subtotal, reload, address, visible product/countdown, staff question/customer reply, package shipping approval, complete breakdown and acceptance/order snapshot were checked in-browser. The saved total is NGN1,053,056; no payment was taken. Existing sample shipping settings were retained.
