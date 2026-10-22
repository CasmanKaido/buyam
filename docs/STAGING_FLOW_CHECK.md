# Staging flow check — 22 October 2026

Target: `https://buyam-staging.vercel.app`, existing BuyAm Supabase project. This was a functional check with disposable accounts and records; no business settings changed.

## Passed

`npm run test:staging -- sdrdbhqndbhzzjglyevt --delivery-review` exercised customer/staff authentication, owner-only rate editing, a two-store cart with an unknown price and selected variant, duplicate submission reuse, customer isolation, clarification/reply, measured approval, stale revisions, acceptance and reacceptance into the same order.

Two units at 1.1kg plus one at 2kg were rounded per unit to 5 billable kg under the saved actual-weight rule, USD0.50/kg and 0.5kg increment. Shipping was USD2.50; an injected USD999 shipping amount was rejected in favour of server calculation. The revised synthetic quotation used explicit test FX1385 and total NGN63,017.50. This does not configure business FX or service fees.

Browser checkout used the order's normal Paystack TEST button and built-in Success option. BuyAm displayed **Paystack test verified** and the saved receipt. Assertions confirmed one successful TEST receipt for the saved amount/revision, identical repeated verification, another customer's denied verification and the original real order remaining unpaid with purchasing blocked. This run did not repeat provider-dashboard event replay.

The receipt-backed test journey passed supplier/cost review holds, delay/resolution, one successful concurrent purchase, warehouse normalization to 2450 grams, synthetic carrier/tracking and every milestone through Delivered. Customer API projections excluded private operations; staff activity attribution passed. Customer browser confirmed Delivered, tracking and milestone history; staff browser confirmed the same run, USD42.50 purchase, 2.45kg warehouse receipt and USD7.25 recorded shipping. Milestone mutations used authenticated APIs; this is not manual submission coverage of every staff form or real purchasing/carrier integration.

An initial checkout also reached verified success, but the separate importer diagnostic signed out the shared temporary identity and invalidated the runner session. That attempt failed and cleaned up; it is not counted as a complete pass. The clean repeat completed the receipt and delivery assertions.

## Gaps found

- Real hosted import requests for Amazon ASIN `B09XS7JWHH` and eBay item `257203712796` returned HTTP200 with empty title and no price or weight. This is manual fallback, not successful automatic extraction. Staging paid extraction remains disabled; no extraction key, budget or worker was enabled. The test did not establish retailer availability or the precise upstream blocking cause.
- `public.estimate_pricing` has zero configured rows. Automatic business FX plus markup and service-fee estimates are not configured. The explicit fixture FX must not be presented as a working production feed.
- Customer overview still says payment options are not connected, although TEST checkout is available on the order. Owner overview labels the saved shipping rule “Illustrative demo rules” in live-data mode. Both are misleading copy to correct in a subsequent UI change.
- `/account` remains the customer workspace even for an owner; no obvious owner workspace switch appears there. Owner access itself was separately verified in the browser earlier in this session.

Email delivery, password recovery, physical mobile devices, live payment settlement, real merchant orders, carrier updates and provider refunds were not certified by this run. Automatic payment recovery remains paused. No real funds moved, merchant purchases, shipments, refunds or emails were sent.

The clean runner exited0 and reported scoped cleanup success. Independent database counts confirmed zero matching users, quotations, orders, receipts and test journeys for both attempts. Business shipping settings and the real owner were retained. Normal Paystack sandbox transaction history remains at the provider.

Local browser captures are ignored evidence under `.impeccable/review/staging-journey/`; they are not shipping assets.
