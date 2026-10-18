---
version: 2
slug: test-order-operations
primary_target: app/admin/test-orders/page.tsx
related_targets: [app/admin/orders/queue.tsx, app/test-orders/[id]/page.tsx, app/orders/[id]/detail.tsx, app/orders/[id]/paystack-checkout.tsx, app/orders/[id]/cancellation.tsx]
---

# Saved test order operations

## Scope and authority

Mode: Operate. The user approved tackling operations while completing the product before enabling live payments. This is an ordinary extension of the incumbent order workspace into a persistent, isolated sandbox fulfilment journey. `PRODUCT.md` and `DESIGN.md` retain visual authority: neutral black surfaces, Inter, teal actions and compact operational hierarchy. No new visual world, tokens or raster assets are introduced.

The staff queue at `/admin/test-orders` reuses the existing order forms and timeline. An owned customer tracking route at `/test-orders/ID` reuses the existing order detail presentation. The original order offers **Open test order journey** after a successful server-verified Paystack sandbox receipt; repeat opens reuse that receipt's saved run. Functional and persistence details live in `docs/TEST_OPERATIONS.md`.

## Surface direction

Staff first identify the labelled test record, its current stage and the next available operation. Familiar purchase, warehouse and dispatch controls record references, full-order costs, normalized package weight and tracking. Milestones continue through arrival in Nigeria, out for delivery and delivered. Notes, delay/resolution, cost or availability review, cancellation decisions and simulated refunds remain part of the same record and attributed history.

Customer tracking preserves product and order context, delivery progress and customer-facing history. Internal references, operations costs and review details remain hidden from customer responses. Test labels must stay explicit beside this journey's context and actions. Reusing forms and timeline keeps the test lane familiar without making sandbox completion imply a real paid order.

The expression inherits the established workspace navigation, neutral panels and fine boundaries, visible status text, subdued metadata, teal next actions and existing rounded controls. This surface establishes no new typography, spacing, radius, color or motion primitive.

## Product boundaries

A run requires an owned source order, a current accepted quote and a matching verified successful Paystack test receipt, with no active delay or pending cancellation. The saved snapshot has immutable quote, amount, customer and source identities and a one-to-one receipt link. Subsequent operations use that snapshot. Staff writes authorize protected roles, compare the saved version and commit the updated run and attributed activity atomically; stale concurrent changes return a conflict.

Test runs and activity persist separately from real orders and financial summaries. Customers can read only their own runs and request cancellation; staff-only costs and review details are stripped from customer data. Local demo mode retains its existing simulation and does not expose this separate API.

The journey places no store orders, contacts no carriers, issues no provider refund and collects no money. It does not change real order payment state or the accepted customer amount. Recording a cost-review resolution does not implement repricing or customer approval of a new charge. Full refunds in this lane are explicitly simulated.

## Detector and existing drift

The scoped changed-markup detector returned `[]` findings. This is evidence for the inspected change, not a whole-product audit or accessibility certification.

Pre-existing root documentation drift remains: several `DESIGN.md` frontmatter radius and spacing entries contain color strings. It is outside this surface's scope and remains untouched. Root `DESIGN.md` and `.impeccable/design.json` are preserved.

## Verification — 17 October 2026

Parent validation reports 84 unit tests, typecheck, production build, live HTTP authorization/payment regressions, rollback SQL and offline demo acceptance passing. The real Supabase walkthrough used temporary independent customer, staff and owner sessions to verify receipt gating and repeat start, customer isolation, direct-table/RPC denial, sequential fulfilment, reviews and delays, concurrent purchase updates, hidden costs, cancellation/simulated refund and attributed audit history. Receipt records in this operations harness were synthetic fixtures; actual provider sandbox verification is recorded separately in `docs/PAYSTACK.md`.

The rollback SQL suite covers missing-receipt denial, idempotent start, immutable amount, stale conflict, atomic audit, unchanged real order, role revocation and browser/anonymous denial.

Protected staff records and customer tracking were opened with independent synthetic Supabase users. The browser inspection covered staff queue and purchase/warehouse records plus customer delivery/history. Evidence is limited to desktop width 1280px:

- `.impeccable/review/test-operations-staff-desktop.jpg`
- `.impeccable/review/test-operations-customer-desktop.jpg`

The secondary review runner's input channel closed after capture. Its exact marked fixture records and users and its temporary build were removed; follow-up cleanup verified zero remaining marked records/users and restored the original settings. The review harness now rejects noninteractive review before creating fixtures.

The independent finish reviewer returned **SHIP** for these two desktop1280 captures with no material findings. Mixed sample/demo/test wording remains a nonblocking observation. This verdict applies only to the captured desktop states; mobile layouts, every interaction state and global accessibility remain uncertified.

## Remaining scope

Live settlement and purchase gating, provider refunds/reconciliation, carrier integration, per-item or partial fulfilment, returns, changed-price customer approval, notifications, structured delivery contacts, queue pagination and launch readiness remain separate work. This surface records a saved sandbox journey, not readiness to fulfil live orders.
