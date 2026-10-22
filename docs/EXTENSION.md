# BuyAm browser extension

## Implemented scope

Chrome Manifest V3 extension in `extension/src`, built into ignored `extension/unpacked`. Amazon.com and eBay.com desktop product pages get a compact BuyAm panel above the purchase box when its known container exists. A fixed panel is the fallback. Store purchase controls remain separate. This is an independent BuyAm implementation; it does not use SP3ND services or assets.

- Extracts main title, supported store image, a single listing price/currency, available selected options, featured seller/condition, explicit listing availability and explicitly labelled package measurements. Pounds/inches normalize to kg/cm. Unknowns stay unknown; product weight never fills a package-weight gap.
- Editable item name/options, quantity, Add to BuyAm cart, confirmation through the cart overlay, quantity updates/removal, subtotal and continue action.
- Extension-local cart shared across tabs and the toolbar popup. Worker serializes writes so simultaneous adds do not overwrite each other. Exact URL/options duplicates merge; different options stay separate. Maximum10 lines/100 units matches the website.
- Website address configurable in extension settings; clear-cart action requires confirmation. The default is the existing local BuyAm preview, `http://127.0.0.1:3100`.
- `Continue on BuyAm` opens `/extension` with a bounded versioned item payload in the URL fragment, not the query or HTTP request. The website validates every item again, stages it in this tab, removes the fragment and asks the customer to confirm before merging with their tab cart. No quote is created by opening the link.
- Delivery address, verified account, staff kg pricing, quote acceptance, sandbox Paystack and tracking use the existing website flow. No credentials, addresses or payment data live in the extension. Unknown package weight is confirmed by staff; no invented delivered total.

## Build and load locally

1. Run `npm run build:extension` from BuyAm.
2. In **Google Chrome**, open `chrome://extensions`.
3. Turn on **Developer mode**, click **Load unpacked**, and select the generated `extension/unpacked` directory in this project.
4. Pin **BuyAm — Shop US stores** from Chrome's extensions menu.
5. Keep BuyAm running at `http://127.0.0.1:3100`. If the address differs, open BuyAm extension **Details → Extension options** and save the correct origin.
6. Open an Amazon.com or eBay.com product. Reload existing store tabs after loading/updating the extension.
7. Confirm item, price and exact options, add to the BuyAm cart, then continue. Confirm the transferred items on BuyAm, enter delivery details and request a quote.

For a hosted private test build, run `BUYAM_EXTENSION_ORIGIN=https://your-actual-host npm run build:extension` using the actual BuyAm host. HTTPS origins and local HTTP loopback development origins are accepted. Never include API keys in this setting. After rebuilding, choose **Reload** on Chrome's extension card.

This is an unpacked development build, not a Chrome Web Store release. Chrome Android does not support this extension; the BuyAm website remains mobile friendly. Edge compatibility has not been tested.

## Private staging package

Run `npm run package:extension:staging` on macOS/Linux with `zip` and `unzip` available. It builds a separate `extension/staging/` folder and creates `extension/releases/buyam-staging-extension.zip` plus its `.sha256` checksum. The existing `extension/unpacked/` build is untouched. Both output folders are ignored by Git.

The package defaults to `https://buyam-staging.vercel.app` regardless of a local `BUYAM_EXTENSION_ORIGIN` override. Unzip it and use Chrome's **Load unpacked** with the extracted folder containing `manifest.json`. The generated `extension/staging/` folder can also be loaded directly. This is an unpacked private test package, not a signed or published Web Store release. No installation or browser setting changes are performed by the packaging command.

An existing extension installation's saved website address takes precedence over a rebuilt default. If it still opens localhost, open its **Extension options** and save `https://buyam-staging.vercel.app`; carts are preserved. Review the destination before continuing. Do not install multiple BuyAm builds on the same store page during a test: overlapping content scripts can show duplicate panels.

Packaging validates the fixed staging destination, storage-only permission and exact Amazon/eBay site matches. It archives an explicit16-file list and refuses unexpected files before creating a new ZIP. No environment files, API keys, local carts, node_modules or review captures are included. The ZIP is integrity-checked and a SHA256 checksum is written. These checks establish package contents, not installed-browser or Web Store certification.

On23October2026, package integrity, bundle syntax and all10 extension tests passed. A deliberate non-secret `.env` fixture blocked packaging and left the previous verified ZIP unchanged; the fixture was removed. A conflicting local build origin could not override staging, and a synthetic handoff resolved to the hosted `/extension` path with items only in the fragment. The installed Chrome build/settings/cart were not changed. Full browser restart, simultaneous installed-tab writes, broader retailer coverage and hosted extension-to-payment acceptance remain outstanding.

## Preview without installation

`npm run preview:extension` serves `http://127.0.0.1:3180` with an explicitly labelled illustrative store fixture. It runs the same UI and extraction modules as the extension, with an isolated local preview-cart adapter. Its Continue action navigates to BuyAm in the same tab; installed Chrome uses `chrome.tabs.create` to open a new tab. The preview does not claim actual browser extension permissions or actual store compatibility.

## Access and data boundaries

The manifest requests **storage** only, with declarative content scripts scoped to Amazon.com and eBay.com. No all-sites matching, cookie permissions, browser history, remote executable code, third-party analytics, external messaging bridge or exposed auth tokens. Text from the store is inserted with DOM text/attribute setters, not raw HTML. Images are restricted to known Amazon/eBay image hosts. The extension never presses the store's checkout controls.

Listing fields remain untrusted previews. Server quotation rules determine the payable amount; adding an item cannot trigger a purchase. The generated package contains no `.env` files or provider keys. Browser-local cart data is not account-synced. The cart is retained after handoff so failed login/navigation does not erase it; clear it explicitly once no longer needed. Opening the same handoff again and confirming it adds its quantities again; there is no automatic quote/order or charge.

## Evidence —17October2026

- 82 unit tests pass, including URL/domain/image boundaries, cart limits, variant deduplication, fragment handoff, application validation/merge, and serialized worker operations with5 simultaneous adds and mocked Chrome storage/tabs.
- 8 real-browser DOM fixture checks pass: Amazon title/price/options, normalized package measurements, ambiguous-price rejection, unknown-weight preservation, eBay price/options, main price precedence and no mixing product weight with package dimensions.
- Browser walkthrough passed: add2 units, reopen after refresh, transfer to BuyAm, refresh transfer confirmation, confirm items, open delivery with correctUSD258 subtotal. Changing a selected colour required renewed confirmation; separate colour lines stayed separate and removing one preserved the other.
- Typecheck and Next production build pass. Generated content script syntax checked.
- Desktop1280 panel/cart screenshots are in `.impeccable/review/extension-panel-desktop.jpg` and `extension-cart-desktop.jpg`. No new mobile or installed-Chrome certification.

## Remaining before distribution

- Expand installed Chrome coverage beyond the Amazon example below: eBay, additional variants, images, seller/condition, availability, rerenders and navigation. Retailer layouts change; selector coverage is not guaranteed. Use Read page again/manual fields and staff review for gaps.
- Finish full browser restart persistence and simultaneous cross-tab updates. Settings, extension reload persistence and website transfer confirmation have passed in an isolated Chrome test window as recorded below; concurrent worker behavior remains covered by mocks.
- Add release icons/screenshots, versioning, privacy disclosure, hosted BuyAm origin and Chrome Web Store listing/review. No listing has been published.
- No shipping estimate appears until authoritative admin rates and reliable package inputs are available. Real merchant payments, reconciliation and refunds remain separate unfinished launch work.

## Listing review hardening —19October2026

Add now compares the latest listing against the displayed product, selected options, price and currency. A price change (including a price becoming unavailable) refreshes the panel and requires another Add action; price-only refresh preserves edited name/options and quantity. Feedback names the new price and focuses the renewed Add control. A failed reread leaves the existing form/cart intact.

Structured extraction examines bounded product candidates rather than trusting the first recommendation. Explicit listing/ASIN conflicts cannot be overridden by a matching name; duplicate matching products and ambiguous/aggregate offers remain unknown. A selected eBay option cannot borrow its parent/default price, and malformed/duplicate `var` parameters are rejected consistently with website intake. Visible main prices still take precedence, but malformed thousands grouping is withheld.

Verification:140 units passed; all8 extension selection/cart/worker/handoff tests passed after the final changes. Extension bundle build/syntax, typecheck and Next production build passed.12 real-browser DOM fixtures passed. Browser walkthrough confirmed129→159 blocks Add with an empty cart, preserves edited inputs/quantity2, and a renewed Add saves a318USD subtotal; a later unavailable price leaves that cart unchanged. Desktop1280 and phone390 fixture review returned ship with no material fixes. Phone evidence certifies responsive component rendering only, not Chrome Android support.

`BUYAM_EXTENSION_PREVIEW_PORT=0 npm run preview:extension` allocates a fresh local port and isolated preview-cart origin. The existing3180 preview/cart was left untouched. No provider, database, purchase or payment call was involved.

Native Chrome inspection found no installed BuyAm extension and Developer mode off. Those settings were left unchanged. The generated development package is ready in `extension/unpacked`; installation/site-access approval and actual Amazon/eBay, toolbar/settings, restart/cross-tab checks remain pending. GitHub hosted CI remains blocked by the owner-confirmed billing/spending error recorded in `CI_STATUS.md`.

## Installed Chrome acceptance —19October2026

After explicit user approval, Developer mode was enabled and BuyAm0.1.0 loaded from `extension/unpacked` (ID `hogccfkmjpdckbihbgkjicdhjlfcpbhg`). The enabled extension remains installed for testing. Reloading the extension card displayed Chrome's Reloaded confirmation.

On Amazon listing `https://www.amazon.com/dp/B09XS7JWHH?th=1`, the injected panel identified Sony WH-1000XM5 headphones. Inspection of the actual modern option widget confirmed its `aria-label="Selected Color is Black. Tap to collapse."`; extraction now supports that explicit selected-option label alongside the older markup. After reload, the panel populated `Color: Black`. Amazon displayed a converted NGN price, which correctly remained Price to confirm rather than being treated as USD.

Adding one item opened BuyAm's own cart with the correct title, colour and unknown price. The Chrome toolbar popup showed Cart(1), and Review cart displayed the same stored item. Continue on BuyAm opened the configured local `/extension` URL with the item fragment. Website confirmation/merge was not verified, and no quotation, retailer checkout or payment was submitted. The one test item remains in extension storage.

Further native Chrome inspection was stopped by automatic approval review because the shared browser window contains unrelated private tabs. Use an isolated test window for the remaining checks; do not count these partial checks as full installed-browser acceptance. Local verification passed140 unit tests, typecheck, extension bundle build/syntax and14 browser DOM fixtures, including the modern selected label and placeholder rejection. No visual styling changed.

## Isolated Chrome follow-up —20October2026

Testing resumed in a dedicated Chrome window containing only extension controls, the public eBay listing and BuyAm. On `https://www.ebay.com/itm/177667051384`, the panel read the correct main title and USD139.99 price rather than the lower coupon price or nearby recommendations. Seller/condition were not auto-filled for this listing; the tester manually entered `Black · Used · TechWorld-43228` from the visible listing before adding one item. These details reached the cart unchanged alongside the earlier Amazon item.

Continue opened BuyAm's `/extension` confirmation with both quantities1. The fragment disappeared from the address bar, refresh retained the staged items, and explicit confirmation opened the website cart containing both items. The eBay USD139.99 preview remained intact, while the Amazon price and combined subtotal stayed pending. Product images rendered. No delivery request, quotation, provider read, retailer checkout or payment was submitted. The two test items remain in extension storage and the new website tab's cart.

Actual Chrome testing caught a settings bug: Chrome supplies `sender.tab` for its options page, so the old blanket tab rejection blocked legitimate address saves. The worker now requires the exact extension options-page sender URL, retaining the extension-ID check. Tests accept that sender with a tab and reject store-page, popup, missing-URL and unsafe-origin attempts without changing the cart. After rebuilding/reloading the installed extension, Cart(2) persisted and saving the unchanged local address displayed Website address saved. Full Chrome quit/relaunch and simultaneous real-tab writes remain unverified; no other Chrome windows were closed.

Verification:140 unit tests, all8 extension tests, typecheck, rebuilt extension and worker syntax passed. Local screenshot: `.impeccable/review/chrome-acceptance/transferred-cart.png` (ignored review evidence). No UI styling changed. GitHub hosted CI remains blocked by account billing/spending limits.

## Automatic featured-offer details —20October2026

The existing editable Item options field now includes bounded condition, seller and listed-availability snapshots when available. These use the same cart/fragment/quote validation path as selected options; no new database fields or permissions. Changes to these extracted details trigger the existing renewed-review guard before Add. This can produce a separate cart line when an offer's recorded details differ; existing saved lines are not rewritten. Availability describes the listing at extraction time, not guaranteed stock or delivery eligibility. Missing details stay blank and can be entered manually.

DOM extraction stays within Amazon's featured buy box or eBay's main listing seller/condition containers. It does not infer a seller from brand links, reviewers or recommended products. Ambiguous/oversized seller fields remain unknown. Schema condition and availability fallbacks use only the single identity-matched offer, retaining selected-eBay-variant safeguards; aggregate/conflicting offers cannot supply context. Visible unavailable status overrides a structured in-stock fallback. Only recognized explicit stock wording/schema states are normalized; sales counts, purchase buttons and speculative availability do not imply stock. Price and package-weight rules are unchanged.

Installed Chrome checks on the same public examples passed: eBay177667051384 auto-filled Used, TechWorld-43228 and In stock; Add preserved them with its USD139.99 main price. The additional test cart line was removed, preserving the earlier two lines. AmazonB09XS7JWHH auto-filled Black, Used: Very Good, ADV Sellers and In stock; its converted NGN price stayed pending. No store checkout, quote, payment or provider extraction request was submitted. Final Chrome reload was blocked by automatic approval review flagging private-window exposure after those checks; the latest generated bundle includes an additional conservative stock-wording restriction verified locally. No full restart or wider retailer coverage is claimed.

Verification:142 unit tests,10 extension tests, typecheck, extension bundle/syntax and21 browser DOM fixture checks passed. Native screenshot evidence: `.impeccable/review/offer-details/chrome-ebay-cart.png` (ignored). No styling or visual-system changes.
