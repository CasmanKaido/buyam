---
version: 2
slug: browser-extension
primary_target: extension/src/ui.mjs
related_targets: [extension/src/ui.css, extension/src/content.mjs, extension/src/options.css, app/extension/transfer.tsx, app/extension/extension.css]
---

# BuyAm browser extension

## Scope and authority

Mode: Operate. The user supplied SP3ND embedded Amazon panel and cart/dialog references and approved implementation. This is an ordinary extension of the established neutral-black, Inter and teal world in `PRODUCT.md` and `DESIGN.md`, not a replacement identity. The surface strategy is compact embedded product panel → focused cart → explicit website confirmation, delivery and quotation flow. BuyAm retains its own identity, content and workflow boundaries; no SP3ND services or assets are used.

This brief records the implemented surface and its bounded review evidence. It does not refresh root tokens or the design sidecar. Implementation and installation details live in `docs/EXTENSION.md`.

## Observed expression

The product panel sits above a recognized Amazon/eBay purchase box, with a fixed bottom-right fallback when that anchor is absent. Its shadow-root UI isolates host-store styling. The panel uses a neutral panel fill, fine gray boundary, compact padding (18px) and softly curved corners (12px). Item name, listing price, editable options and quantity precede the teal Add to BuyAm cart action. Small supporting copy makes package-weight uncertainty explicit. Read page again remains a secondary recovery action.

The cart is a native modal dialog, capped at 740px with viewport margins and scrolling. Its header names the cart, rows group product identity/options/source and quantity/removal, and the raised tonal footer holds subtotal, shipping/fee context and the full-width Continue on BuyAm action. Dividers replace repeated floating cards. The modal dims the store page, restores focus on close and supports Escape through native dialog behavior. Focus uses a visible teal outline. A short opening reveal (160ms) is disabled for reduced motion.

The website transfer is a restrained reading column capped at 860px. It reuses the existing cart-item presentation and requires Confirm items and continue before merging into this tab's cart. Delivery and quotation then continue through the existing shopping flow. The extension popup reuses the same UI; settings use the same neutral layers, Inter and teal action treatment.

## Alignment and limits

Observed alignment with the incumbent system: neutral black layers; off-white text and muted metadata; teal next actions and links; contained product imagery when available; compact operational hierarchy; tabular monetary figures; rounded controls and quiet separators. The extension's font alias was corrected to Inter, including document font registration for shadow-root rendering. Settings colors and control radius were aligned with the incumbent world.

Minor nonblocking consistency observations remain: the extension uses a plain upright BUYAM wordmark rather than the website's italic package wordmark, and the modal adds a shadow (`0 18px 60px #0006`) while ordinary incumbent panels are flat. Its border and shadow combination is a local elevation treatment, not a new global token. These observations did not require material fixes in the reviewed fixture states.

Unknown prices and package measurements remain unknown. A listing subtotal is not a delivered or payable total. Package weight is subject to staff confirmation; product weight never substitutes for missing package weight. Adding, transferring or confirming a cart performs no real payment or store purchase. The extension keeps store checkout controls separate and hands off to the website for delivery, verified account, staff pricing, quotation and ongoing orders.

## Detector record

One scoped detector scan surfaced two font-alias warnings, one settings Inter warning and four palette/radius advisories. The pass corrected the alias to actual Inter and aligned settings colors/radius. The `overused-font` advisory for the settings page is an intentional exception to the generic detector: the user pinned the Inter direction. `.impeccable/config.json` records a file-scoped suppression with rule `overused-font`, value `*`, limited to `extension/src/options.css`. No second detector run was made, respecting the skill's scan ceiling. This exception does not suppress other rules or authorize a whole-product clean claim.

Pre-existing root documentation drift was observed: several `DESIGN.md` frontmatter radius/spacing entries contain color values. It is outside this surface's write boundary and was not repaired. Root `DESIGN.md` and `.impeccable/design.json` retain their existing state.

## Review and verification — 17 October 2026

The fresh independent finish reviewer returned **SHIP** for two localhost fixture captures at desktop width 1280px, with no material fixes owed:

- `.impeccable/review/extension-panel-desktop.jpg` — compact embedded panel beside an explicitly illustrative store product.
- `.impeccable/review/extension-cart-desktop.jpg` — focused populated cart dialog with quantity two and USD 258 item subtotal.

This is scoped visual signoff for those two fixture states. The fixture runs the extension's actual UI and extraction modules, but its local cart adapter and same-tab continuation differ from installed Chrome. The captures do not certify actual retailer layouts, toolbar-popup behavior, mobile layouts or every interaction state. The fixture merchandise image is illustrative, not a live listing.

Parent validation reports typecheck, Next production build and 82 unit tests passing, plus eight real-browser DOM extraction fixture checks (the eighth verifies that unrelated structured data cannot supply a missing main-product price). The browser walkthrough verified add two units, refresh/reopen, website transfer, refreshed transfer confirmation, explicit merge and delivery with the correct USD 258 subtotal. A selected-colour change required renewed confirmation; variant lines stayed separate and removing one preserved the other. This evidence covers the handoff/delivery path without creating a real purchase or payment.

Installed Chrome verification remains pending: actual Amazon/eBay layout variants and rerenders, toolbar popup, settings, permissions, restart persistence and cross-tab updates. Worker concurrency/storage/tabs checks use mocks. Distribution, Chrome Web Store review and production merchant launch readiness remain open; no release is claimed.
