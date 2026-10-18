---
version: 2
slug: app-account-dashboard
primary_target: app/account/page.tsx
related_targets: [app/components/dashboard-shell.tsx, app/components/dashboard-navigation.tsx, app/dashboard.css, app/admin/queue.tsx, app/admin/orders/queue.tsx, app/admin/overview/page.tsx]
---

# Reference-led customer and staff dashboards

Mode: Operate. The user rejected the earlier scattered dashboard and supplied `/Users/admin/Downloads/original-5a9e8ea84d0692768655651a0a4aa757.webp`. That reference governs composition: persistent navigation rail, compact topbar, grouped summaries, recent-record table and updates feed. This supersedes this brief's earlier tab-only composition and any assumption that the previous dark dashboard layout was the authority. The established charcoal/mint palette, Instrument Sans, workflow guards and demo boundaries remain; the reference does not establish a new palette.

Visual thesis: a coherent workspace with stable navigation and useful modules, each tied to actual shopping or staff work. No fake metrics, charts, balances, AI tools or payment claims. No raster assets were added for this dashboard pass.

Shared shell: desktop rail and compact topbar, current-route icon-and-text navigation, and a horizontal scrolling navigation strip on phones. The overview grid has three columns on wide screens, two on intermediate screens and one on phones. Tables have contained horizontal scrolling. Mint marks the active route, action and selection. On phones, the topbar keeps an explicit customer/staff demo switch when the rail footer is hidden. See DESIGN.md for extracted type, shape and layout roles.

Customer: Overview contains two required-action previews with their reasons and a full-actions destination when needed, real shopping counts, delivery watch, up to five recent requests, three latest updates and bounded in-progress records. Quotes, Orders, History and Account are sidebar destinations; full quote/order/history views support server-rendered search by product or reference. Updates retain their dedicated route. Account contains email/security controls. Linked detail pages retain full references, decisions and events. Demo-only records and navigation remain gated.

Staff requests: real request-count buttons filter status; search, full status selection, quotation preparation, clarifications, revisions and rejection reasons remain available. Shipping rates is a dedicated sidebar destination at `/admin?view=rates`. Existing safe operations and demo boundaries remain.

Staff orders: search plus a work-queue selector; status and attention filters in More filters, labelled when active. Summary rows retain item, next action, stage and accepted amount. Purchase records, review/decision context and update controls expand per order.

Owner: Overview groups priorities, work queues and configured rates, followed by a recent-order table and team activity preview. Cost review and Staff activity remain separate sidebar destinations. Existing costs query links still work. Unknown costs and historical attribution remain explicit.

Verification evidence: the parent reports all 64 unit tests, the final production build/typecheck, the full isolated demo workflow (about 13.1 seconds), and the final production fake-provider authentication/ownership/staff suite passed on the frozen implementation. The static scan at `/tmp/buyam-dashboard-design-scan.json` reported type-ramp documentation advisories; that snapshot predates the final 10/11px-to-12px and 26px-to-28px adjustments and this documentation refresh. No scan ignores were added. Existing unrelated dark/light documentation drift remains outside this pass.

Visual review remains pending. Browser capture was blocked by URL policy; no new desktop or mobile captures were produced. The fresh source reviewer disposition is RECAPTURE solely for missing desktop (1440px) and mobile (390px) evidence. Required-action reasons are visible in source; dashboard text has a 12px minimum. Static checks and source review do not constitute visual signoff; inspect both viewport captures and interactions before a visual SHIP disposition.


## Scoped follow-up — 17 October 2026

The pending-review paragraph above records the earlier dashboard pass. Browser permission subsequently changed explicitly and actual access succeeded. The quotation distillation also refined the shared dashboard shell: phones hide the duplicate topbar and place the demo role switch beside the brand; record tables stack with explicit total labels and contained hidden column headings. The no-exception staff overview omits the zero-count priority module and expands Outstanding work across two desktop columns.

A fresh independent finish reviewer returned SHIP at the named quotation/shared-shell and staff-overview scope after six valid opened captures. Staff overview evidence is `.impeccable/review/admin-clean-desktop.jpg` (1440px) and `admin-clean-mobile.jpg` (390px); quotation evidence and scope are listed in `quote-review-wait.md`. This supersedes the missing-evidence restriction only for those reviewed surfaces and captures, not the entire customer dashboard, every dashboard route or all states. Final reported verification: 66 unit tests, production build/typecheck, demo HTTP workflow and production fake-provider authorization passed. The clean quotation scan had only two intentional typography advisories, now documented as scoped roles; no ignores were added.
