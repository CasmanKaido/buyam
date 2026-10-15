# BuyAm — Build checklist

Use alongside [PRD](PRD.md). Checked items are completed evidence, not planned work.

## 0. Repository and runnable foundation
- [x] Create initial Next.js/TypeScript source and environment example.
- [x] Write PRD and phase acceptance gates.
- [x] Run five domain tests successfully.
- [x] Authenticate GitHub and create private remote: CasmanKaido/buyam.
- [x] Push initial commit and verify remote SHA (874d075).
- [x] Install dependencies and commit lockfile.
- [x] Run typecheck and production build; fix all errors.
- [x] Add CI for tests, typecheck and build (remote run pending).

## 1. Persistent requests and access
- [ ] Create Supabase project and apply/review migrations.
- [ ] Replace shared staff key with staff authentication and roles.
- [ ] Implement verified customer email access and account recovery.
- [ ] Add rate limits and abuse controls.
- [ ] Test request creation, persistence and customer isolation across sessions.
- [ ] Verify waiting timer and polling in browser.

## 2. Product retrieval and real pricing
- [ ] Confirm first store API permissions and credentials.
- [ ] Add retrieval jobs with bounded retries and SSRF protections.
- [ ] Implement confirmation/variation UI and manual fallback.
- [ ] Select shipping partner and enter verified rate rules.
- [ ] Implement line-item currencies, rounding and quote versions.
- [ ] Validate estimates against representative packages.

## 3. Approval and continuation
- [ ] Implement clarification, rejection and renewed quotes.
- [ ] Add staff audit records and concurrent-update protection.
- [ ] Configure verified sender domain and email provider.
- [ ] Implement durable outbox retries, failure alerts and token expiry/recovery.
- [ ] Test approval while customer is on/off page, expired links and acceptance.

## 4. Payments
- [ ] Complete merchant onboarding.
- [ ] Add server-owned payment references and initialization.
- [ ] Implement verified, idempotent webhooks and reconciliation.
- [ ] Exercise sandbox failures, duplicates, incorrect amounts and refunds.

## 5. Fulfilment
- [ ] Add manual purchase queue and purchase records.
- [ ] Add status transitions, shipment events and tracking UI.
- [ ] Add milestone emails and exception handling.
- [ ] Test a complete order journey.

## 6. Pilot and mobile preparation
- [ ] Finalise shipping, refund, privacy and pricing policies.
- [ ] Configure backups, monitoring and support procedures.
- [ ] Complete security, accessibility and mobile browser checks.
- [ ] Run small private pilot and reconcile costs.
- [ ] Extract shared contracts for Expo when native work begins.

## Next task

Get the repository pushed and the Next.js app building. Then connect the database and implement real user/staff authentication before introducing public traffic.
