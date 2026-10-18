---
version: 2
slug: quote-review-wait
primary_target: app/quote/[id]/page.tsx
related_targets: [app/spend-theme.css, app/components/quote-wait.tsx, app/components/quote-items.tsx, app/quote-workspace.css, app/admin/review-settings.tsx, app/api/v1/admin/review-settings/route.ts, lib/quote-review.ts]
---

Mode: Operate. User requests details visible without expansion and an admin-set wait spinner such as three minutes. Current identity is neutral black, Inter and teal under the full SP3ND adoption; this supersedes the dark/mint identity below. Existing authentication/workflow boundaries remain.

Details: product/quantity/options/source price/measurements are visible; saved shipping arithmetic and request reference are not disclosures. Existing help/history stay available. No new raster assets.

Motion thesis: one small spinner communicates review within the saved estimate; tabular remaining time explains the saved estimate. No page choreography. State continuity comes from server-saved start/duration, never component mount time. Reduced motion retains static ring/text/time.

Default 3-minute independent demo policy, editable 1–120 minutes at Admin / Rates & timing / Quotation wait time. New requests save current policy, old quotes fall back to creation time + 3 minutes. A valid customer reply starts a fresh review under current policy. Clarification hides the spinner; approval/decline ends it. Overdue reviews remain pending with honest copy. Origin/staff/version validation protects settings writes, and production endpoint returns 404.

Historical verification: the initial implementation passed 66 unit tests, build/typecheck, isolated workflow and production fake-provider authorization while browser access was policy-blocked and screenshots unavailable. That limitation has since been superseded by explicit changed permission and successful access.

## Historical distillation and review — 17 October 2026

The user rejected the cluttered, generic presentation. The frozen distillation keeps the established palette and font, presents each item once with image, quantity/options, labelled store price and listing measurements, and reduces waiting to a compact status band. Product facts and saved shipping calculations remain visible; the reference moves to the bottom. No new product raster assets were created.

Shared mobile shell: the duplicate topbar hides and the demo role switch moves to the brand row. Dashboard tables stack into rows with explicit Quote total or Accepted total labels. Their positioned wrapper contains visually hidden headings and eliminates the observed 52px overflow. Staff overview hides the zero-exception priority module and lets work queues span two desktop columns.

Valid opened captures, all under `.impeccable/review/`:
- `quote-clean-desktop.jpg` — quotation, 1440px.
- `quote-clean-mobile.jpg` — quotation, 390px.
- `quote-clean-user.jpg` — pending quotation, 481px user width.
- `quote-clean-approved-user.jpg` — approved quotation, 481px user width.
- `admin-clean-desktop.jpg` — staff overview, 1440px.
- `admin-clean-mobile.jpg` — staff overview, 390px.

The fresh independent finish reviewer returned SHIP for these captures, named surfaces and frozen source scope, with no material fixes owed. This is scoped visual signoff, not certification of the whole product or all states. The captures show an existing overdue pending review; a newly active three-minute countdown is not pictured. Saved timing, expiry, reduced-motion behavior and workflow continuity were checked through source and tests.

Browser interactions checked: Back to my quotes, HP2026 search and reopening the request. No acceptance, payment or real-data changes were performed during browser review. Final validation reports 66 unit tests, production build/typecheck, demo HTTP workflow and production fake-provider authorization all passing.

The mechanical scan at `/tmp/buyam-clean-quote-scan.json` reported only two typography advisories (22px quotation product title and 26px mobile brand). These intentional scoped roles are now extracted into DESIGN.md frontmatter and the sidecar metadata. No scan ignores were added; the scan snapshot predates that documentation refresh.

## Historical state-first critique fixes — 17 October 2026

Applied all four priorities from 2026-10-17T10-17-02Z__app-quote-id-page-tsx.md: status before product, explicit overdue recovery via return-later guidance/manual refresh/last successful check, acceptance context beside its action, and labelled per-unit shipping weights/calculation. Overdue/disconnected states use a static clock. Store links name Amazon/eBay where valid; full product names and listed measurements remain visible. No fabricated support endpoint or notification claim. Existing countdown policy, server-owned amounts and revision guards are unchanged.

Opened live desktop1440 and phone390 captures: quote-status-first-desktop.jpg, quote-status-first-mobile.jpg, quote-receipt-desktop.jpg and quote-receipt-mobile.jpg in .impeccable/review/. Intermediate780 and phone390 have document width equal to viewport. Manual refresh succeeded. Approved-state context is visible and associated with the button through aria-describedby; no acceptance was clicked. Viewport reset and temporary approved tab closed. No new sample records. Active countdown not newly exercised visually.

Verification: typecheck, production build, 66 unit tests and isolated demo HTTP workflow pass. Updated the existing shipping-heading assertion to the new label. No new ignores or suppressions. This pass was performed directly; no new independent finish-review claim.

## User correction superseding state-first order — 17 October 2026

The user rejected the prior arrangement. Current requirement: product first, review immediately underneath. Product facts remain visible in a tonal panel; the state uses an18px h2, not the page h1. The old Help disclosure is replaced by three visible FAQ answers, a desktop heading/answers grid that stacks on phone. Shared footer now has branded identity, description and real shopping/account links; demo reset remains separated under Demo tools. No fictitious support or legal pages.

Current captures: .impeccable/review/quote-product-first-desktop.jpg (1440) and quote-product-first-mobile.jpg (390). Live DOM confirms product before review, one h1, three FAQ questions, and no sideways overflow at either width. Previous status-first captures are historical and superseded. Typecheck passed; no workflow logic changed.

## Current SP3ND finish — 17 October 2026

The full SP3ND adoption supersedes prior palette/font and capture guidance in this brief: neutral black, Inter and teal now apply through `app/spend-theme.css`. Product first and smaller review feedback immediately beneath remains the user's required order. The quotation is capped at 880px; product panels use 16px corners, the review band 12px, desktop product titles 20px and mobile titles 18px. Required product/shipping facts, saved review state, decision context and visible FAQ answers stay intact. Shared header/footer use the current package wordmark and real destinations.

The fresh independent reviewer opened `spend-quote-desktop.jpg` (1440px) and `spend-quote-mobile.jpg` (390px), together with five current shop/account captures listed in the shopping brief, and returned **SHIP** for that frozen visual scope. No material visual fixes remained. Earlier quote captures remain historical. The active countdown is covered by existing timing/workflow checks rather than newly pictured evidence. The reviewer did not observe motion or independently repeat functional checks.

Parent reports production build/typecheck, 66 unit tests and isolated demo HTTP workflow passing (15,556ms); the temporary approval-service usage block is resolved. Browser sample confirmation → cart → delivery was exercised without creating a new quote, then the sample cart was cleaned. This is scoped evidence, not whole-product functional or accessibility certification. Real provider integrations remain paused. Current normative tokens and schema-2 extensions are in `DESIGN.md` and `.impeccable/design.json`.
