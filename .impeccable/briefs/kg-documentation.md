# Weight-based shipping documentation

Scope: ordinary extension of BuyAm's incumbent staff quotation and customer review interfaces. This is a scoped evidence record, not a new visual identity or global design-system declaration. The approved behavior is an admin-controlled per-kilogram rate with imported measurement context and staff-confirmed package inputs. Payments remain deferred.

## Evidence

- Direction: `.impeccable/surfaces/app-admin-shipping-settings-tsx.md` (Operate mode).
- Durable context: `PRODUCT.md`.
- Interface source inspected: `app/admin/shipping-settings.tsx`, `app/admin/package-editor.tsx`, `app/admin/queue.tsx`, `app/components/shipping-breakdown.tsx`, and the shipping rules appended to `app/styles.css`.
- Supporting source inspected: `lib/shipping.ts` and the remote-image handling in `lib/product-import.ts`.
- Rendered evidence inspected: `.impeccable/review/kg-admin-desktop.jpg` (1440 × 3605), `kg-admin-mobile.jpg` (390 × 5060), `kg-quote-desktop.jpg` (1440 × 1940), and `kg-quote-mobile.jpg` (390 × 2672), all under `.impeccable/review/`.

The admin captures show an expanded shipping-rules disclosure, a saved $10/kg rule, the higher-of-actual-or-volumetric method, a divisor of 5000 and a 0.5kg increment. The quotation editor shows one headphones unit with 0.8kg actual weight and 30 × 20 × 10cm dimensions. The displayed result is 1.2kg volumetric, rounded to 1.5 billable kg, costing $15. The customer captures repeat that arithmetic with saved rule version 1 and show international shipping of ₦24,000 at the displayed ₦1600/$1 quotation rate. These are explicitly labelled sample-data screens.

## Incumbent compatibility

The wordmark, navigation, demo banner, footer, staff queue and customer quotation panels retain the incumbent composition. Shipping inherits Arial/sans-serif, the off-white canvas (`#f6f8f2`), dark-green text (`#183b2d`), green actions (`#1b5d43`), white panels, underlined links and restrained green-grey dividers. No new font, decorative illustration, shadow system or motion vocabulary is introduced.

Shipping rates appears after the staff introduction and before queue filters. Its form uses the existing two-column field grid on desktop and the shared single-column treatment below 700px. The management disclosure bounds its desktop content to 780px. Package inputs use a native fieldset, a 12px corner radius, 20px padding and a plain confirmation checkbox. Customer arithmetic stays textual, with a heading, bold total, per-item list and explanatory paragraphs inside the established quotation panel.

The 390px captures show stacked fields, wrapping rule descriptions and package arithmetic, and customer next-step content below the quotation. No horizontal clipping is visible in these captures. The staff page is long with both disclosures expanded; the native disclosure structure allows the rate editor and quotation editor to collapse. Still images establish these visual states, not keyboard behavior, every error state, or exhaustive responsive coverage.

## Behavior documented from source

Rate editing exposes USD per kg, actual versus higher-of-actual-and-volumetric charging, a carrier divisor and a per-unit billing increment. The source includes loading, busy, error and saved-status handling. Package entry exposes explicit per-unit kg/cm labels and a live calculation status. It initializes from a previous saved line or imported measurements explicitly labelled as package measurements; product and unknown measurements do not become package defaults. Imported listing measurements remain unverified, and staff must check the confirmation box before issuing the quotation.

The displayed shipping breakdown records actual dimensions/weight, billable weight, quantity, rounding, divisor when relevant and the saved rate version. It explains that later rate changes do not change that quotation and that warehouse differences require review. These interface/source observations do not independently certify server-side authorization, persistence, all snapshot invariants or successful store extraction; functional verification belongs to the implementation's test and review record. No payment integration is evidenced by this documentation pass.

## Raster provenance

No authored shipping raster assets were introduced. Optional listing images come from remote store image URLs carried by product-import results. The inspected importer restricts these to HTTPS Amazon image hosts or `i.ebayimg.com`; these are conditional listing evidence, not authored brand imagery. The four JPG captures are local review evidence only, not assets shipped in the shipping interface. This pass neither generated nor downloaded product imagery.

## Pre-existing drift and write boundary

`DESIGN.md` and `.impeccable/design.json` were already absent before this scoped pass. Their absence is pre-existing documentation drift; the incumbent application and prior shopping documentation provide visual evidence. The surface direction's generic finish line names DESIGN.md, but the explicitly scoped authorization preserves existing design files and permits only this record. No new visual world or global token extraction was authorized, so neither missing artifact was created.

`PRODUCT.md` still describes real rate rules/provider integrations as open. The scoped extension implements configurable illustrative demo rules; it does not establish a real carrier agreement or production integration. The incumbent stylesheet also contains literal repeated values rather than a canonical token layer; the shipping divider uses the existing fallback-variable style with a local green-grey fallback. This record preserves that implementation rather than normalizing unrelated styles or promoting local values into global tokens.

The working tree already contains extensive application and documentation changes beyond this surface. This pass changed only `.impeccable/briefs/kg-documentation.md`; application files, product documents and existing design artifacts were preserved. The inspected shipping surface is visually compatible with the incumbent interface, within the states and widths recorded above.
