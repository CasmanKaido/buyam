# Cart estimates

Implemented 18 October 2026. These are non-binding delivered estimates; staff quotations and Paystack payment amounts still use approved quotation totals.

## Owner setup

Open Admin → Rates & timing → Manage estimate pricing. Enter NGN per USD, its expiry, US delivery/customs/Nigerian delivery allowances per cart in USD, service fee method/value, and a 1–15 minute estimate lifetime. Percentage service fees apply only to the product subtotal. Explicitly enable and save the rules. Zero means an intentional zero allowance; blank values are not silently replaced. Shipping still uses the separately configured per-kg rules. Staff can read pricing; only an owner can save. Version conflicts require reloading rather than overwriting another owner's update.

Actual pricing rules remain unconfigured. The browser and database checks used disposable synthetic amounts, then removed them. Enter real business allowances before enabling this feature. Allowances are not guaranteed customs or carrier assessments.

## Customer flow

After importing and adding products, a signed-in customer can choose Check delivered estimate in the cart Summary. BuyAm requires all of the following:

- A recent server-read positive USD listing price for every item. The signed receipt lasts at most 15 minutes and is bound to the customer, canonical URL, option text, price and currency. Manual/sample prices cannot produce receipts.
- An exact, active, fresh saved standard package for every product and option. Package weight/dimensions come from the private staff-verified library; missing required dimensions stay unknown.
- Current enabled owner pricing, an unexpired exchange rate, and valid current shipping rules.

The total includes product, US delivery, international shipping, customs, Nigerian delivery and service fee, calculated in integer NGN kobo. Shipping uses current actual/volumetric and rounding rules. The displayed expiry is the earliest of the configured lifetime, listing-price receipt, package validity and exchange-rate expiry. Editing the cart immediately hides the previous estimate; expired results cannot remain actionable. Requesting a staff quotation remains available when any prerequisite fails.

## Boundaries and verification

The estimate endpoint makes no paid extraction calls. It shares the persistent import request quota and returns only aggregate pricing, versions and billable weight, without package source notes or staff identities. Firecrawl imports request a fresh read (`maxAge: 0`); blocked or incomplete pages still use the existing safe fallback. Price receipts are removed before quotation storage and request hashing.

Migration `20261018080549_estimate_pricing.sql` is applied. Pricing and its audit history are private RLS tables with server-only access; owner saves are atomic and versioned.

Verification: 118 unit tests; production build/typecheck; protected API checks; rollback SQL checks; full isolated demo journey; live Supabase owner/staff/customer isolation, concurrent versions, NGN arithmetic, tampered prices/options, cross-customer receipts, expiry, missing-package and pause checks. The synthetic browser example produced ₦96,000 for two $10 products with $30 shipping, $2/$3/$4 allowances, 5% service and NGN1,600/USD. Independent database counts confirmed no saved pricing/history or synthetic packages remained after testing.

This does not make final quotes fully automatic. Broader real listing/variant coverage, verified package coverage and background retrieval remain outstanding. Email, live payments and crypto remain separate milestones.

Database advisors found no new actionable warning: private-table RLS-without-policy INFO is intentional, and existing unused-index INFO remains. The pre-existing Auth leaked-password protection warning remains outside this milestone; [Supabase remediation](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection). Scoped Impeccable desktop/mobile review returned ship with no material fixes.
