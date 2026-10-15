# BuyAm

- [Product requirements](docs/PRD.md)
- [Step-by-step build checklist](docs/BUILD_PLAN.md)

A Next.js/TypeScript foundation for assisted US shopping and delivery to Nigeria. The same versioned JSON endpoints can serve a future Expo mobile client.

## Current implementation

- Product-link request form with explicit manual product-detail intake (Amazon.com and eBay.com only).
- Supabase-backed requests with hashed 256-bit capability tokens; no customer secrets stored as plaintext in the quote table.
- Waiting page with elapsed time and polling every 10 seconds.
- Protected development staff queue; six-part USD breakdown, recorded exchange rate, integer NGN kobo total, 24-hour quote expiry.
- Approval updates visible to the customer; optional Resend email containing a separate secure continuation token.
- Persistent email outbox; unsuccessful sends remain pending for operational recovery. No scheduled retry worker yet.
- Server-validated acceptance; payment is deliberately unavailable.

## Local setup

1. Install Node.js 24 and run `npm ci` using the committed lockfile.
2. Create a Supabase project and apply `supabase/migrations/001_quotes.sql` in its SQL editor.
3. Copy `.env.example` to `.env.local`. Set Supabase URL and the **server-only** service-role key. Generate a random staff key of at least 32 characters. Do not put any of these secrets in NEXT_PUBLIC variables.
4. Set APP_ORIGIN to your web origin. For email, configure Resend, verify a sending domain, and set EMAIL_FROM and RESEND_API_KEY.
5. Run `npm run dev`. Customer: `/`. Staff: `/admin`.
6. Run `npm test`, then `npm run build` before deployment.

## API v1

- POST /api/v1/quotes: url, product, quantity, variation, email, address. Returns id and token once.
- GET /api/v1/quotes?id=UUID: bearer quotation token. Returns customer-safe quote fields.
- GET /api/v1/admin/quotes: bearer staff secret; last 100 requests.
- POST /api/v1/admin/quotes: bearer staff secret; id, fx and breakdown `{product,usDelivery,international,customs,localDelivery,service}`. All charges are totals for the full quantity in USD. Approves a requested quotation once and attempts email.
- POST /api/v1/accept: bearer quotation token; body `{id}`. Atomically accepts only an unexpired approved quotation.

Capability links use a URL fragment so their secret is not sent in the initial page URL. API reads are no-store. Never add third-party scripts to quotation pages without reviewing token exposure.

## Required before public launch

- Replace the development shared staff secret with individual staff accounts, roles and audit records.
- Add request throttling, bot protection and email ownership verification before accepting untrusted traffic.
- Connect approved store APIs/background extraction. No scraping or remote URL fetching is implemented; never fetch arbitrary user URLs without SSRF and redirect protections.
- Connect a shipping partner and real price rules; obtain business terms for customs, changes, refunds and quote expiry.
- Implement Paystack initialization, signed webhook verification, amount/currency/reference checks and idempotency. Acceptance is not payment.
- Add purchase and shipment operations with enforced state transitions, tracking history and notifications.
- Add automated outbox retries and monitoring; email dispatch currently reports delivery submission only, not inbox receipt.
- Add authenticated customer accounts, account recovery and mobile auth before native rollout.
- Run dependency installation, typecheck/build, database integration tests and browser QA in a network-enabled environment.

## Deployment state

The earlier browser-only prototype remains in `dist/index.html` with its existing Sites identity in `.openai/hosting.json`. It is not this server application. The Next.js application needs server hosting (e.g. Vercel); do not deploy only `dist/` expecting the API to work. If using Sites hosting, migrate through its supported Vinext server starter and revalidate the API first. No production backend is live yet.

Dependencies are installed and locked. Five unit tests, TypeScript checks and the Next.js production build pass. HTTP smoke checks verify customer/admin pages return 200, unauthenticated staff access returns 401, unsupported store links return 400 and an unconfigured database returns 503. Browser visual verification and live database/email integration remain pending.

CI runs tests, type checking and the production build on pushes and pull requests. Use `npm run typecheck` locally.
