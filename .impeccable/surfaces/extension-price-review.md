# Extension listing review

Mode: Operate. Scoped hardening of the incumbent browser-extension panel, not a redesign.
THESIS: Add must use the same product, selected options and price the customer just reviewed.
OWN-WORLD: Preserve existing neutral black, Inter, teal panel/cart, fields and status region. Fixture store remains explicitly illustrative. No new assets or system tokens.
STORY: Read listing → edit item/options/quantity → Add checks latest identity and price → changed price refreshes the panel and asks for another review → next Add opens the existing cart.
FIRST VIEWPORT: The updated listing price and nearby status explain why Add did not save. Price-only refresh preserves customer edits and quantity; failed rereads preserve inputs and cart.
FORM: A changed currency or missing price also requires renewed review. Existing product/option guards stay in place. Structured data selects the requested listing, never an unrelated first recommendation or aggregate/default offer for a selected variant.
FINISH: Bounded localhost desktop1280×900 and phone390×844 captures of price-change feedback and successful cart. Real DOM extraction fixtures and pure selection/guard tests. Installed Chrome and real-store compatibility remain unverified until Chrome is connected/loaded; do not imply otherwise. No comp.

## Scope and system alignment

This Operate pass hardens listing review in `extension/src/ui.mjs`, `extension/src/core.mjs` and `extension/src/extract.mjs`. It retains the existing panel, fields, status region and cart dialog. No CSS, assets or global design-system changes were required. The neutral-black layers, Inter hierarchy, teal actions and tabular prices remain the expression recorded in `browser-extension.md`, `PRODUCT.md` and `DESIGN.md`.

## Reviewed behavior

Add rereads the listing and compares product, selected options, price and currency with the reviewed state. A price-only change updates the displayed price while preserving the edited item name, options and quantity; the customer must press Add again after review. Missing-price feedback leaves the cart unchanged on that attempt. Product and option changes retain their separate renewed-review guards. Structured-data extraction associates offers with the requested listing and selected variant, rejecting unrelated recommendations and aggregate/default offers that cannot establish the selected price.

The bounded walkthrough confirmed that renewed Add saved two units at USD 159 each, producing the USD 318 item subtotal. Listing subtotal remains separate from shipping and fees, and no purchase or payment occurs.

## Finish evidence — 19 October 2026

The fresh independent finish reviewer returned **SHIP**, with no material fixes owed, for these four validated full-page localhost captures:

- `.impeccable/review/extension-price-review/desktop.png` — price-change feedback, 1280×900.
- `.impeccable/review/extension-price-review/mobile.png` — price-change feedback, 390×844.
- `.impeccable/review/extension-price-review/desktop-cart.png` — successful cart, 1280×900.
- `.impeccable/review/extension-price-review/mobile-cart.png` — successful cart, 390×844.

These are bounded fixture states using the extension components. Phone captures demonstrate the responsive component preview only; they do not establish mobile Chrome extension support.

## Verification and limits

Parent validation reports 140 unit tests, application typecheck and production build, extension build and syntax checks, and 12 real-browser DOM extraction fixtures passing. The browser walkthrough covers retained edits, renewed Add, the USD 318 subtotal and unchanged cart after unavailable-price feedback. This evidence does not certify every retailer layout, toolbar popup, installed storage lifecycle or real-store compatibility.

Native Chrome inspection found BuyAm was not installed. Installed Chrome and real-store checks remain pending; loading the extension and granting site access require user confirmation. No installed-extension or merchant-launch readiness is claimed.

## Drift not adopted

Pre-existing `DESIGN.md` metadata drift remains: `rounded.field`, `rounded.panel` and `spacing.panel` contain color values instead of dimensions. This ordinary extension task does not authorize a root-system refresh, so neither `DESIGN.md` nor `.impeccable/design.json` was repaired. The incumbent extension's upright wordmark and local cart-dialog shadow remain the previously recorded surface observations, not new global rules.
