# Product imports

BuyAm runs its own quotation, shipping and payment workflow. Customers import Amazon.com/eBay.com listings, check the item and options, and submit up to10 lines/100 units for staff review. Quotes, item snapshots, accepted revisions and order records persist in Supabase; local demo uses an isolated file. See REQUEST_LIMITS.md for persistent import/provider budgets.

## What the importer reads

`POST /api/v1/products/import` reads public HTML structured Product data and page metadata, with optional Firecrawl JSON extraction. Direct requests use fixed HTTPS store hosts, bounded product IDs, no redirects, an8-second deadline and2MB streaming limit. Tracking query parameters and fragments are discarded. A single numeric eBay `var` identifier is preserved because it selects the item option; invalid or repeated identifiers are rejected.

Structured products are matched to the requested URL/ASIN rather than taking the first recommendation. An identified different item cannot replace the requested product. Explicit product size/colour/material/pattern prefill the existing editable item-options field. This is a preview for customer confirmation, not permission to purchase a default or substitute option.

For an eBay option URL, price, availability, options and measurements are withheld unless structured product/offer identity matches that option. Multiple unmatched offers, aggregate price ranges and offers pointing to another listing do not become a selected price. A valid price must have its own explicit ISO currency; unknown or ambiguous values remain unknown. Title/image can still provide a generic listing preview. Images use the HTTPS store-image allowlist.

## Weight and dimensions

Explicit structured units convert to kg/cm. Package measurements stay distinct from product measurements. Product size can describe an item option and does not establish shipping dimensions. Package weight/length/width/height must be labelled as packaging; product measurements cannot authorize package charges.

Incomplete package data or missing price can trigger the optional provider. Separate reads never fill each other's measurement gaps: choose one measurement snapshot, preferring package evidence over product evidence and the more complete snapshot when their bases match. The result may deliberately contain unknown weight or dimensions. Staff still confirms every package and applies the admin's actual/higher-of-actual-and-volumetric kg rules.

## Optional extraction service

Configure server-only `FIRECRAWL_API_KEY` locally. Each enrichment uses one bounded25-second request,1MB response and the shared provider attempt budget. No credentials, delivery contacts or customer emails are sent. Provider output remains untrusted. Reported page errors, other listing URLs and unconfirmed eBay-option identity are rejected even when the provider's HTTP API reports success. Failed or exhausted lookups retain validated direct data or manual entry. There are no automatic paid retries.

References: [Firecrawl scrape/JSON and page-status contract](https://docs.firecrawl.dev/features/scrape), [Schema.org ProductGroup](https://schema.org/ProductGroup), [Schema.org Offer](https://schema.org/Offer).

## Evidence and remaining work

The automated fixtures cover recommendations before the requested item, nested ProductGroup variants, selected eBay URLs, wrong/default options, multi-offer ambiguity, aggregate prices, conflicting ASIN, explicit-unit conversions, partial package enrichment, separate measurement snapshots, provider page errors/redirected identity, blocked/oversized pages and paid-budget denial. The existing form now retains the returned options instead of replacing them with an empty string.

A real Amazon Sony WH-1000XM5 import through configured Firecrawl was verified on17October2026 (USD198, store image, product-basis measurements). That earlier test does not prove current prices, selected-option accuracy, eBay coverage or shipping-package validity. This milestone uses isolated regression fixtures; a fresh representative live Amazon/eBay listing matrix, installed-extension comparison and customer confirmation checks remain required. Short/share URLs and unsupported stores remain outside the importer. Durable background retrieval jobs/retries and broader store adapters are still pending.

Imported prices/measurements are unverified previews. Staff-issued delivered quotations and their accepted revisions control payment. Live payments remain disabled.

Verification on18October2026:109 unit tests (15 importer cases), production build/typecheck, production API authorization regression and full isolated demo shopping/quotation/fulfilment journey passed. No new paid provider calls or Supabase schema changes were made.

## Live sample check —18October2026

Ran two bounded three-call provider batches with shared Supabase quotas. The first exposed numeric measurement output without enough corroborating listing text. The importer now asks for the scraped markdown and exact per-field evidence, requires that the excerpt actually occurs in that page, checks the product/package label, and converts its explicit units independently. Unsupported/invented/unitless or conflicting values stay unknown. This is source corroboration of an unverified listing, not warehouse measurement.

The follow-up sample returned:

| Listing | Retained details | Remaining review |
|---|---|---|
| [Amazon headphones](https://www.amazon.com/dp/B09XS7JWHH) | Item name, image, USD price, Black option | No measurement passed the source-evidence check |
| [eBay headphones](https://www.ebay.com/itm/257203712796) | Item name, image, Black option | Price unknown; measurements unknown |
| [eBay selected-size shirt](https://www.ebay.com/itm/187451807882?var=695331286840) | Correct listing/option URL, image, USD price, selected M/Royal | Measurements unknown |

The earlier [shirt option](https://www.ebay.com/itm/404456792974?var=674413090199) returned a parent URL without the requested option; BuyAm rejected that result and retained manual entry. This negative check is not evidence that the listing is unavailable.

Direct Amazon HTML was HTTP200 but did not produce usable product data; direct eBay reads returned403. Provider reads supplied the retained details. Results are small-sample observations, not universal coverage or a guarantee of current purchase prices. No page in this follow-up supplied corroborated package measurements. Staff-confirmed package weight/dimensions and issued quotes remain required.

Run `npm run test:imports:live -- PROJECT_REF` for direct reads or append `--provider` for at most three paid extraction attempts within the shared budget. It creates no users/quotes/orders, sends no email and takes no payments. Only temporary randomly scoped quota rows are removed; global import/provider counters remain for truthful spend accounting. Reports in ignored `.buyam/product-import-live.json` contain only selected public product fields and HTTP diagnostics, never credentials or raw provider responses. The initial report is retained locally as `.buyam/product-import-live-before-evidence.json`.

A representative package-bearing listing, additional categories, installed-extension comparisons and broader variant coverage remain to be tested. Durable background retrieval is still pending.

## Staging diagnosis —23October2026 (Lagos)

The hosted flow check returned manual fallback for the Amazon and eBay headphone samples. Read-only Vercel inspection confirmed no `FIRECRAWL_API_KEY` in buyam-staging and an existing extraction budget setting; the staging deployment was deliberately provisioned with budget0. Do not change unrelated payment/email/worker settings to resolve imports.

A fresh local `test:imports:live -- sdrdbhqndbhzzjglyevt --provider` completed three bounded, quota-accounted provider attempts with the existing local key. It returned:

- Amazon `B09XS7JWHH`: Sony WH-1000XM5, image, Black option and USD199.99 preview.
- eBay `257203712796`: Sony WH-1000XM5, image, Black option and USD132.60 preview.
- eBay `187451807882?var=695331286840`: shirt title/image, selected M/Royal and exact option URL; price remained unknown.

No sample supplied corroborated weight/dimensions. Staff-confirmed package measurements remain mandatory; neither these prices nor inferred item weights may become purchase promises. Direct Amazon returned200 without usable parsed data and eBay returned403; all retained details came from the provider. The small live sample is not universal coverage. Eighteen importer/quota regressions passed. Temporary quota subjects were cleaned up; global attempt counters remain, with no users, quotes, orders, emails or payments created.

Prepared next step was to add the local extraction key as a server-only secret to this Vercel project's Production environment, change its global cap from0 to10 provider attempts/day and redeploy; then repeat a hosted lookup. Each attempt may consume multiple provider credits. The user subsequently approved this specific setup; see the activation result below. Reverting the cap to0 stops further provider attempts without disabling direct/manual entry.

## Approved hosted activation —23October2026

With explicit user approval, `FIRECRAWL_API_KEY` was saved as a Secret for buyam-staging's Production environment only, and `FIRECRAWL_DAILY_LIMIT` was changed to10. No public-prefixed secret, unrelated project access, worker, schedule, email or live payment activation was added.

Deployment `5iVhfrFJhbcyhct2FJwLLQkzetCL`, source2451dda, reached Ready and became current for `https://buyam-staging.vercel.app`. Its unique hostname is `buyam-staging-7a52kwqks-cassidyladdens-projects.vercel.app`.

A disposable verified customer's normal shop form performed two hosted reads. Amazon returned the Sony name/image, Black option and USD199.99 preview. eBay returned the Sony name/image, Black/Used options and availability, with price unknown in this particular read. Both could be added to the cart and survived page refresh; the unknown eBay price remained **Price pending**, making the combined subtotal **To be confirmed**. No corroborated measurements were returned. This verifies hosted activation and partial extraction, not universal retailer/price/weight coverage. No additional retries were made to obtain a preferred result.

The temporary cart was emptied through the UI. The test account and account-scoped quota rows were removed; global paid-attempt counters remain for cost accounting. No quotation, order, payment or email was created. Local ignored evidence is under `.impeccable/review/import-activation/`. Business FX/markup setup and the other gaps in STAGING_FLOW_CHECK.md remain outstanding.
