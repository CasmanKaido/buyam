# Reusable standard packages

This is the first package-library step toward automatic quotes. Staff can save an explicitly verified standard shipping package from an approved quote. A later matching request prefills those measurements in admin quote preparation and calculates shipping with the current rate, quantity, volumetric method and rounding. Staff still checks product prices, other fees, exchange rate and package suitability before issuing the quote. Customer-facing automatic final quotes are not enabled.

## Staff flow

1. Prepare a cart quote, verify the package measurements for one unit, and approve it.
2. Open the approved quote under **Awaiting acceptance** (or an accepted quote), then **Reuse verified packages**.
3. For each eligible line, describe how the package was measured and confirm it is the standard single-unit package, not a combined/custom shipment. Select **Save standard package**.
4. On a future request with the same canonical product link and exact option text, open **Prepare quotation**. The saved package/date appear above editable, prefilled measurements. Shipping uses today's admin rules; the prior quote price/rate is not copied.
5. Select **Stop reusing this package** when packaging changes. An expired or disabled record requires fresh verification/save before automatic prefill resumes.

No scraped measurement, customer claim, old quote or warehouse action is silently promoted into a reusable record. Blank item options and unsupported product URLs are ineligible. A product with no selectable options still needs explicit option text (for example, "Standard single unit") before staff can save it.

## Matching and lifecycle

The key hashes the fixed-host canonical Amazon ASIN/eBay item URL plus the exact option text. Only redundant whitespace is normalized. Tracking parameters are discarded; selected eBay var IDs are retained. Case, pack sizes, seller/condition and option wording remain distinct. Consequently "Black" and "Colour: Black" do not match automatically; this deliberately trades coverage for fewer incorrect package matches. There is no fuzzy similarity or title-based reuse.

Records expire90 days after verification. Weight is required; dimensions must be all present or all absent. Weight-only records remain useful with actual-weight rules, while volumetric rules still require all dimensions. Saved quantities describe one package per unit; a two-unit request scales through the existing shipping calculator. A previous issued quotation's own shipping snapshot takes precedence over the library when revising it. Operator edits are not replaced by a late library response.

The profile is a standard-package snapshot, not a guarantee that a merchant will use identical packaging. Staff confirmation remains required in this milestone. Price changes never refresh package measurements, and saving package measurements never approves a price.

## Persistence and privacy

Applied migration: `20261018074423_reusable_packages.sql`. `product_packages` stores measurements, identity,90-day validity, staff verifier, source quote/revision/line and a verification note. Each save/deactivation advances a version and atomically appends a private snapshot to `product_package_events`.

`POST /api/v1/admin/packages` accepts action, quoteId, quoteVersion, line, expectedVersion, note and explicit standard-package confirmation. It derives identity from the saved quote and measurements from its approved shipping snapshot. Caller-supplied weight/dimensions are ignored. Concurrent/stale profile or quote writes fail rather than overwriting a newer record. `GET` returns matches for the requested quote to verified staff only.

Both tables have RLS and no anonymous/customer grants. The write RPC is SECURITY INVOKER with an empty search path and service-role-only execution, and checks the actor's database staff role. Customer price/link/list responses do not expose library records, verifier notes or private audit snapshots. No service keys reach the browser. The library does not store delivery contacts, customer email or addresses; source quote identifiers remain private.

Profiles intentionally retain a source-quote foreign key. Disposable tests delete their own profiles (cascading their synthetic audit history) before removing source quotes. Application users disable profiles; normal staff controls do not delete audit history.

## Verification

- 115 unit tests passed, including canonical identity/option separation, expiry/deactivation and current-rate/quantity/volumetric calculations.
- The rollback SQL suite under `service_role` verified source values, staff enforcement, version conflicts, wrong-option rejection, deactivation, re-verification, atomic versioned history and public-role denial.
- The production API regression verifies unauthenticated and customer callers cannot read or write the library.
- A disposable browser fixture saved1.2kg/30×20×10cm, then prefilled a matching two-unit request:3 billable kg at the current $10/kg produced $30 shipping. Desktop1280×900 and mobile390×844 captures are under `.impeccable/review/packages-*.png`. Fresh Impeccable review returned `ship`, no material fixes; documenter preserved the incumbent design system.
- Real Supabase multi-account checks cover persistence, saved-source rather than caller weight, concurrent writes, expiry, disabling, re-verification and private audit. Full journey/cleanup results are recorded in BUILD_PLAN.md.

`npm run preview:recovery -- --packages` launches a separate disposable local fixture for browser review. Main preview data is untouched. No real package examples, physical warehouse measurements, emails or live payments were used.

## Remaining automation

Verified real product records must be populated before this benefits actual shopping. Still needed: structured option identities across imports/extension/manual entry; merchant/warehouse package evidence; automatic price freshness, FX and fee rules; a customer-facing estimate with clear review fallback; and rules for when BuyAm can issue an automatic final quote. This library does not enable those steps by itself.

Security advisors now list13 intentional server-only RLS/no-policy INFO notices, including the two library tables. The existing Auth leaked-password-protection warning remains a deployment setting ([remediation](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection)); no new security warning was introduced. Performance advisors are reviewed separately.

Final result: production build/typecheck,115 units, protected API regression, full isolated demo journey and real multi-account Supabase journey passed. Browser disable was also verified to remove prefill on a fresh matching request. Temporary fixtures were removed and independent counts found no remaining synthetic quotes, library records or library events. Performance review reported only unused-index INFO on the expected foreign-key/audit indexes and existing indexes at this small test volume ([explanation](https://supabase.com/docs/guides/database/database-linter?lint=0005_unused_index)); indexes were retained.
