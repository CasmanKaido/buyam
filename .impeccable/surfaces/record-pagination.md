---
version: 1
slug: record-pagination
primary_target: app/components/record-pager.tsx
related_targets: [app/account/page.tsx,app/admin/queue.tsx,app/admin/orders/queue.tsx]
---
# Full record lists

Mode: Operate. Ordinary extension of the confirmed black/teal BuyAm dashboard.
THESIS: Older requests and orders remain findable without growing one overwhelming list.
OWN-WORLD: Preserve incumbent navigation, cards, native forms, Inter, teal links and text buttons. No new visual identity, CSS or assets.
STORY: Open Quotes/Orders, search or choose a status/queue, see matching total, move Previous/Next through25 records. Filters reset to page1; empty and failed views give recovery. Staff counts describe the full scoped dataset; overview panels are labelled recent previews.
FIRST VIEWPORT: Existing workspace heading/search lead. Staff page controls sit above result rows; customer controls follow each page. Product/status content and workflow actions remain intact.
FORM: Labelled native fields, server pagination, shared lightweight Record pages navigation. No nested pagination cards or new decoration.
FINISH: Detector clean; desktop/mobile customer, request and empty-order captures; fresh scoped review/documentation. Backend SQL/API checks are separate evidence.
