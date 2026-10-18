# Delivery contacts

New quotation requests require five fields: recipient name, Nigerian mobile number, Nigerian state/FCT, city/town and street address. The checkout keeps the existing dark visual system, uses autocomplete labels and stacks its columns on phones. Missing/invalid details cannot create a request, including direct API submissions.

## Validation and snapshots

`lib/delivery.ts` normalizes whitespace and a case-insensitive canonical state name, validates lengths/control characters and strips unknown fields. Local11-digit mobile numbers and234/+234 forms normalize to `+234` plus10 national digits; accepted mobile formats start with7/8/9 after the country prefix. This checks format only, not actual allocation, reachability, delivery coverage or geographic correctness. There is no OTP or address lookup service.

The server derives the compatibility address text from the validated address/city/state, ignoring a separately supplied `address`. Names and phone numbers stay in a separate `delivery` snapshot. The quote retains that snapshot; acceptance/reacceptance copies it to the order, and isolated test fulfilment copies the same snapshot. Actual staff costs never become customer delivery details. These inputs do not alter pricing, shipping rules or payment state.

The shared `DeliveryDetails` renderer shows recipient, callable normalized phone and address to authorized staff and the owning customer. Quotation requests and order operations show the saved details; customer orders show their submitted contact. Legacy records without structured contacts keep their original free-text address. No contact is guessed or backfilled. A later address book/editing flow is not included.

## Privacy

Checkout contact values live only in React memory until submission. The browser cart/extension handoff contains product data only; names, phones and addresses are not added to session/local storage or URLs. Refresh clears the unsubmitted contact form while preserving product cart items.

Migration `20261017185125_delivery_contacts.sql` adds a nullable private JSONB column on quotes with shape/country/state/normalized-phone checks. Existing rows remain valid. Browser/anonymous column grants are revoked; existing quote RLS remains unchanged. New requests require contacts in the authenticated server route even though historical rows can remain NULL.

Owning account quotation reads include structured delivery, and staff reads include delivery plus legacy address. Capability-only shared quotation responses exclude contact details and address. A verified owning cookie session may view its own contact when following a shared link; possession of a link alone is insufficient. Other accounts remain excluded by quote/order ownership checks.

## Verification —17October2026

- 87 unit tests, typecheck, production build, production API/auth/ownership/payment regressions and offline demo acceptance passed.
- New production HTTP assertions reject omitted/malformed delivery, ignore forged address text, normalize stored contacts, copy them into orders and strip contacts from capability-only responses.
- Unit tests cover state/FCT selection and the37-option list, Unicode names, mobile normalization, foreign/invalid numbers, missing/oversized/control-character fields, stripping unknown fields, immutable snapshot copying and legacy fallback.
- Rollback SQL `supabase/tests/delivery.sql` passed: legacy NULL preservation, valid JSON storage, malformed/missing/extra field rejection, unchanged saved contact on failed writes and direct authenticated/anonymous column-read denial.
- Local browser: sample cart→delivery, invalid-phone rejection, correcting the field clears the error; no request submitted. Desktop/default user width930 and phone390 captures are `.impeccable/review/delivery-form-desktop.jpg` and `delivery-form-mobile.jpg`. Temporary viewport override reset.
- Changed-UI mechanical detector returned `[]` findings, with no new suppressions. This is not whole-app accessibility certification.

Real Supabase multi-account verification passed: new contact persistence, private-column denial, capability-only redaction, revised acceptance/order copying and saved test-run copying. The full purchase-to-delivery/cancellation/refund/auth regression also passed; synthetic records/accounts were removed and original settings restored. Independent design review returned SHIP for the two named form captures, with no material findings. Live payments, real shipments and external email remain disabled/deferred as before.

## Remaining product work

Address changes after submission, saved address books, phone verification, geocoding/serviceability, courier labels and carrier integrations are not implemented. Confirm legacy recipient contacts before real dispatch. Further launch work includes creation idempotency, shared abuse controls, secure-link recovery, notification retries, pagination and live settlement/refunds.
