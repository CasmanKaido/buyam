---
version: 1
slug: "app-quote-id-page-tsx"
primary_target: "app/quote/[id]/page.tsx"
related_targets: ["app/components/quote-rejection.tsx","app/admin/queue.tsx","app/account/page.tsx"]
---

# Request decline

Mode: Operate. Scope: extend existing staff quotations, customer request history and inbox. User approved request rejection with staff reason, visible customer decision and a path to request another item. Demo only; live integrations remain paused.

## Direction contract

THESIS: A closed request should explain the decision and offer the next useful step, without implying payment or cancellation of an existing order.

OWN-WORLD: Preserve the staff/customer workspace's green/offwhite palette, Arial, existing cards, labelled forms, plain links and visible focus. No new visual system.

STORY: Staff opens an explicit decline form, reads the consequence and supplies a customer-facing reason. Customer sees reason/time, retained conversation, inbox decision and a new-request link.

FIRST VIEWPORT: Existing request heading becomes the clear declined state; the product/reference lead into a dated decision and primary new-request action. Supporting next-step copy remains in the existing aside. Staff controls collapse under Decline this request.

FORM: Directly specified state extension; no concept seed required. Code-first, no new assets. Signature action is returning to link intake without erasing the old request.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

No approved/accepted request rejection, historical actor invention, real provider changes or redesign. Ordinary-extension documentation preserves the incumbent system.
