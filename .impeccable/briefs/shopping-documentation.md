# Shopping intake documentation

Scope: ordinary extension of the incumbent BuyAm customer interface. This record documents observed implementation and evidence; it does not establish a replacement visual identity or change product truth.

## Evidence

- Direction: `.impeccable/surfaces/app-shopping-intake-tsx.md` (Operate mode).
- Product context: `PRODUCT.md`.
- Implementation: `app/shopping-intake.tsx`, shopping rules appended to `app/styles.css`, and `app/components/cart-items.tsx`.
- Rendered evidence inspected: `.impeccable/review/shopping-desktop.jpg` (1440px wide) and `.impeccable/review/shopping-mobile.jpg` (390px wide).
- The captures show a manually confirmed QA headphones item after the blocked-store path described in the surface brief. Its price is explicitly unconfirmed. They are not evidence of successful store extraction or a complete quotation/payment journey.

## Incumbent compatibility

The existing BuyAm wordmark, navigation, demo banner and footer remain visible. The shopping surface uses the incumbent Arial/sans-serif stack, off-white canvas (`#f6f8f2`), dark-green text (`#183b2d`), green actions (`#1b5d43`), underlined secondary controls and restrained green-grey dividers (`#dce4d7`). It reuses white rounded native-form panels and existing focus-visible treatment. No replacement branding, font family or decorative visual world was introduced.

The desktop surface pairs the listing-entry form and cart with a pale-green summary (`#eaf0e2`). Its two-column ratio is 1.55:1 with a 40px gap; the summary is sticky with a 24px top offset. Below 700px the layout becomes one column, with a 28px gap and a static summary after the cart. The 390px capture shows the input and import action stacked, wrapped navigation, readable cart details and quantity/edit/remove controls without visible horizontal clipping.

The 12px summary corner radius is a local variation within the incumbent rounded-panel language, rather than a new global radius scale. Existing shared form-panel rounding and mobile padding remain in use. Cart rows and confirmed-cart lists use dividers and spacing rather than an additional card system. No new motion vocabulary is present.

## Interaction documentation

The entry flow accepts supported listing links, attempts import, allows manual confirmation and labels the sample-item path explicitly. Confirmation exposes product name, quantity and variation; available listing imagery, currency/price, retrieval time and availability are conditional. Cart rows expose quantity adjustment, editing and removal. The summary preserves unknown costs and distinguishes listing previews from the delivered naira quotation.

Delivery review submits the cart as one quotation request. The implementation states that no payment is collected at request time and that draft cart storage is limited to the current browser tab. The confirmed-cart component carries item details and listing-preview wording into subsequent views. These observations document interface behavior from source; the two still captures alone do not verify all interaction states.

## Raster provenance

No new shipping raster assets were introduced for this surface. Optional product imagery is a remote image URL supplied by the listing-import result, rendered with descriptive product alt text and hidden on load failure. These store images are conditional listing evidence, not newly commissioned brand assets. The inspected JPG files are review evidence only, not shipping UI assets.

## Drift and boundaries

`DESIGN.md` and `.impeccable/design.json` were already absent when this documentation pass inspected the project. Their absence is documentation drift, not evidence that BuyAm lacks an incumbent system. The surface brief's generic finish line names DESIGN.md; this pass records the existing absence without creating or repairing global design documentation, consistent with the explicit scoped write boundary.

No application files, README, PRD, PRODUCT.md, DESIGN.md or existing design artifacts were modified by this pass. The only document written is this record. The shopping extension is compatible with the observed incumbent interface; the evidence supports that scoped conclusion, not a new global design-system declaration.
