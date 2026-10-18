# Dark BuyAm design documentation

Scope: extract the shipped dark visual world into durable DESIGN.md tokens and a schema-version-2 component sidecar. The user explicitly selected “Dark like SP3ND — rich product imagery, compact layout and a bright action button.” PRODUCT.md and `.impeccable/surfaces/app-shopping-intake-tsx.md` record the approved replacement direction. This is the first design-system extraction, not an unapproved replacement of an existing DESIGN.md.

## Authority and historical records

The earlier `shopping-documentation.md` and `simple-ui-documentation.md` describe the former light/Arial implementation and remain historical evidence. Their light-world compatibility conclusions and statements that DESIGN.md was absent are not current visual authority. The latest dark surface contract, PRODUCT.md visual direction and extracted DESIGN.md govern subsequent work. Existing workflow/product truth continues to apply.

## Extraction and schema

Sources: `app/dark-theme.css`, its load order in `app/layout.tsx`, the inherited sizing/layout rules in `app/styles.css`, the header/icon components and shopping intake. The root frontmatter contains only observed color, typography, spacing, radius and component properties. The sidecar extends these with a breakpoint, motion, color preview ramps, self-contained component snippets and verbatim narrative. Preview ramps are synthesized OKLCH metadata, not additional shipping palette tokens. No shadow tokens are invented: tonal layering is the observed depth model.

The descriptive north star and color names translate the approved contract; they do not introduce a new visual direction. Instrument Sans is self-hosted with the OFL license. A narrow detector ignore records the agent rationale for retaining that observed font: the user selected the dark world rather than a compulsory exact reference font.

## Evidence and outcome

The parent implementation/review pass inspected eight valid captures: `.impeccable/review/dark-{shop,cart,admin,quote}-{desktop,mobile}.jpg`. The fresh finish review returned **ship**, with no material fixes. These stills cover the entry, real imported-item preview cart, staff queue and sample quotation at desktop/mobile sizes; they are not evidence of real payment or production fulfillment. Documentation was checked against the current CSS sources and JSON structure. This documentation pass does not claim an additional browser inspection or end-to-end behavior test.

## Assets and product boundaries

The shipping decorative raster is `public/images/shop-products.webp`, generated with the built-in image tool as original generic merchandise photography. Its adjacent `.webp.json` retains the prompt/timestamp; `.impeccable/assets/shop-products-prompt.txt` retains the exact prompt. The implementation's raster scan reported one shipping raster and zero missing provenance sidecars. Review JPGs are evidence, not shipping assets.

Generated backdrop objects are illustrative atmosphere and must not become catalogue offers, stock claims or priced items. Store-supplied product thumbnails keep their origin, pass `lib/product-image.ts` allowlisting and persist into the cart. Optional thumbnail failure/fallback remains part of the flow. No crypto or fiat payment integration is implied. Local demo labels, manual fallback, sample identification, staff package verification, server-owned quotation/rate snapshots and history remain required.

## Write boundary

Only `DESIGN.md`, `.impeccable/design.json` and this documentation record were written. Application files, PRODUCT.md and the build plan were outside this pass. Outcome: the approved dark world is now recorded as reusable tokens, visual rules and seven representative rendered component snippets.

## Completion verification — 17 October 2026

The documenter wrote the three expected files before its run ended on a usage limit. The parent verified DESIGN.md against current CSS palette tokens, parsed the schema-version-2 sidecar successfully, and confirmed the self-hosted font/license plus raster/provenance files are present. No visual rules were invented or changed during this verification. The separate fresh finish review had already returned ship for the eight supplied dark captures. This is a documentation verification, not a new account-screen visual review; browser policy blocked acquiring the current account page.
