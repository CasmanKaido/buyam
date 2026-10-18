---
version: 2
slug: delivery-contacts
primary_target: app/components/delivery-fields.tsx
related_targets: [app/shopping-intake.tsx, app/components/delivery-details.tsx, app/delivery.css, app/admin/queue.tsx, app/admin/orders/queue.tsx, app/orders/[id]/detail.tsx, app/quote/[id]/page.tsx]
---

# Delivery contacts

## Scope and authority

Mode: Operate. The user approved continuing product completion with recipient, phone, state/city and address capture. This is an ordinary extension of the incumbent checkout and saved quotation/order views. `PRODUCT.md` and `DESIGN.md` retain visual authority: neutral black surfaces, Inter, teal actions and compact operational hierarchy. No new visual world, raster asset or system primitive is introduced. Root `DESIGN.md` and `.impeccable/design.json` remain untouched.

Functional details and remaining launch work are recorded in `docs/DELIVERY_CONTACTS.md`. This brief records the surface expression and scoped review evidence.

## Surface direction

The existing delivery step groups five required, visibly labelled controls under **Recipient and delivery address**: recipient name, Nigerian mobile number, State / FCT, city or town and street address. Recipient/phone and state/city share paired columns when space permits; the delivery grid becomes one column at 600px. Street address spans the available width. Shared inset fields, fine boundaries, focus treatment and teal continuation action preserve the checkout's established hierarchy.

Shipping autocomplete identifies each field. Telephone input uses the telephone keyboard hint, and its helper text explains the delivery purpose. Street-address guidance requests house number, street and area, with a nearby landmark optional. The form asks customers to check their details before requesting a quote. Submission disables the grouped controls while pending. Existing validation feedback stays within the checkout; correcting the phone clears its error.

Authorized saved-detail views reuse the shared `DeliveryDetails` presentation: recipient, callable normalized phone, then street, city/state and Nigeria. Long saved text can wrap. Older records without structured delivery retain their original free-text address; no contact is guessed or backfilled.

## Product and privacy boundaries

The server validates and normalizes the five fields, canonicalizes the Nigerian state/FCT and mobile format, strips unknown fields and derives the compatibility address from validated values. Direct submissions must meet the same requirements. This checks format only: it does not establish phone reachability, address accuracy, allocation or delivery serviceability. There is no OTP, address lookup, geocoding or carrier coverage check.

The saved delivery snapshot follows quotation acceptance/reacceptance into the order and the isolated test fulfilment journey. It does not change pricing, shipping rules or payment state. Owning customers and authorized staff can view the relevant saved details. Capability-only quotation responses exclude both structured contacts and legacy address text; a shared link alone does not grant contact access.

Unsubmitted contact values stay in React memory and are excluded from product drafts, cart/extension storage and URLs. Refresh clears the unsubmitted contact while preserving product cart items. Saved address books and delivery editing after submission are outside this implementation. Legacy contacts still require confirmation before real dispatch.

## Detector and existing drift

The scoped changed-UI mechanical detector returned `[]` findings with no new suppressions. This is evidence for the inspected change, not a whole-product accessibility assessment.

Pre-existing root token drift remains: several `DESIGN.md` frontmatter radius and spacing entries contain color strings. This surface does not repair or redefine those tokens; the incumbent implementation and current visual authority are preserved.

## Verification — 17 October 2026

Both captured images were inspected:

- `.impeccable/review/delivery-form-desktop.jpg` — actual default browser viewport, 930 × 1133.
- `.impeccable/review/delivery-form-mobile.jpg` — phone viewport, 390 × 1695.

The independent finish reviewer returned **SHIP** with no material findings for those captured states. The summary appearing below the mobile action is a nonblocking observation. The visible Next development badge is development browser chrome. These captures establish scoped desktop/phone layout evidence; no new physical-device check or global accessibility certification is claimed.

Local browser interaction covered sample cart → delivery, invalid-phone rejection and clearing the error after correction without submitting a request. Temporary viewport overrides were reset.

Parent validation reports 87 unit tests, typecheck, production build, production HTTP authorization/ownership/payment regressions, offline demo acceptance and rollback SQL passing. Coverage includes required-field rejection, forged-address exclusion, contact normalization and persistence, copied order snapshots, state/FCT validation and the 37-option list, invalid/foreign mobile formats, unknown-field stripping, immutable copying, legacy fallback and capability-only response redaction. Database rollback checks cover legacy NULL preservation, malformed/extra-field rejection, unchanged saved contacts after failed writes and direct authenticated/anonymous column-read denial.

The real Supabase multi-account walkthrough passed all workflow checks. Cleanup is complete and independently checked: zero quotes, orders, test runs, sandbox payments and workflow-test users; original settings restored to version0. Live payments, real shipments and external email remain outside this delivery-contact verification.
