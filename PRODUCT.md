# BuyAm

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Customers in Nigeria request assisted US shopping. Staff review prices, purchase items and manage delivery. Owners oversee outstanding work, costs and staff activity.

## Product Purpose

Paste a supported product link, review a transparent naira quotation, approve it and follow the order home. The source specification is `docs/PRD.md`.

## Capabilities and Constraints

Next.js and TypeScript application. Amazon.com and eBay.com link intake, quotation review, customer accounts and staff operations. Supabase and real payments are paused at the user's request; ongoing development uses explicitly labelled local sample data. No real funds, purchases, shipping or email occur in demo mode. Demo routes are unavailable in production. Native Expo work is deferred.

## Operating Context

Mobile-friendly customer web flow and desktop-friendly staff workspace. The owner dashboard scope approved in conversation is outstanding order stages, pending cancellations/refunds, quoted versus recorded purchase/shipping costs, and staff activity. It extends the existing workspace without a redesign. Unknown costs and historical actor attribution must remain explicit.

## Evidence on Hand

`README.md`, `docs/PRD.md`, `docs/BUILD_PLAN.md` and `docs/DEMO_ACCEPTANCE.md` record current implementation, requirements and verification. Sample prices and rates are illustrative; real rate rules and provider integrations remain open.

## Product Principles

- Customer totals come from server-owned quotation snapshots.
- Purchasing follows verified payment; demo payment is explicitly simulated.
- Preserve decisions and history; never silently charge a changed price.
- Keep customer information separate from internal operations.

## Visual direction — user confirmed 17 October 2026

The user explicitly requests full adoption of the pinned live SP3ND shopping design, superseding the earlier green-charcoal/mint approximation. The durable visual contract is neutral black, self-hosted Inter, teal actions, compact pill navigation and an original illustrative merchandise mosaic. Keep BuyAm identity and product facts. This direction applies across shopping, cart, authentication, quotations and customer/staff workspaces. The rejected sparse light interface and previous Instrument Sans system are historical.

Product details must appear before the smaller review status immediately underneath. Required facts stay visible, followed by visible FAQ answers and a compact branded footer with real destinations. Generic generated products are illustrative atmosphere, never catalogue listings. Do not imply payments or production providers are connected. DESIGN.md owns the current extracted tokens; surface briefs record implementation and scoped review evidence.

## Dashboard structure — reference supplied 17 October 2026

The user rejected the scattered dashboard arrangement and supplied a dashboard reference (`/Users/admin/Downloads/original-5a9e8ea84d0692768655651a0a4aa757.webp`). The reference confirms the structural direction: persistent workspace navigation, a compact topbar, grouped overview modules, recent-record tables and an updates feed, with full worklists in separate destinations. This records a layout reference, not a newly selected palette. The workspace structure remains in use; its earlier palette/font statement is superseded by the 17 October neutral-black/Inter/teal decision above. Customer summaries use actual shopping records and counts; staff summaries use actual requests, operational queues and configured rates. Do not copy unrelated balances, analytics, AI features or payment claims from the reference.

### Payment direction — 17 October 2026

User selected Paystack for fiat and deferred crypto-provider choice and email setup. Hosted Paystack sandbox checkout is implemented and browser-verified with the real provider; sandbox receipts never start real purchasing. Live settlement, production webhook delivery, refunds and merchant launch readiness remain pending.

### Extension direction —17October2026

User approved a Chrome extension using their SP3ND panel/cart references: embedded BuyAm product panel, cart overlay, explicit handoff to the existing website for delivery, quotation and ongoing orders. Retain neutral black/Inter/teal. The development build reads supported Amazon/eBay listing fields and keeps an extension-local cart; package measurements and costs remain unverified until staff review. Installed Chrome/store verification and distribution remain pending. User wants product completion before enabling live payments.

### Saved test fulfilment —17October2026

Verified Paystack sandbox receipts can open a separate database-backed test order journey. Existing staff purchase/warehouse/shipping/delivery controls, delays/reviews and cancellation/simulated refunds work on this isolated snapshot with attributed activity and customer privacy. Real orders remain unpaid and outside this lane; live settlement/provider refunds and actual fulfilment remain unfinished. See docs/TEST_OPERATIONS.md for evidence and limits.

### Delivery contacts —17October2026

New requests capture recipient, Nigerian mobile, state/FCT, city/town and street address in the existing checkout. Server validation normalizes format and saves a contact snapshot through quote, accepted order and test fulfilment. Personal contacts are excluded from product drafts and capability-only quote reads; legacy requests retain their original addresses. This is format validation, not phone or address verification.
